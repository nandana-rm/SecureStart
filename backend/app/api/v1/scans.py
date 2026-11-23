from typing import List, Dict
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session
from app.core.database import get_db, SessionLocal
from app.core.dependencies import get_current_user, log_audit_event
from app.models.user import User
from app.models.website import Website
from app.models.scan import Scan, Vulnerability
from app.schemas.scan import (
    ScanTriggerRequest,
    ScanResponse,
    ScanDetailResponse,
)

router = APIRouter(prefix="/scans", tags=["Scans"])


def compute_score_rating(score: int) -> str:
    if score >= 80:
        return "Good"
    elif score >= 50:
        return "Needs Attention"
    else:
        return "At Risk"


def execute_background_scan_task(scan_id: str):
    """
    Background worker hook executed by FastAPI BackgroundTasks.
    Updates scan status from QUEUED -> RUNNING -> COMPLETED.
    Module 2 scanner engine hooks directly in here.
    """
    db: Session = SessionLocal()
    try:
        scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
        if not scan:
            return

        scan.status = "RUNNING"
        scan.started_at = datetime.now(timezone.utc)
        db.commit()

        # In foundation mode, if custom/ZAP engines aren't actively running,
        # we can provide baseline completion or let Module 2 execute.
        # Here we record initial completion placeholder with 100 base score.
        scan.status = "COMPLETED"
        scan.security_score = 100
        scan.completed_at = datetime.now(timezone.utc)
        db.commit()
    except Exception as e:
        db.rollback()
        scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
        if scan:
            scan.status = "FAILED"
            scan.error_message = str(e)
            scan.completed_at = datetime.now(timezone.utc)
            db.commit()
    finally:
        db.close()


@router.post("/", response_model=ScanResponse, status_code=status.HTTP_202_ACCEPTED)
def trigger_scan(
    trigger_in: ScanTriggerRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Scan Gatekeeper & Trigger.
    Verifies ownership, verification status, and concurrent scan limits before queueing.
    """
    # 1. Check website existence & ownership
    site = db.query(Website).filter(Website.website_id == trigger_in.website_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Target website not found.")

    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="You do not own this website.")

    # 2. Check ownership verification
    if not site.is_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Website ownership must be verified before scanning."
        )

    # 3. Check for concurrent active scans for this user
    active_scan = (
        db.query(Scan)
        .join(Website, Scan.website_id == Website.website_id)
        .filter(
            Website.user_id == current_user.user_id,
            Scan.status.in_(["QUEUED", "RUNNING"])
        )
        .first()
    )
    if active_scan:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="You already have an active scan in progress. Please wait for it to complete."
        )

    # Create scan record in QUEUED status
    new_scan = Scan(
        website_id=site.website_id,
        status="QUEUED"
    )
    db.add(new_scan)
    db.commit()
    db.refresh(new_scan)

    log_audit_event(
        db=db,
        action="SCAN_TRIGGERED",
        user_id=current_user.user_id,
        details={"scan_id": new_scan.scan_id, "website_id": site.website_id, "domain": site.domain}
    )

    # Dispatch to background task worker
    background_tasks.add_task(execute_background_scan_task, new_scan.scan_id)

    return new_scan


@router.get("/", response_model=List[ScanResponse])
def list_scans(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists recent scans for websites owned by the authenticated user.
    """
    scans = (
        db.query(Scan)
        .join(Website, Scan.website_id == Website.website_id)
        .filter(Website.user_id == current_user.user_id)
        .order_by(Scan.created_at.desc())
        .limit(50)
        .all()
    )
    return scans


@router.get("/{scan_id}", response_model=ScanDetailResponse)
def get_scan_detail(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieves full scan assessment including vulnerabilities, severity distribution,
    and score rating.
    """
    scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    site = scan.website
    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to view this scan")

    # Tally severity counts
    severity_breakdown: Dict[str, int] = {
        "Critical": 0,
        "High": 0,
        "Medium": 0,
        "Low": 0,
        "Informational": 0,
    }
    for vuln in scan.vulnerabilities:
        if vuln.severity in severity_breakdown:
            severity_breakdown[vuln.severity] += 1
        else:
            severity_breakdown[vuln.severity] = 1

    rating = compute_score_rating(scan.security_score) if scan.security_score is not None else None

    return ScanDetailResponse(
        scan_id=scan.scan_id,
        website_id=scan.website_id,
        status=scan.status,
        security_score=scan.security_score,
        error_message=scan.error_message,
        started_at=scan.started_at,
        completed_at=scan.completed_at,
        created_at=scan.created_at,
        vulnerabilities=scan.vulnerabilities,
        severity_breakdown=severity_breakdown,
        score_rating=rating,
    )
