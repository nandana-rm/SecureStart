"""
Module 3 Tests: AI Remediation Engine, Static Fallback, Cross-Scan Remediation Tracking,
Scan History & Trends, and ReportLab PDF Report Generation.
Owner: Nandana Rajesh Menon
"""

from datetime import datetime, timedelta, timezone
from pathlib import Path
import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.database import Base, get_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.report import Recommendation, RemediationRecord, Report
from app.models.scan import Scan, Vulnerability
from app.models.user import User
from app.models.website import Website
from app.module3.ai_engine import (
    GeminiRemediationClient,
    RemediationOutput,
    StaticFallbackEngine,
    generate_recommendations,
)
from app.module3.pdf_generator import generate_scan_pdf_report
from app.module3.remediation_tracker import reconcile_scan_remediations


@pytest.fixture(scope="module")
def sqlite_engine():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def db_session(sqlite_engine):
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=sqlite_engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(sqlite_engine, monkeypatch, tmp_path):
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=sqlite_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    import app.core.database as db_module
    import app.main as main_module
    import app.module3.pdf_generator as pdf_module

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr(main_module, "engine", sqlite_engine)
    monkeypatch.setattr(db_module, "engine", sqlite_engine)
    monkeypatch.setattr(pdf_module, "REPORTS_STORAGE_DIR", tmp_path / "reports")
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


def _create_user_and_site(db, email_suffix: str):
    user = User(
        name=f"Owner {email_suffix}",
        email=f"owner-{email_suffix}@securestart.com",
        password_hash=hash_password("TestPass123!"),
        role="user",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    site = Website(
        user_id=user.user_id,
        url=f"https://shop-{email_suffix}.example.com",
        domain=f"shop-{email_suffix}.example.com",
        verification_token=f"verify-{email_suffix}",
        verification_method="dns_txt",
        is_verified=True,
    )
    db.add(site)
    db.commit()
    db.refresh(site)

    token = create_access_token(subject=user.user_id, role=user.role)
    return user, site, {"Authorization": f"Bearer {token}"}


# ---------------------------------------------------------------------------
# 1. AI Remediation Schema & Fallback Tests
# ---------------------------------------------------------------------------

def test_remediation_schema_validation_rules():
    valid = RemediationOutput(
        explanation="Your configuration file is publicly readable by visitors on the internet.",
        business_impact="Attackers could read database credentials and compromise customer data.",
        remediation_steps=[
            "Block public access to dotfiles in Nginx or Apache.",
            "Move the .env configuration file outside the web root.",
            "Rotate all exposed API keys and database passwords immediately.",
        ],
        developer_instructions="location ~ /\\. { deny all; }",
        priority=1,
    )
    assert valid.priority == 1

    # Invalid step count (fewer than 3)
    with pytest.raises(ValidationError):
        RemediationOutput(
            explanation="Your configuration file is publicly readable by visitors on the internet.",
            business_impact="Attackers could read database credentials and compromise customer data.",
            remediation_steps=["Only one step provided here."],
            priority=1,
        )

    # Invalid priority (> 3)
    with pytest.raises(ValidationError):
        RemediationOutput(
            explanation="Your configuration file is publicly readable by visitors on the internet.",
            business_impact="Attackers could read database credentials and compromise customer data.",
            remediation_steps=[
                "Step 1 actionable instruction.",
                "Step 2 actionable instruction.",
                "Step 3 actionable instruction.",
            ],
            priority=5,
        )


def test_static_fallback_engine_patterns_and_default():
    engine = StaticFallbackEngine()

    env_out = engine.resolve("Exposed Sensitive Environment File (/.env)", "Critical")
    assert env_out.priority == 1
    assert 3 <= len(env_out.remediation_steps) <= 4
    assert env_out.developer_instructions

    unknown_out = engine.resolve("Proprietary Exotic Misconfig XYZ", "Low")
    assert unknown_out.priority == 3
    assert 3 <= len(unknown_out.remediation_steps) <= 4


def test_gemini_client_parses_valid_json_and_handles_failure(monkeypatch):
    class MockSuccessResponse:
        def raise_for_status(self):
            return None

        def json(self):
            payload = {
                "explanation": "Visitors can view pages over unencrypted HTTP without automatic HTTPS protection.",
                "business_impact": "Passwords or customer checkout details could be intercepted on public Wi-Fi.",
                "remediation_steps": [
                    "Install a valid SSL/TLS certificate for your domain.",
                    "Configure permanent 301 redirects from HTTP to HTTPS.",
                    "Update hardcoded internal assets to load over HTTPS.",
                ],
                "developer_instructions": "return 301 https://$host$request_uri;",
                "priority": 1,
            }
            return {
                "candidates": [
                    {"content": {"parts": [{"text": f"```json\n{json.dumps(payload)}\n```"}]}}
                ]
            }

    class MockClientSuccess:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url, json=None):
            return MockSuccessResponse()

    monkeypatch.setattr(httpx, "Client", MockClientSuccess)
    ai_client = GeminiRemediationClient(api_key="dummy-key")
    ok, parsed, err = ai_client.generate("prompt")
    assert ok is True
    assert err is None
    assert parsed is not None
    assert parsed.priority == 1

    # Simulate timeout failure -> graceful False without raising
    class MockClientTimeout:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url, json=None):
            raise httpx.ReadTimeout("timed out")

    monkeypatch.setattr(httpx, "Client", MockClientTimeout)
    ok2, parsed2, err2 = ai_client.generate("prompt")
    assert ok2 is False
    assert parsed2 is None
    assert "timed out" in err2


