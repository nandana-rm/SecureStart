from typing import Any, Dict, List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal, get_db
from app.core.dependencies import get_current_user, log_audit_event
from app.models.scan import Scan
from app.models.user import AuditLog, User
from app.models.website import Website
from app.module2.pipeline import run_security_scan
from app.module2.validator import validate_scan_target
from app.modules.core_auth.verifier import generate_verification_token
from app.schemas.scan import ScanDetailResponse, ScanResponse, ScanTriggerRequest
from app.schemas.vulnerability import VulnerabilityResponse

router = APIRouter(prefix="/scans", tags=["Scans"])


def _extract_domain_label(url: str) -> str:
    from urllib.parse import urlparse
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if parsed.port and parsed.port not in (80, 443):
        return f"{host}:{parsed.port}"
    return host


def _compute_severity_breakdown(vulnerabilities) -> Dict[str, int]:
    breakdown: Dict[str, int] = {
        "High": 0,
        "Medium": 0,
        "Low": 0,
        "Informational": 0,
    }
    for vuln in vulnerabilities:
        sev = vuln.severity
        if sev in breakdown:
            breakdown[sev] += 1
        elif sev == "Critical":
            breakdown["Critical"] = breakdown.get("Critical", 0) + 1
        else:
            breakdown[sev] = breakdown.get(sev, 0) + 1
    return breakdown


def _load_telemetry_map(db: Session, scan_ids: List[str]) -> Dict[str, Dict[str, Any]]:
    """Loads persisted spider URLs and finding metadata for the requested scan IDs in a single query."""
    if not scan_ids:
        return {}
    target_ids = set(scan_ids)
    telemetry_map: Dict[str, Dict[str, Any]] = {}
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.action == "SCAN_TELEMETRY")
        .order_by(AuditLog.timestamp.desc())
        .all()
    )
    for entry in logs:
        details = entry.details or {}
        sid = details.get("scan_id")
        if sid in target_ids and sid not in telemetry_map:
            telemetry_map[sid] = details
            if len(telemetry_map) == len(target_ids):
                break
    return telemetry_map


def _load_scan_telemetry(db: Session, scan_id: str) -> Dict[str, Any]:
    """Loads persisted spider URLs and finding metadata (confidence/solution) for a single scan."""
    return _load_telemetry_map(db, [scan_id]).get(scan_id, {})


def _serialize_vulnerability(vuln, finding_meta: Dict[str, Dict[str, Optional[str]]]) -> VulnerabilityResponse:
    meta = finding_meta.get(str(vuln.fingerprint_hash or ""), {})
    solution = meta.get("solution")
    return VulnerabilityResponse(
        vuln_id=vuln.vuln_id,
        finding_id=vuln.fingerprint_hash or vuln.vuln_id,
        scan_id=vuln.scan_id,
        fingerprint_hash=vuln.fingerprint_hash,
        name=vuln.name,
        category=vuln.category,
        severity=vuln.severity,
        source=vuln.source,
        affected_url=vuln.affected_url,
        description=vuln.description,
        evidence=vuln.evidence,
        confidence=meta.get("confidence"),
        solution=solution,
        suggested_solution=solution,
        created_at=vuln.created_at,
        recommendation=vuln.recommendation,
    )


def _serialize_scan_summary(
    scan: Scan,
    db: Session,
    telemetry: Optional[Dict[str, Any]] = None,
) -> ScanResponse:
    site = scan.website
    vulns = scan.vulnerabilities or []
    telemetry_data = telemetry if telemetry is not None else _load_scan_telemetry(db, scan.scan_id)
    discovered_urls = list(telemetry_data.get("discovered_urls") or [])
    discovered_count = int(telemetry_data.get("discovered_url_count", len(discovered_urls)))
    total_vulns = len(vulns)

    return ScanResponse(
        scan_id=scan.scan_id,
        website_id=scan.website_id,
        status=scan.status,
        security_score=scan.security_score,
        error_message=scan.error_message,
        started_at=scan.started_at,
        completed_at=scan.completed_at,
        created_at=scan.created_at,
        domain=site.domain if site else None,
        url=site.url if site else None,
        score_rating=None,
        discovered_url_count=discovered_count,
        discovered_urls=discovered_urls,
        total_vulnerability_count=total_vulns,
        total_vulns=total_vulns,
        severity_breakdown=_compute_severity_breakdown(vulns),
    )


def execute_background_scan_task(scan_id: str):
    """
    Background worker executed by FastAPI BackgroundTasks.
    Delegates to Module 2's Sprint 1 OWASP ZAP scanning pipeline.
    """
    run_security_scan(scan_id, session_factory=SessionLocal)


