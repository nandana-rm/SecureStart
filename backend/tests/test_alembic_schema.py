"""
Offline Integration & Schema Tests for SCRUM-28 and SCRUM-29
Author: Nandana Rajesh Menon

Verifies that all 8 models (including Module 3 recommendations, remediation_records, and reports)
are fully registered with SQLAlchemy Base, have valid relationships and foreign keys,
support cross-scan fingerprint matching, manual vs technical status separation,
and that Alembic migration upgrade/downgrade cycles execute cleanly in an isolated test environment.
"""

import os
import pytest
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker
from alembic.config import Config
from alembic import command

from app.core.database import Base
from app.models.user import User, AuditLog
from app.models.website import Website
from app.models.scan import Scan, Vulnerability
from app.models.report import Recommendation, RemediationRecord, Report


@pytest.fixture(scope="module")
def in_memory_db():
    """Sets up an isolated in-memory SQLite database for offline model testing."""
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    yield session
    session.close()
    Base.metadata.drop_all(bind=engine)


def test_all_eight_tables_registered():
    """SCRUM-28: Verify all 8 core tables are registered with SQLAlchemy Base."""
    table_names = set(Base.metadata.tables.keys())
    expected_tables = {
        "users",
        "audit_logs",
        "websites",
        "scans",
        "vulnerabilities",
        "recommendations",
        "remediation_records",
        "reports",
    }
    assert expected_tables.issubset(table_names), f"Missing tables: {expected_tables - table_names}"


def test_module3_remediation_record_lifecycle(in_memory_db):
    """
    SCRUM-29: Verify remediation_records table stores manual and technical
    statuses separately, and supports notes, priority, progression, and timestamps.
    """
    session = in_memory_db

    # 1. Create User & Website
    user = User(
        name="Test Owner",
        email="test.owner@securestart.com",
        password_hash="fakehash123",
        role="user",
    )
    session.add(user)
    session.commit()

    website = Website(
        user_id=user.user_id,
        url="https://test-business.com",
        domain="test-business.com",
        verification_token="token-abc-123",
        is_verified=True,
    )
    session.add(website)
    session.commit()

    # 2. Create RemediationRecord with separated manual and technical statuses
    fingerprint = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    rem_record = RemediationRecord(
        website_id=website.website_id,
        fingerprint_hash=fingerprint,
        vuln_name="Missing Content-Security-Policy (CSP) Header",
        severity="Medium",
        manual_status="In Progress",
        verified_status="Still Detected",
        previous_scan_status="Unverified",
        latest_scan_status="Still Detected",
        assigned_priority=1,
        developer_notes="Developer briefed; testing CSP directives on staging.",
    )
    session.add(rem_record)
    session.commit()
    session.refresh(rem_record)

    # 3. Verify retrieval & field integrity
    queried = session.query(RemediationRecord).filter_by(rem_id=rem_record.rem_id).first()
    assert queried is not None
    assert queried.manual_status == "In Progress"
    assert queried.verified_status == "Still Detected"
    assert queried.previous_scan_status == "Unverified"
    assert queried.latest_scan_status == "Still Detected"
    assert queried.assigned_priority == 1
    assert queried.website.domain == "test-business.com"

    # 4. Verify manual status progress does NOT automatically mark verified resolved
    queried.manual_status = "Ready for Verification"
    session.commit()
    session.refresh(queried)
    assert queried.manual_status == "Ready for Verification"
    assert queried.verified_status == "Still Detected"  # Technical status unchanged!

    # 5. Technical verification occurs only upon rescan
    queried.previous_scan_status = queried.latest_scan_status
    queried.latest_scan_status = "Verified Resolved"
    queried.verified_status = "Verified Resolved"
    session.commit()
    session.refresh(queried)
    assert queried.verified_status == "Verified Resolved"


