"""
Module 2: Security Scan Execution Pipeline (Sprint 1 – OWASP ZAP Passive Workflow)
Tasks: Phase 3.A–3.D (Validation, ZAP Connectivity, Spidering, Passive Scan, Normalization)
Owner: Viya Pinto

Sprint 1 Scope:
1. Validate target URL against approved targets (http://localhost:5500, 5501, 3000).
2. Transition scan status Pending -> Running.
3. Verify OWASP ZAP health & target reachability.
4. Execute bounded ZAP spider (max depth 2, max duration 2 mins) and retrieve discovered URLs.
5. Wait for ZAP passive scan completion and retrieve passive alerts (no active scanning).
6. Normalize alerts into a consistent, Module 3-ready and Sprint 2-extensible format.
7. Persist Vulnerability records and scan telemetry to PostgreSQL without altering DB schema.
8. Transition scan status to Completed (or Failed with clear diagnostics).

Note: Custom Python checks (custom_checks.py) and dynamic risk scoring (scoring.py)
are reserved for Sprint 2 and are intentionally not executed here.
"""

from datetime import datetime, timezone
import logging
from typing import Any, Callable, Dict, Iterable, List, Optional
from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.scan import Scan, Vulnerability
from app.models.user import AuditLog
from app.module2.deduplication import deduplicate_findings
from app.module2.normalization import normalize_findings
from app.module2.validator import validate_scan_target
from app.module2.zap_scanner import run_zap_passive_scan
from app.module3.ai_engine import generate_recommendations


logger = logging.getLogger(__name__)


def _save_scan_telemetry(
    db: Session,
    user_id: Optional[str],
    scan_id: str,
    discovered_urls: List[str],
    unique_findings: List[Dict[str, Any]],
    commit: bool = True,
) -> None:
    """
    Persists Sprint 1 spider results (discovered URLs) and extended normalized alert
    metadata (confidence, suggested solution) inside the existing AuditLog JSON store
    so zero extra tables or migrations are needed.
    """
    finding_meta: Dict[str, Dict[str, Optional[str]]] = {}
    for item in unique_findings:
        key = item.get("fingerprint_hash") or item.get("finding_id")
        if key:
            finding_meta[str(key)] = {
                "confidence": item.get("confidence"),
                "solution": item.get("solution") or item.get("suggested_solution"),
            }

    telemetry = AuditLog(
        user_id=user_id,
        action="SCAN_TELEMETRY",
        details={
            "scan_id": scan_id,
            "discovered_urls": discovered_urls,
            "discovered_url_count": len(discovered_urls),
            "total_vulnerability_count": len(unique_findings),
            "finding_meta": finding_meta,
        },
    )
    db.add(telemetry)
    if commit:
        db.commit()