@router.post("/", response_model=ScanResponse, status_code=status.HTTP_202_ACCEPTED)
def trigger_scan(
    trigger_in: ScanTriggerRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Scan Gatekeeper & Trigger.
    Supports triggering by website_id (verified user site) or validated allowlisted target_url.
    Rejects unapproved targets, unverified websites, and concurrent active scans.
    """
    site: Optional[Website] = None

    if trigger_in.website_id:
        site = db.query(Website).filter(Website.website_id == trigger_in.website_id).first()
        if not site:
            raise HTTPException(status_code=404, detail="Target website not found.")

        if site.user_id != current_user.user_id and current_user.role != "admin":
            raise HTTPException(status_code=403, detail="You do not own this website.")

        if not site.is_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Website ownership must be verified before scanning.",
            )

        is_valid, _, validation_msg = validate_scan_target(site.url)
        if not is_valid:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=validation_msg)

    elif trigger_in.target_url:
        is_valid, clean_url, validation_msg = validate_scan_target(trigger_in.target_url)
        if not is_valid:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=validation_msg)

        site = (
            db.query(Website)
            .filter(Website.user_id == current_user.user_id, Website.url == clean_url)
            .first()
        )
        if not site:
            site = Website(
                user_id=current_user.user_id,
                url=clean_url,
                domain=_extract_domain_label(clean_url),
                verification_token=generate_verification_token(),
                verification_method="allowlist",
                is_verified=True,
            )
            db.add(site)
            db.commit()
            db.refresh(site)
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either 'website_id' or 'target_url' must be provided.",
        )

    # Check for concurrent active scans for this user
    active_scan = (
        db.query(Scan)
        .join(Website, Scan.website_id == Website.website_id)
        .filter(
            Website.user_id == current_user.user_id,
            Scan.status.in_(["Pending", "Running", "QUEUED", "RUNNING"]),
        )
        .first()
    )
    if active_scan:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="You already have an active scan in progress. Please wait for it to complete.",
        )

    new_scan = Scan(
        website_id=site.website_id,
        status="Pending",
    )
    db.add(new_scan)
    db.commit()
    db.refresh(new_scan)

    log_audit_event(
        db=db,
        action="SCAN_TRIGGERED",
        user_id=current_user.user_id,
        details={"scan_id": new_scan.scan_id, "website_id": site.website_id, "domain": site.domain},
    )

    background_tasks.add_task(execute_background_scan_task, new_scan.scan_id)
    return _serialize_scan_summary(new_scan, db)


@router.get("/", response_model=List[ScanResponse])
def list_scans(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lists recent scans for websites owned by the authenticated user."""
    scans = (
        db.query(Scan)
        .join(Website, Scan.website_id == Website.website_id)
        .filter(Website.user_id == current_user.user_id)
        .order_by(Scan.created_at.desc())
        .limit(50)
        .all()
    )
    telemetry_map = _load_telemetry_map(db, [scan.scan_id for scan in scans])
    return [_serialize_scan_summary(scan, db, telemetry=telemetry_map.get(scan.scan_id, {})) for scan in scans]


@router.get("/{scan_id}", response_model=ScanDetailResponse)
def get_scan_detail(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieves full scan assessment including discovered URLs, normalized ZAP alerts,
    severity distribution, and scan lifecycle timestamps.
    """
    scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    site = scan.website
    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to view this scan")

    telemetry = _load_scan_telemetry(db, scan.scan_id)
    discovered_urls = list(telemetry.get("discovered_urls") or [])
    discovered_count = int(telemetry.get("discovered_url_count", len(discovered_urls)))
    finding_meta = telemetry.get("finding_meta") or {}

    serialized_vulns = [_serialize_vulnerability(v, finding_meta) for v in scan.vulnerabilities]
    severity_breakdown = _compute_severity_breakdown(scan.vulnerabilities)

    return ScanDetailResponse(
        scan_id=scan.scan_id,
        website_id=scan.website_id,
        status=scan.status,
        security_score=scan.security_score,
        error_message=scan.error_message,
        started_at=scan.started_at,
        completed_at=scan.completed_at,
        created_at=scan.created_at,
        domain=site.domain if site else None,
        url=site.url if site else None,
        score_rating=None,
        discovered_url_count=discovered_count,
        discovered_urls=discovered_urls,
        total_vulnerability_count=len(serialized_vulns),
        total_vulns=len(serialized_vulns),
        severity_breakdown=severity_breakdown,
        vulnerabilities=serialized_vulns,
    )