def test_cross_scan_fingerprint_matching(in_memory_db):
    """
    SCRUM-29: Verify that vulnerabilities and remediation records can be matched
    across scans using deterministic fingerprint hashes for the same website.
    """
    session = in_memory_db
    website = session.query(Website).first()

    scan1 = Scan(website_id=website.website_id, status="COMPLETED", security_score=70)
    scan2 = Scan(website_id=website.website_id, status="COMPLETED", security_score=90)
    session.add_all([scan1, scan2])
    session.commit()

    target_fingerprint = "fp-csrf-cookie-9988"

    vuln_scan1 = Vulnerability(
        scan_id=scan1.scan_id,
        fingerprint_hash=target_fingerprint,
        name="Missing SameSite Cookie Flag",
        category="A01:2021-Broken Access Control",
        severity="Low",
        source="CUSTOM",
        affected_url="https://test-business.com/api/login",
    )
    session.add(vuln_scan1)
    session.commit()

    # Query finding by fingerprint across the website
    matched = (
        session.query(Vulnerability)
        .join(Scan)
        .filter(Scan.website_id == website.website_id, Vulnerability.fingerprint_hash == target_fingerprint)
        .all()
    )
    assert len(matched) == 1
    assert matched[0].name == "Missing SameSite Cookie Flag"


def test_module3_recommendation_and_report_relations(in_memory_db):
    """
    SCRUM-29: Verify recommendations and reports tables with
    vulnerability/scan relationships, JSON steps, and developer instructions.
    """
    session = in_memory_db
    website = session.query(Website).first()
    scan = session.query(Scan).first()

    vuln = Vulnerability(
        scan_id=scan.scan_id,
        fingerprint_hash="hash-env-12345",
        name="Exposed .env Configuration File",
        category="A05:2021-Security Misconfiguration",
        severity="Critical",
        source="CUSTOM",
        affected_url="https://test-business.com/.env",
        evidence="HTTP 200 OK returned with DB password.",
    )
    session.add(vuln)
    session.commit()

    # 1. Create Recommendation
    rec = Recommendation(
        vuln_id=vuln.vuln_id,
        explanation="Your private configuration file is publicly exposed.",
        business_impact="Attackers can steal database credentials and customer records.",
        remediation_steps=["Block dotfile access in Nginx.", "Move .env outside public root.", "Rotate credentials."],
        developer_instructions="Add 'location ~ /\\. { deny all; }' to your Nginx server block.",
        priority=1,
    )
    session.add(rec)

    # 2. Create Report with scan and website associations
    report = Report(
        scan_id=scan.scan_id,
        website_id=website.website_id,
        file_path="reports_storage/SecureStart_Report_Test_20261128.pdf",
        file_name="SecureStart_Report_Test.pdf",
        file_size_bytes=254100,
    )
    session.add(report)
    session.commit()

    # 3. Verify relations and retrieval
    retrieved_rec = session.query(Recommendation).filter_by(vuln_id=vuln.vuln_id).first()
    assert retrieved_rec is not None
    assert retrieved_rec.vulnerability.name == "Exposed .env Configuration File"
    assert len(retrieved_rec.remediation_steps) == 3
    assert "location" in retrieved_rec.developer_instructions

    retrieved_rep = session.query(Report).filter_by(scan_id=scan.scan_id).first()
    assert retrieved_rep is not None
    assert retrieved_rep.website.domain == "test-business.com"
    assert retrieved_rep.file_size_bytes == 254100


def test_alembic_upgrade_and_downgrade_cycle(tmp_path):
    """
    SCRUM-28: Programmatically test Alembic migration upgrade and downgrade
    on an isolated temporary SQLite database without touching Supabase.
    """
    test_db_file = tmp_path / "test_migration.db"
    test_db_url = f"sqlite:///{test_db_file}"

    alembic_cfg_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    alembic_cfg = Config(alembic_cfg_path)
    alembic_cfg.set_main_option("sqlalchemy.url", test_db_url)

    # 1. Execute Upgrade to head
    command.upgrade(alembic_cfg, "head")

    # Inspect created tables in SQLite
    test_engine = create_engine(test_db_url)
    inspector = inspect(test_engine)
    created_tables = set(inspector.get_table_names())

    assert "alembic_version" in created_tables
    assert "users" in created_tables
    assert "websites" in created_tables
    assert "scans" in created_tables
    assert "vulnerabilities" in created_tables
    assert "recommendations" in created_tables
    assert "remediation_records" in created_tables
    assert "reports" in created_tables

    # 2. Execute Downgrade to base
    command.downgrade(alembic_cfg, "base")
    inspector = inspect(test_engine)
    remaining_tables = set(inspector.get_table_names())
    assert len(remaining_tables - {"alembic_version"}) == 0
