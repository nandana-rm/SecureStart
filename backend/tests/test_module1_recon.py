"""
Module 1 Tests: Website Reconnaissance & Attack Surface Mapping Engine (F-1.4)
and Local Testing Targets (Bloom Café :5500 & Urban Bites :5501).
Author: Anirudhh Kansara
"""

from datetime import datetime, timedelta, timezone
import threading
import time
import socket
import pytest
import uvicorn
from fastapi.testclient import TestClient
from jose import jwt
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.config import settings
from app.core.database import Base, get_db
from app.models.attack_surface import AttackSurfaceAsset
from app.models.user import AuditLog
from app.module1.recon.extractors import (
    normalize_internal_url,
    extract_page_artifacts,
)
from app.module1.recon.service import get_attack_surface_handoff
from test_targets.urban_bites import app as urban_bites_app
from test_targets.bloom_cafe import app as bloom_cafe_app


def _get_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="module")
def live_urban_bites_url():
    """Starts Urban Bites in a background thread on a free local port for live recon testing."""
    port = _get_free_port()
    config = uvicorn.Config(urban_bites_app, host="127.0.0.1", port=port, log_level="error")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    for _ in range(30):
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.2):
                break
        except OSError:
            time.sleep(0.1)

    yield f"http://localhost:{port}"
    server.should_exit = True
    thread.join(timeout=3)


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
    import app.main as main_module
    import app.core.database as db_module

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_db_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr(main_module, "engine", test_db_engine)
    monkeypatch.setattr(db_module, "engine", test_db_engine)
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", "test-supabase-jwt-secret-key-min-32-chars")
    monkeypatch.setattr(settings, "ALLOW_LOCAL_TARGETS", True)

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


def _make_token(sub: str, email: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": sub, "email": email, "exp": now + timedelta(minutes=30), "iat": now},
        settings.SUPABASE_JWT_SECRET,
        algorithm="HS256",
    )


def test_url_normalization_and_scope_locking():
    # In-scope links resolve and strip fragments
    assert (
        normalize_internal_url("http://localhost:5501/", "/menu#ramen", "http", "localhost:5501")
        == "http://localhost:5501/menu"
    )
    assert (
        normalize_internal_url("http://localhost:5501/about", "./contact", "http", "localhost:5501")
        == "http://localhost:5501/contact"
    )
    # Out-of-scope domains, ports, and unsafe schemes strictly excluded
    assert normalize_internal_url("http://localhost:5501/", "https://evil.com/steal", "http", "localhost:5501") is None
    assert normalize_internal_url("http://localhost:5501/", "http://localhost:5500/menu", "http", "localhost:5501") is None
    assert normalize_internal_url("http://localhost:5501/", "javascript:alert(1)", "http", "localhost:5501") is None


def test_extract_page_artifacts_discovers_forms_endpoints_and_tech():
    html = """
    <html>
      <head><title>Urban Bites — Login</title></head>
      <body>
        <a href="/menu">Menu</a>
        <a href="https://external.example.com">External</a>
        <form action="/login" method="post">
          <input type="text" name="username" required />
          <input type="password" name="password" required />
        </form>
        <script>fetch('/api/menu');</script>
      </body>
    </html>
    """
    headers = {"Server": "Apache/2.4.49 (Ubuntu)", "X-Powered-By": "Express/4.17.1"}
    artifacts = extract_page_artifacts(
        page_url="http://localhost:5501/login",
        html=html,
        headers=headers,
        origin_scheme="http",
        origin_netloc="localhost:5501",
    )
    assert artifacts["title"] == "Urban Bites — Login"
    assert artifacts["internal_links"] == ["http://localhost:5501/menu"]
    assert len(artifacts["forms"]) == 1
    assert artifacts["forms"][0]["purpose"] == "login"
    assert [inp["name"] for inp in artifacts["forms"][0]["inputs"]] == ["username", "password"]
    endpoint_paths = {ep["path"] for ep in artifacts["endpoints"]}
    assert "/menu" in endpoint_paths
    assert "/api/menu" in endpoint_paths
    tech_names = {t["name"] for t in artifacts["technologies"]}
    assert "Apache" in tech_names
    assert "Express" in tech_names


