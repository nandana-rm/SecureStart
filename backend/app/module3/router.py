"""
Module 3: AI Remediation Engine, Remediation Tracking, History & Report Router
Owner: Nandana Rajesh Menon
"""

from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.database import check_db_connection, get_db, get_sanitized_db_info
from app.core.dependencies import get_current_user, log_audit_event
from app.models.report import RemediationRecord, Report
from app.models.scan import Scan
from app.models.user import User
from app.models.website import Website
from app.module3.ai_engine import generate_recommendations
from app.module3.remediation_tracker import (
    reconcile_scan_remediations,
    update_remediation_record,
)
from app.schemas.report import (
    ReconcileResponse,
    RemediateScanResponse,
    RemediationRecordResponse,
    RemediationUpdateRequest,
    ScanHistoryItem,
    ScanHistoryResponse,
    ScanTrendPoint,
)

router = APIRouter(prefix="/module3", tags=["Module 3 - AI Remediation & Reports"])


def _authorize_website(website_id: str, current_user: User, db: Session) -> Website:
    site = db.query(Website).filter(Website.website_id == website_id).first()
    if not site:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Website not found")
    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this website")
    return site


def _authorize_scan(scan_id: str, current_user: User, db: Session) -> Scan:
    scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    site = scan.website
    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this scan")
    return scan


def _score_rating(score: Optional[int]) -> Optional[str]:
    if score is None:
        return None
    if score >= 80:
        return "Good"
    if score >= 50:
        return "Needs Attention"
    return "At Risk"


@router.get("/status")
def module3_status():
    return {
        "module": "Module 3 - AI Remediation Engine & PDF Reporting",
        "owner": "Nandana Rajesh Menon",
        "status": "ready",
    }


@router.get("/db-health")
def database_health_check():
    """
    Health check endpoint for the shared Supabase PostgreSQL connection (SCRUM-27).
    Returns sanitized database metadata and ping status without exposing credentials.
    """
    is_healthy, message = check_db_connection()
    db_info = get_sanitized_db_info()
    return {
        "status": "healthy" if is_healthy else "unhealthy",
        "message": message,
        "database": db_info,
    }


@router.post("/scans/{scan_id}/remediate", response_model=RemediateScanResponse)
def trigger_scan_remediation(
    scan_id: str,
    force: bool = Query(default=False, description="Regenerate existing recommendations if true"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generates structured plain-English AI/fallback remediations for all vulnerabilities
    in a completed scan and updates cross-scan remediation tracking records.
    """
    scan = _authorize_scan(scan_id, current_user, db)
    if scan.status != "COMPLETED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot generate remediations for an incomplete scan.",
        )

    summary = generate_recommendations(scan_id=scan.scan_id, db=db, force_regenerate=force)
    reconcile_scan_remediations(scan_id=scan.scan_id, db=db)

    log_audit_event(
        db=db,
        action="REMEDIATION_GENERATED",
        user_id=current_user.user_id,
        details={"scan_id": scan.scan_id, "generated": summary["generated"]},
    )
    return RemediateScanResponse(**summary)


@router.get("/websites/{website_id}/history", response_model=ScanHistoryResponse)
def get_website_scan_history(
    website_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns scan score trend points and detailed scan history for a website (PRD F-3.3).
    """
    site = _authorize_website(website_id, current_user, db)

    scans = (
        db.query(Scan)
        .filter(Scan.website_id == site.website_id)
        .order_by(func.coalesce(Scan.completed_at, Scan.created_at).desc(), Scan.created_at.desc())
        .all()
    )

    reports_by_scan = {
        r.scan_id: r
        for r in db.query(Report).filter(Report.website_id == site.website_id).all()
    }

    history_items: List[ScanHistoryItem] = []
    trend_points: List[ScanTrendPoint] = []

    for scan in scans:
        breakdown: Dict[str, int] = {
            "Critical": 0,
            "High": 0,
            "Medium": 0,
            "Low": 0,
            "Informational": 0,
        }
        for vuln in scan.vulnerabilities:
            breakdown[vuln.severity] = breakdown.get(vuln.severity, 0) + 1

        report = reports_by_scan.get(scan.scan_id) or (scan.reports[0] if scan.reports else None)
        event_dt = scan.completed_at or scan.created_at

        history_items.append(
            ScanHistoryItem(
                scan_id=scan.scan_id,
                date=event_dt,
                security_score=scan.security_score,
                score_rating=_score_rating(scan.security_score),
                severity_breakdown=breakdown,
                total_vulnerabilities=len(scan.vulnerabilities),
                status=scan.status,
                report_available=scan.status == "COMPLETED",
                report_id=report.report_id if report else None,
            )
        )

        if scan.status == "COMPLETED" and scan.security_score is not None:
            trend_points.append(
                ScanTrendPoint(
                    scan_id=scan.scan_id,
                    date=event_dt.strftime("%Y-%m-%d"),
                    security_score=scan.security_score,
                    critical_high_count=breakdown["Critical"] + breakdown["High"],
                )
            )

    # Trend line charts read chronologically left-to-right
    trend_points.reverse()

    return ScanHistoryResponse(
        website_id=site.website_id,
        domain=site.domain,
        url=site.url,
        total_scans=len(history_items),
        trend_data=trend_points,
        history=history_items,
    )


@router.get("/websites/{website_id}/remediations", response_model=List[RemediationRecordResponse])
def list_website_remediations(
    website_id: str,
    manual_status: Optional[str] = Query(default=None),
    verified_status: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists cross-scan tracked remediation records for a website, sorted by urgency.
    """
    site = _authorize_website(website_id, current_user, db)

    query = db.query(RemediationRecord).filter(RemediationRecord.website_id == site.website_id)
    if manual_status:
        query = query.filter(RemediationRecord.manual_status == manual_status)
    if verified_status:
        query = query.filter(RemediationRecord.verified_status == verified_status)

    return query.order_by(
        RemediationRecord.assigned_priority.asc(),
        RemediationRecord.first_detected_at.desc(),
    ).all()


@router.patch("/remediations/{rem_id}", response_model=RemediationRecordResponse)
def patch_remediation_record(
    rem_id: str,
    payload: RemediationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Updates a website owner's manual remediation workflow state or developer notes
    while keeping automated scan verification status decoupled.
    """
    record = db.query(RemediationRecord).filter(RemediationRecord.rem_id == rem_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Remediation record not found")

    _authorize_website(record.website_id, current_user, db)

    updated = update_remediation_record(
        rem_id=rem_id,
        db=db,
        manual_status=payload.manual_status,
        developer_notes=payload.developer_notes,
    )
    return updated


@router.post("/websites/{website_id}/reconcile/{scan_id}", response_model=ReconcileResponse)
def reconcile_website_scan(
    website_id: str,
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Runs cross-scan fingerprint matching against a completed scan to mark issues
    as 'Still Detected' or 'Verified Resolved'.
    """
    _authorize_website(website_id, current_user, db)
    scan = _authorize_scan(scan_id, current_user, db)
    if scan.website_id != website_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Scan does not belong to the specified website.",
        )
    if scan.status != "COMPLETED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only COMPLETED scans can be reconciled.",
        )

    result = reconcile_scan_remediations(scan_id=scan.scan_id, db=db)
    return ReconcileResponse(**result)
