"""
Module 3: Cross-Scan Remediation Tracking & Verification Engine
Owner: Nandana Rajesh Menon
Implements decoupled manual workflow vs. automated scan verification (PRD F-3.2 / SCRUM-29).
"""

import hashlib
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import urlsplit, urlunsplit

from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.report import RemediationRecord
from app.models.scan import Scan, Vulnerability

VALID_MANUAL_STATUSES = ("Pending", "In Progress", "Ready for Verification")
VALID_VERIFIED_STATUSES = ("Unverified", "Still Detected", "Verified Resolved")

SEVERITY_PRIORITY_MAP: Dict[str, int] = {
    "Critical": 1,
    "High": 1,
    "Medium": 2,
    "Low": 3,
    "Informational": 3,
}


def _normalize_url(url: Optional[str]) -> str:
    if not url:
        return ""
    raw = str(url).strip()
    try:
        parsed = urlsplit(raw)
        path = parsed.path.rstrip("/")
        return urlunsplit((parsed.scheme.lower(), parsed.netloc.lower(), path, parsed.query, "")).lower()
    except Exception:
        return raw.lower().rstrip("/")


def resolve_vulnerability_fingerprint(vuln: Vulnerability) -> str:
    """
    Uses Module 2's fingerprint_hash if populated, otherwise generates a deterministic
    SHA-256 fingerprint from (name, normalized_url, category) for cross-scan tracking.
    """
    if vuln.fingerprint_hash and vuln.fingerprint_hash.strip():
        return vuln.fingerprint_hash.strip()

    seed = "|".join([
        (vuln.name or "").strip().lower(),
        _normalize_url(vuln.affected_url),
        (vuln.category or "").strip().lower(),
    ])
    return hashlib.sha256(seed.encode("utf-8")).hexdigest()[:16]


def reconcile_scan_remediations(
    scan_id: str,
    db: Optional[Session] = None,
) -> Dict[str, Any]:
    """
    Reconciles a COMPLETED scan's findings against existing `remediation_records`
    for the target website:
    - Matching fingerprint found in new scan -> updates `verified_status = 'Still Detected'`.
    - Previously tracked fingerprint absent in new scan -> marks `verified_status = 'Verified Resolved'`.
    - New fingerprint -> inserts a new `RemediationRecord` (`Pending` / `Unverified`).
    Note: `manual_status` is NEVER overwritten by automated verification.
    """
    owns_session = db is None
    session = db or SessionLocal()
    now = datetime.now(timezone.utc)

    try:
        scan = session.query(Scan).filter(Scan.scan_id == scan_id).first()
        if not scan:
            raise ValueError(f"Scan '{scan_id}' not found.")
        if scan.status != "COMPLETED":
            raise ValueError(f"Cannot reconcile incomplete scan '{scan_id}' (status={scan.status}).")

        vulns = session.query(Vulnerability).filter(Vulnerability.scan_id == scan_id).all()

        # Deduplicate scan findings by fingerprint
        current_by_fp: Dict[str, Vulnerability] = {}
        for vuln in vulns:
            fp = resolve_vulnerability_fingerprint(vuln)
            if not vuln.fingerprint_hash:
                vuln.fingerprint_hash = fp
            if fp not in current_by_fp:
                current_by_fp[fp] = vuln

        existing_records: List[RemediationRecord] = (
            session.query(RemediationRecord)
            .filter(RemediationRecord.website_id == scan.website_id)
            .all()
        )
        existing_by_fp: Dict[str, RemediationRecord] = {
            rec.fingerprint_hash: rec for rec in existing_records
        }

        created_count = 0
        still_detected_count = 0
        resolved_count = 0

        # 1. Process findings detected in this scan
        for fp, vuln in current_by_fp.items():
            rec = existing_by_fp.get(fp)
            if rec is None:
                rec = RemediationRecord(
                    website_id=scan.website_id,
                    fingerprint_hash=fp,
                    vuln_name=vuln.name,
                    severity=vuln.severity,
                    manual_status="Pending",
                    verified_status="Unverified",
                    previous_scan_status=None,
                    latest_scan_status="Detected",
                    assigned_priority=SEVERITY_PRIORITY_MAP.get(vuln.severity, 2),
                    first_detected_at=now,
                    last_checked_at=now,
                )
                session.add(rec)
                created_count += 1
            else:
                rec.previous_scan_status = rec.latest_scan_status
                rec.latest_scan_status = "Detected"
                rec.verified_status = "Still Detected"
                rec.severity = vuln.severity
                rec.vuln_name = vuln.name
                rec.last_checked_at = now
                rec.verified_resolved_at = None  # Reset in case of regression
                still_detected_count += 1

        # 2. Mark previously tracked records absent from this scan as Verified Resolved
        for fp, rec in existing_by_fp.items():
            if fp not in current_by_fp:
                rec.previous_scan_status = rec.latest_scan_status
                rec.latest_scan_status = "Resolved"
                rec.verified_status = "Verified Resolved"
                rec.last_checked_at = now
                if rec.verified_resolved_at is None:
                    rec.verified_resolved_at = now
                resolved_count += 1

        session.commit()
        return {
            "scan_id": scan_id,
            "website_id": scan.website_id,
            "created": created_count,
            "still_detected": still_detected_count,
            "verified_resolved": resolved_count,
            "total_tracked": len(set(existing_by_fp.keys()) | set(current_by_fp.keys())),
        }
    except Exception:
        session.rollback()
        raise
    finally:
        if owns_session:
            session.close()


def update_remediation_record(
    rem_id: str,
    db: Session,
    manual_status: Optional[str] = None,
    developer_notes: Optional[str] = None,
) -> RemediationRecord:
    """
    Updates a website owner's manual remediation workflow status and developer notes
    without modifying automated verification status (`verified_status`).
    """
    record = db.query(RemediationRecord).filter(RemediationRecord.rem_id == rem_id).first()
    if not record:
        raise ValueError(f"Remediation record '{rem_id}' not found.")

    if manual_status is not None:
        if manual_status not in VALID_MANUAL_STATUSES:
            raise ValueError(
                f"Invalid manual_status '{manual_status}'. Must be one of: {', '.join(VALID_MANUAL_STATUSES)}"
            )
        record.manual_status = manual_status

    if developer_notes is not None:
        record.developer_notes = developer_notes

    db.commit()
    db.refresh(record)
    return record
