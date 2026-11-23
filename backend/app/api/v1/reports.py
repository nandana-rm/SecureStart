import os
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.scan import Scan
from app.models.report import Report

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/scans/{scan_id}/download")
def download_pdf_report(
    scan_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Downloads the compiled PDF security report for a completed scan.
    """
    scan = db.query(Scan).filter(Scan.scan_id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")

    site = scan.website
    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to access this report")

    if scan.status != "COMPLETED":
        raise HTTPException(status_code=400, detail="Cannot generate report for an incomplete scan.")

    # Check if a report record already exists
    report = db.query(Report).filter(Report.scan_id == scan.scan_id).first()
    if report and os.path.exists(report.file_path):
        with open(report.file_path, "rb") as f:
            pdf_bytes = f.read()
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="SecureStart-Report-{scan.scan_id[:8]}.pdf"'}
        )

    return {"message": "Report generation service ready. Report will compile upon scan completion."}