def test_bloom_and_urban_targets_headers_contrast():
    bloom_client = TestClient(bloom_cafe_app)
    urban_client = TestClient(urban_bites_app)

    r_bloom = bloom_client.get("/")
    assert r_bloom.status_code == 200
    assert "content-security-policy" in r_bloom.headers
    assert r_bloom.headers.get("x-frame-options") == "DENY"
    assert r_bloom.headers.get("x-content-type-options") == "nosniff"
    assert "HttpOnly" in r_bloom.headers.get("set-cookie", "")

    r_urban = urban_client.get("/")
    assert r_urban.status_code == 200
    assert "content-security-policy" not in r_urban.headers
    assert "x-frame-options" not in r_urban.headers
    assert "Apache" in r_urban.headers.get("server", "")
    assert "Express" in r_urban.headers.get("x-powered-by", "")


def test_recon_gatekeeper_and_live_attack_surface_mapping(client, test_db_engine, live_urban_bites_url, monkeypatch):
    # Allow the dynamic ephemeral port of live_urban_bites_url for this test
    monkeypatch.setattr(settings, "APPROVED_LOCAL_TARGETS", [live_urban_bites_url])

    token_owner = _make_token("recon-owner-1", "recon1@example.com")
    token_other = _make_token("recon-other-2", "recon2@example.com")
    h_owner = {"Authorization": f"Bearer {token_owner}"}
    h_other = {"Authorization": f"Bearer {token_other}"}

    # Register target website
    res_reg = client.post("/api/v1/websites/", json={"url": live_urban_bites_url}, headers=h_owner)
    assert res_reg.status_code == 201
    site_id = res_reg.json()["website_id"]

    # 1. Unverified website blocked from recon
    res_unverified = client.post(
        f"/api/v1/recon/{site_id}/run",
        json={"max_depth": 2, "max_pages": 15, "use_playwright": False},
        headers=h_owner,
    )
    assert res_unverified.status_code == 400

    # 2. Verify against allowlist
    res_ver = client.post(
        f"/api/v1/websites/{site_id}/verify",
        json={"method": "allowlist"},
        headers=h_owner,
    )
    assert res_ver.status_code == 200
    assert res_ver.json()["is_verified"] is True

    # 3. Cross-user recon access blocked
    assert (
        client.post(
            f"/api/v1/recon/{site_id}/run",
            json={"max_depth": 2, "max_pages": 15, "use_playwright": False},
            headers=h_other,
        ).status_code
        == 403
    )

    # 4. Run live reconnaissance on Urban Bites
    res_recon = client.post(
        f"/api/v1/recon/{site_id}/run",
        json={"max_depth": 2, "max_pages": 15, "use_playwright": False},
        headers=h_owner,
    )
    assert res_recon.status_code == 200
    surface = res_recon.json()
    assert surface["summary"]["pages_count"] >= 5  # /, /menu, /about, /contact, /login
    assert surface["summary"]["forms_count"] >= 3  # search, contact, login
    assert surface["summary"]["technologies_count"] >= 2  # Apache, Express
    assert surface["tls_metadata"]["tls_enabled"] is False
    assert len(surface["dns_records"]) >= 1

    # 5. Fetch saved map via GET /map & Module 2 handoff helper
    res_get = client.get(f"/api/v1/recon/{site_id}/map", headers=h_owner)
    assert res_get.status_code == 200
    assert res_get.json()["summary"]["pages_count"] == surface["summary"]["pages_count"]

    SessionLocal = sessionmaker(bind=test_db_engine)
    db = SessionLocal()
    try:
        handoff = get_attack_surface_handoff(db, site_id)
        assert handoff["summary"]["forms_count"] >= 3
        saved_rows = db.query(AttackSurfaceAsset).filter_by(website_id=site_id).count()
        assert saved_rows > 0
        recon_logs = db.query(AuditLog).filter_by(user_id="recon-owner-1", action="RECON_COMPLETED").count()
        assert recon_logs == 1
    finally:
        db.close()
