"""
Integration Tests for Module 2 Sprint 1 Scan Pipeline & Scans API
Tasks: Phase 3.A, 3.B, 3.C, 3.D
Owner: Viya Pinto

Verifies:
- Website validation & rejection of unapproved targets
- Scan gatekeeper & statuses (Pending -> Running -> Completed / Failed)
- OWASP ZAP spider URL tracking & passive alert normalization (confidence, solution, source)
- Sprint 1 scope compliance (no custom_checks or scoring execution in pipeline)
- Retrieving complete ScanDetailResponse via GET /api/v1/scans/{scan_id}
"""

from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from jose import jwt
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.database import Base, get_db
from app.main import app


@pytest.fixture(scope="module")
def integration_engine():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def integration_setup(integration_engine, monkeypatch):
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=integration_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    import app.api.v1.scans as scans_module
    import app.core.database as db_module
    import app.main as main_module

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr(main_module, "engine", integration_engine)
    monkeypatch.setattr(db_module, "engine", integration_engine)
    monkeypatch.setattr(scans_module, "SessionLocal", TestingSessionLocal)
    monkeypatch.setattr(settings, "SUPABASE_JWT_SECRET", "test-supabase-jwt-secret-key-min-32-chars")
    monkeypatch.setattr(settings, "ALLOW_LOCAL_TARGETS", True)

    with TestClient(app) as client:
        yield client, TestingSessionLocal

    app.dependency_overrides.clear()


def _make_token(sub: str, email: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {
            "sub": sub,
            "email": email,
            "aud": "authenticated",
            "exp": now + timedelta(minutes=30),
            "iat": now,
            "user_metadata": {"full_name": "Viya Pinto"},
        },
        settings.SUPABASE_JWT_SECRET,
        algorithm="HS256",
    )


def test_zap_health_endpoint(integration_setup):
    client, _ = integration_setup
    with patch(
        "app.module2.router.check_zap_health",
        return_value={"available": True, "version": "2.17.1", "zap_url": "http://localhost:8080", "error": None},
    ):
        res = client.get("/api/v1/module2/zap-health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "connected"
        assert body["available"] is True
        assert body["version"] == "2.17.1"


def test_trigger_scan_rejects_unapproved_target_url(integration_setup):
    client, _ = integration_setup
    token = _make_token("viya-e2e-unapproved", "unapproved@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    res_external = client.post("/api/v1/scans/", json={"target_url": "https://example.com"}, headers=headers)
    assert res_external.status_code == 400
    assert "Unapproved scan target" in res_external.json()["detail"]

    res_bad_port = client.post("/api/v1/scans/", json={"target_url": "http://localhost:9999"}, headers=headers)
    assert res_bad_port.status_code == 400


def test_scan_pipeline_sprint1_zap_workflow_and_persistence(integration_setup):
    client, _ = integration_setup
    token = _make_token("viya-e2e-1", "viya@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Register & verify Urban Bites (:5501)
    create_res = client.post("/api/v1/websites/", json={"url": "http://localhost:5501"}, headers=headers)
    assert create_res.status_code == 201
    site_id = create_res.json()["website_id"]

    # Unverified site must be blocked (400)
    unverified_scan = client.post("/api/v1/scans/", json={"website_id": site_id}, headers=headers)
    assert unverified_scan.status_code == 400

    verify_res = client.post(
        f"/api/v1/websites/{site_id}/verify",
        json={"method": "allowlist"},
        headers=headers,
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["is_verified"] is True

    # 2. Mock ZAP passive scan response
    mock_zap = {
        "zap_available": True,
        "target_reachable": True,
        "zap_version": "2.17.1",
        "spider_scan_id": "1",
        "discovered_urls": [
            "http://localhost:5501/",
            "http://localhost:5501/about",
            "http://localhost:5501/menu",
            "http://localhost:5501/reservations",
        ],
        "discovered_url_count": 4,
        "error": None,
        "alerts": [
            {
                "alert": "Missing Anti-clickjacking Header",
                "risk": "Medium",
                "confidence": "Medium",
                "url": "http://localhost:5501/",
                "pluginId": "10020",
                "cweid": "1021",
                "description": "The response does not include X-Frame-Options.",
                "solution": "Configure X-Frame-Options: DENY or CSP frame-ancestors.",
                "source": "ZAP",
            },
            {
                "alert": "Cookie Without HttpOnly Flag",
                "risk": "Low",
                "confidence": "Medium",
                "url": "http://localhost:5501/",
                "pluginId": "10010",
                "cweid": "1004",
                "description": "A cookie has been set without the HttpOnly flag.",
                "solution": "Ensure the HttpOnly flag is set for all sensitive cookies.",
                "source": "ZAP",
            },
        ],
    }

    with patch("app.module2.pipeline.run_zap_passive_scan", return_value=mock_zap):
        scan_res = client.post("/api/v1/scans/", json={"website_id": site_id}, headers=headers)
        assert scan_res.status_code == 202
        scan_id = scan_res.json()["scan_id"]

    # 3. Verify GET /api/v1/scans/{scan_id} returns Sprint 1 Completed data (no Sprint 2 score)
    detail_res = client.get(f"/api/v1/scans/{scan_id}", headers=headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()

    assert detail["status"] == "Completed"
    assert detail["security_score"] is None
    assert detail["discovered_url_count"] == 4
    assert "http://localhost:5501/reservations" in detail["discovered_urls"]
    assert detail["total_vulnerability_count"] == 2
    assert detail["severity_breakdown"]["Medium"] == 1
    assert detail["severity_breakdown"]["Low"] == 1

    vuln_names = {v["name"] for v in detail["vulnerabilities"]}
    assert "Missing Anti-clickjacking Header" in vuln_names
    for v in detail["vulnerabilities"]:
        assert v["source"] == "ZAP"
        assert v["confidence"] == "Medium"
        assert v["solution"]
        assert v["finding_id"]

    # 4. Verify list_scans returns discovered_url_count and total_vulnerability_count
    list_res = client.get("/api/v1/scans/", headers=headers)
    assert list_res.status_code == 200
    matching = next(s for s in list_res.json() if s["scan_id"] == scan_id)
    assert matching["status"] == "Completed"
    assert matching["discovered_url_count"] == 4
    assert matching["total_vulnerability_count"] == 2


def test_scan_pipeline_marks_scan_failed_when_zap_unavailable(integration_setup):
    client, _ = integration_setup
    token = _make_token("viya-e2e-2", "viya2@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    with patch(
        "app.module2.pipeline.run_zap_passive_scan",
        return_value={
            "zap_available": False,
            "target_reachable": False,
            "discovered_urls": [],
            "discovered_url_count": 0,
            "alerts": [],
            "error": "ZAP daemon unreachable at http://localhost:8080",
        },
    ):
        scan_res = client.post("/api/v1/scans/", json={"target_url": "http://localhost:5500"}, headers=headers)
        assert scan_res.status_code == 202
        scan_id = scan_res.json()["scan_id"]

    detail_res = client.get(f"/api/v1/scans/{scan_id}", headers=headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["status"] == "Failed"
    assert "ZAP daemon unreachable" in detail["error_message"]