# ---------------------------------------------------------------------------
# 2. AI Persistence, Cross-Scan Remediation Tracking & PDF API Integration
# ---------------------------------------------------------------------------

def test_module3_end_to_end_remediation_tracking_history_and_pdf(client, db_session, tmp_path):
    user, site, headers = _create_user_and_site(db_session, "e2e")
    _, _, other_headers = _create_user_and_site(db_session, "other")

    now = datetime.now(timezone.utc)

    # Scan 1 (older scan, 2 findings)
    scan1 = Scan(
        website_id=site.website_id,
        status="COMPLETED",
        security_score=65,
        started_at=now - timedelta(days=5, minutes=2),
        completed_at=now - timedelta(days=5),
    )
    db_session.add(scan1)
    db_session.commit()
    db_session.refresh(scan1)

    v1 = Vulnerability(
        scan_id=scan1.scan_id,
        fingerprint_hash="fp-exposed-env-01",
        name="Exposed Sensitive Environment File (/.env)",
        category="A01:2021-Broken Access Control",
        severity="Critical",
        source="CUSTOM",
        affected_url=f"{site.url}/.env",
        description="Public .env file exposed.",
        evidence="HTTP 200 OK <script>&test</script>",
    )
    v2 = Vulnerability(
        scan_id=scan1.scan_id,
        fingerprint_hash="fp-missing-csp-02",
        name="Missing Content-Security-Policy (CSP) Header",
        category="A05:2021-Security Misconfiguration",
        severity="Medium",
        source="ZAP",
        affected_url=site.url,
        description="CSP header missing.",
        evidence="Missing header: Content-Security-Policy",
    )
    db_session.add_all([v1, v2])
    db_session.commit()

    # Trigger Module 3 remediation + reconciliation on Scan 1 via API
    rem_res = client.post(f"/api/v1/module3/scans/{scan1.scan_id}/remediate", headers=headers)
    assert rem_res.status_code == 200
    rem_data = rem_res.json()
    assert rem_data["total_vulnerabilities"] == 2
    assert rem_data["generated"] == 2
    assert rem_data["fallback_count"] == 2  # GEMINI_API_KEY cleared in test fixture

    # Verify recommendations were persisted with developer_instructions
    recs = client.get(f"/api/v1/module3/websites/{site.website_id}/remediations", headers=headers)
    assert recs.status_code == 200
    rec_list = recs.json()
    assert len(rec_list) == 2
    assert all(r["manual_status"] == "Pending" for r in rec_list)
    assert all(r["verified_status"] == "Unverified" for r in rec_list)

    # Developer updates manual_status for CSP finding to "Ready for Verification"
    csp_record = next(r for r in rec_list if r["fingerprint_hash"] == "fp-missing-csp-02")
    patch_res = client.patch(
        f"/api/v1/module3/remediations/{csp_record['rem_id']}",
        json={
            "manual_status": "Ready for Verification",
            "developer_notes": "Added CSP header in Nginx reverse proxy.",
        },
        headers=headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["manual_status"] == "Ready for Verification"
    assert patch_res.json()["verified_status"] == "Unverified"

    # Scan 2 (newer scan: .env still detected, CSP resolved!)
    scan2 = Scan(
        website_id=site.website_id,
        status="COMPLETED",
        security_score=80,
        started_at=now - timedelta(minutes=2),
        completed_at=now,
    )
    db_session.add(scan2)
    db_session.commit()
    db_session.refresh(scan2)

    v1_again = Vulnerability(
        scan_id=scan2.scan_id,
        fingerprint_hash="fp-exposed-env-01",
        name="Exposed Sensitive Environment File (/.env)",
        category="A01:2021-Broken Access Control",
        severity="Critical",
        source="CUSTOM",
        affected_url=f"{site.url}/.env",
        description="Public .env file still exposed.",
        evidence="HTTP 200 OK",
    )
    db_session.add(v1_again)
    db_session.commit()

    rec_res2 = client.post(
        f"/api/v1/module3/websites/{site.website_id}/reconcile/{scan2.scan_id}",
        headers=headers,
    )
    assert rec_res2.status_code == 200
    reconcile_body = rec_res2.json()
    assert reconcile_body["still_detected"] == 1
    assert reconcile_body["verified_resolved"] == 1

    # Confirm manual_status remained untouched while verified_status updated independently
    updated_list = client.get(
        f"/api/v1/module3/websites/{site.website_id}/remediations", headers=headers
    ).json()
    by_fp = {item["fingerprint_hash"]: item for item in updated_list}
    assert by_fp["fp-exposed-env-01"]["verified_status"] == "Still Detected"
    assert by_fp["fp-exposed-env-01"]["manual_status"] == "Pending"
    assert by_fp["fp-missing-csp-02"]["verified_status"] == "Verified Resolved"
    assert by_fp["fp-missing-csp-02"]["manual_status"] == "Ready for Verification"
    assert by_fp["fp-missing-csp-02"]["verified_resolved_at"] is not None

    # Download PDF Report for Scan 1 (compiles via ReportLab + escapes XML in evidence)
    pdf_res = client.get(f"/api/v1/reports/scans/{scan1.scan_id}/download", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")
    assert len(pdf_res.content) > 1500

    # Unauthorized user cannot download PDF or read history
    forbidden_pdf = client.get(f"/api/v1/reports/scans/{scan1.scan_id}/download", headers=other_headers)
    assert forbidden_pdf.status_code == 403

    # List reports endpoint shows generated PDF metadata
    reports_list = client.get("/api/v1/reports/", headers=headers)
    assert reports_list.status_code == 200
    assert len(reports_list.json()) >= 1
    assert reports_list.json()[0]["website_id"] == site.website_id
    assert reports_list.json()[0]["file_size_bytes"] > 1500

    # History & Trends endpoint
    history_res = client.get(f"/api/v1/module3/websites/{site.website_id}/history", headers=headers)
    assert history_res.status_code == 200
    hist = history_res.json()
    assert hist["total_scans"] == 2
    assert len(hist["trend_data"]) == 2
    assert [pt["security_score"] for pt in hist["trend_data"]] == [65, 80]


def test_clean_scan_pdf_generation(client, db_session, tmp_path):
    _, site, headers = _create_user_and_site(db_session, "clean")

    clean_scan = Scan(
        website_id=site.website_id,
        status="COMPLETED",
        security_score=100,
        started_at=datetime.now(timezone.utc) - timedelta(seconds=30),
        completed_at=datetime.now(timezone.utc),
    )
    db_session.add(clean_scan)
    db_session.commit()
    db_session.refresh(clean_scan)

    res = client.get(f"/api/v1/reports/scans/{clean_scan.scan_id}/download", headers=headers)
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert res.content.startswith(b"%PDF-")
