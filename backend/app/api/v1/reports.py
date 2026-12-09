import os
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, log_audit_event
from app.models.report import Report
from app.models.scan import Scan
from app.models.user import User
from app.models.website import Website
from app.module3.pdf_generator import generate_scan_pdf_report
from app.schemas.report import ReportResponse

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/", response_model=List[ReportResponse])
def list_reports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists compiled PDF security reports belonging to the authenticated user's websites.
    """
    query = db.query(Report).join(Scan, Report.scan_id == Scan.scan_id).join(
        Website, Scan.website_id == Website.website_id
    )
    if current_user.role != "admin":
        query = query.filter(Website.user_id == current_user.user_id)

    return query.order_by(Report.generated_at.desc()).limit(50).all()


@router.get("/scans/{scan_id}/download")
def download_pdf_report(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Downloads the compiled PDF security report for a completed scan.
    Compiles the ReportLab PDF on demand if it has not yet been generated.
    """
    scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    site = scan.website
    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to access this report")

    if str(scan.status or "").upper() != "COMPLETED":
        raise HTTPException(status_code=400, detail="Cannot generate report for an incomplete scan.")

    report = db.query(Report).filter(Report.scan_id == scan.scan_id).first()
    if report and report.file_path and os.path.exists(report.file_path):
        with open(report.file_path, "rb") as f:
            pdf_bytes = f.read()
        download_name = report.file_name or f"SecureStart-Report-{scan.scan_id[:8]}.pdf"
    else:
        report, pdf_bytes = generate_scan_pdf_report(scan_id=scan.scan_id, db=db)
        download_name = report.file_name or f"SecureStart-Report-{scan.scan_id[:8]}.pdf"
        log_audit_event(
            db=db,
            action="REPORT_GENERATED",
            user_id=current_user.user_id,
            details={"scan_id": scan.scan_id, "report_id": report.report_id, "file_name": download_name},
        )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{download_name}"'},
    )
