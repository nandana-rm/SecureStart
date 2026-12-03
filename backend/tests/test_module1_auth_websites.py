"""
Module 1 Tests: Supabase Auth Token Validation (F-1.1),
Website Management CRUD (F-1.2), and Allowlist Verification (F-1.3).
Author: Anirudhh Kansara
"""

from datetime import datetime, timedelta, timezone
import pytest
from fastapi.testclient import TestClient
from jose import jwt
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.config import settings
from app.core.database import Base, get_db
from app.models.user import User, AuditLog


@pytest.fixture(scope="module")
def test_db_engine():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(test_db_engine, monkeypatch):
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_db_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    import app.main as main_module
    import app.core.database as db_module

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr(main_module, "engine", test_db_engine)
    monkeypatch.setattr(db_module, "engine", test_db_engine)
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", "test-supabase-jwt-secret-key-min-32-chars")
    monkeypatch.setattr(settings, "ALLOW_LOCAL_TARGETS", True)

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


def _make_supabase_token(sub: str, email: str, name: str = "Anirudhh Kansara", exp_minutes: int = 30) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": sub,
        "email": email,
        "aud": "authenticated",
        "exp": now + timedelta(minutes=exp_minutes),
        "iat": now,
        "user_metadata": {"full_name": name},
    }
    return jwt.encode(payload, settings.SUPABASE_JWT_SECRET, algorithm="HS256")


def test_supabase_token_auto_provisions_profile_and_rejects_invalid(client, test_db_engine):
    # 1. Missing token -> 401
    res_missing = client.get("/api/v1/websites/")
    assert res_missing.status_code == 401

    # 2. Invalid/expired token -> 401
    expired_token = _make_supabase_token("sb-expired-1", "expired@example.com", exp_minutes=-5)
    res_expired = client.get(
        "/api/v1/websites/",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert res_expired.status_code == 401

    # 3. Valid Supabase Google OAuth token -> auto-creates User profile & logs sign-in
    valid_token = _make_supabase_token("sb-google-001", "anirudhh@example.com", "Anirudhh Kansara")
    headers = {"Authorization": f"Bearer {valid_token}"}

    res_sync = client.post("/api/v1/module1/auth/session", headers=headers)
    assert res_sync.status_code == 200
    data = res_sync.json()
    assert data["status"] == "authenticated"
    assert data["user"]["email"] == "anirudhh@example.com"
    assert data["user"]["user_id"] == "sb-google-001"

    # Verify audit log entries recorded
    SessionLocal = sessionmaker(bind=test_db_engine)
    db = SessionLocal()
    try:
        logs = db.query(AuditLog).filter(AuditLog.user_id == "sb-google-001").all()
        actions = {log.action for log in logs}
        assert "USER_GOOGLE_SIGNIN" in actions
        assert "USER_SIGNIN" in actions
    finally:
        db.close()


def test_suspended_user_rejected(client, test_db_engine):
    token = _make_supabase_token("sb-suspended-1", "suspended@example.com", "Suspended User")
    headers = {"Authorization": f"Bearer {token}"}

    # First call provisions active user
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 200

    # Suspend user
    SessionLocal = sessionmaker(bind=test_db_engine)
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.user_id == "sb-suspended-1").first()
        user.is_active = False
        db.commit()
    finally:
        db.close()

    res = client.get("/api/v1/auth/me", headers=headers)
    assert res.status_code == 403


def test_allowlist_and_website_crud_lifecycle(client):
    user1_token = _make_supabase_token("sb-user-1", "owner1@example.com", "Owner One")
    user2_token = _make_supabase_token("sb-user-2", "owner2@example.com", "Owner Two")
    h1 = {"Authorization": f"Bearer {user1_token}"}
    h2 = {"Authorization": f"Bearer {user2_token}"}

    # 1. Strictly reject arbitrary localhost ports, private IPs, and internal TLDs
    for bad_url in [
        "http://localhost:8080",
        "http://localhost:9000",
        "http://127.0.0.1:5500",
        "http://192.168.1.50",
        "http://10.0.0.1",
        "http://internal.local",
    ]:
        res_bad = client.post("/api/v1/websites/", json={"url": bad_url}, headers=h1)
        assert res_bad.status_code == 422, f"Expected 422 for {bad_url}, got {res_bad.status_code}"

    # 2. Register approved Bloom Cafe (5500) and Urban Bites (5501) under the same user
    res_bloom = client.post("/api/v1/websites/", json={"url": "http://localhost:5500/"}, headers=h1)
    assert res_bloom.status_code == 201
    bloom = res_bloom.json()
    assert bloom["url"] == "http://localhost:5500"
    assert bloom["domain"] == "localhost:5500"
    assert bloom["is_verified"] is False

    res_urban = client.post("/api/v1/websites/", json={"url": "http://localhost:5501"}, headers=h1)
    assert res_urban.status_code == 201
    urban = res_urban.json()
    assert urban["url"] == "http://localhost:5501"
    assert urban["domain"] == "localhost:5501"

    # 3. Verify Bloom Cafe via developer-controlled allowlist
    res_verify = client.post(
        f"/api/v1/websites/{bloom['website_id']}/verify",
        json={"method": "allowlist"},
        headers=h1,
    )
    assert res_verify.status_code == 200
    assert res_verify.json()["is_verified"] is True
    assert res_verify.json()["verification_method"] == "allowlist"

    # 4. Cross-user access isolation
    assert client.get(f"/api/v1/websites/{bloom['website_id']}", headers=h2).status_code == 403
    assert client.put(
        f"/api/v1/websites/{bloom['website_id']}",
        json={"url": "http://localhost:3000"},
        headers=h2,
    ).status_code == 403
    assert client.delete(f"/api/v1/websites/{bloom['website_id']}", headers=h2).status_code == 403

    # 5. Edit Website resets verification & requires re-checking allowlist
    res_edit = client.put(
        f"/api/v1/websites/{bloom['website_id']}",
        json={"url": "http://localhost:3000"},
        headers=h1,
    )
    assert res_edit.status_code == 200
    edited = res_edit.json()
    assert edited["url"] == "http://localhost:3000"
    assert edited["domain"] == "localhost:3000"
    assert edited["is_verified"] is False
    assert edited["verification_method"] is None

    # 6. Delete Website
    res_del = client.delete(f"/api/v1/websites/{bloom['website_id']}", headers=h1)
    assert res_del.status_code == 204
    assert client.get(f"/api/v1/websites/{bloom['website_id']}", headers=h1).status_code == 404