def run_security_scan(
    scan_id: str,
    session_factory: Callable[[], Session] = SessionLocal,
    extra_check_runners: Optional[Iterable[Callable[[str, List[str]], List[Dict[str, Any]]]]] = None,
) -> Dict[str, Any]:
    """
    Executes the Sprint 1 OWASP ZAP scanning workflow for a Scan record.

    Extensible Sprint 2 Hook:
        `extra_check_runners` allows future Sprint 2 custom Python checks to plug into
        the exact same normalization pipeline without modifying this orchestration flow.
    """
    db: Session = session_factory()
    try:
        scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
        if not scan:
            return {"scan_id": scan_id, "status": "NOT_FOUND"}

        website = scan.website
        if not website:
            scan.status = "Failed"
            scan.error_message = "Associated website record not found."
            scan.completed_at = datetime.now(timezone.utc)
            db.commit()
            return {"scan_id": scan_id, "status": "Failed", "error": scan.error_message}

        # 1. Validate target URL against approved targets before touching ZAP
        is_valid, validated_url, validation_msg = validate_scan_target(website.url)
        if not is_valid:
            scan.status = "Failed"
            scan.error_message = validation_msg
            scan.completed_at = datetime.now(timezone.utc)
            db.commit()
            return {"scan_id": scan_id, "status": "Failed", "error": validation_msg}

        # 2. Transition scan state -> Running
        scan.status = "Running"
        scan.started_at = datetime.now(timezone.utc)
        scan.error_message = None
        db.commit()

        # 3. Execute OWASP ZAP Spider + Passive Scan
        zap_result = run_zap_passive_scan(validated_url)

        if not zap_result.get("zap_available"):
            scan.status = "Failed"
            scan.error_message = zap_result.get("error") or "OWASP ZAP daemon is unavailable."
            scan.completed_at = datetime.now(timezone.utc)
            db.commit()
            return {"scan_id": scan.scan_id, "status": "Failed", "error": scan.error_message}

        if not zap_result.get("target_reachable"):
            scan.status = "Failed"
            scan.error_message = zap_result.get("error") or f"Target website {validated_url} is unavailable."
            scan.completed_at = datetime.now(timezone.utc)
            db.commit()
            return {"scan_id": scan.scan_id, "status": "Failed", "error": scan.error_message}

        discovered_urls: List[str] = list(zap_result.get("discovered_urls") or [])
        raw_findings: List[Dict[str, Any]] = list(zap_result.get("alerts") or [])

        # Sprint 2 extensibility hook (empty by default during Sprint 1)
        if extra_check_runners:
            for runner in extra_check_runners:
                raw_findings.extend(runner(validated_url, discovered_urls))

        # 4. Normalize and deduplicate findings into consistent extensible schema
        normalized_findings = normalize_findings(raw_findings, default_url=validated_url)
        unique_findings = deduplicate_findings(normalized_findings)

        # 5. Persist normalized Vulnerability records (clear stale rows if re-run)
        db.query(Vulnerability).filter(Vulnerability.scan_id == scan.scan_id).delete()

        for item in unique_findings:
            vuln = Vulnerability(
                scan_id=scan.scan_id,
                fingerprint_hash=item.get("fingerprint_hash"),
                name=str(item.get("name", "Unnamed Vulnerability"))[:255],
                category=str(item.get("category", "A05:2021-Security Misconfiguration"))[:255],
                severity=str(item.get("severity", "Informational"))[:50],
                source=str(item.get("source", "ZAP"))[:50],
                affected_url=str(item.get("affected_url", validated_url))[:1000],
                description=item.get("description"),
                evidence=item.get("evidence"),
            )
            db.add(vuln)

        # 6. Persist telemetry before committing Completed status so pollers always read complete metadata atomically
        _save_scan_telemetry(
            db=db,
            user_id=website.user_id,
            scan_id=scan.scan_id,
            discovered_urls=discovered_urls,
            unique_findings=unique_findings,
            commit=False,
        )

        # 7. Finalize Scan record atomically with telemetry (security_score remains None in Sprint 1 until Sprint 2)
        scan.status = "Completed"
        scan.completed_at = datetime.now(timezone.utc)
        db.commit()

        # 8. Keep Module 3 handoff hook ready without breaking if stub is no-op
        try:
            generate_recommendations(scan.scan_id)
        except Exception as rec_exc:
            logger.warning("Module 3 handoff raised error for scan %s: %s", scan.scan_id, rec_exc)

        return {
            "scan_id": scan.scan_id,
            "status": scan.status,
            "target_url": validated_url,
            "discovered_urls": discovered_urls,
            "discovered_url_count": len(discovered_urls),
            "total_vulnerability_count": len(unique_findings),
            "findings": unique_findings,
        }

    except Exception as exc:
        db.rollback()
        scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
        if scan:
            scan.status = "Failed"
            scan.error_message = str(exc)
            scan.completed_at = datetime.now(timezone.utc)
            db.commit()
        return {"scan_id": scan_id, "status": "Failed", "error": str(exc)}
    finally:
        db.close()


def enqueue_scan(
    scan_id: str,
    target_url: str = "",
    background_tasks: Optional[BackgroundTasks] = None,
) -> None:
    """
    Enqueues or executes the Module 2 Sprint 1 OWASP ZAP scan pipeline.
    """
    if background_tasks is not None:
        background_tasks.add_task(run_security_scan, scan_id)
    else:
        run_security_scan(scan_id)
