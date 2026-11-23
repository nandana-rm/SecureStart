from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import require_admin, log_audit_event
from app.models.user import User, AuditLog
from app.models.website import Website
from app.models.scan import Scan
from app.schemas.auth import UserResponse
from app.schemas.scan import ScanResponse
from app.schemas.admin import (
    AdminStatsResponse,
    UserStatusUpdate,
    AuditLogResponse,
)

router = APIRouter(prefix="/admin", tags=["Admin Governance"])


@router.get("/stats", response_model=AdminStatsResponse)
def get_admin_stats(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Returns platform-wide summary metrics.
    """
    total_users = db.query(User).count()
    total_verified_websites = db.query(Website).filter(Website.is_verified == True).count()
    total_scans_run = db.query(Scan).count()

    return AdminStatsResponse(
        total_users=total_users,
        total_verified_websites=total_verified_websites,
        total_scans_run=total_scans_run,
    )


@router.get("/users", response_model=List[UserResponse])
def list_all_users(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Lists all registered users in the platform.
    """
    users = db.query(User).order_by(User.created_at.desc()).all()
    return users


@router.patch("/users/{user_id}/status", response_model=UserResponse)
def update_user_status(
    user_id: str,
    status_update: UserStatusUpdate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Suspends or activates a user account.
    """
    user = db.query(User).filter(User.user_id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.user_id == admin_user.user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot suspend their own account."
        )

    user.is_active = status_update.is_active
    db.commit()
    db.refresh(user)

    action = "USER_ACTIVATED" if user.is_active else "USER_SUSPENDED"
    log_audit_event(
        db=db,
        action=action,
        user_id=admin_user.user_id,
        details={"target_user_id": user.user_id, "target_email": user.email}
    )

    return user


@router.get("/scans", response_model=List[ScanResponse])
def monitor_all_scans(
    limit: int = Query(50, ge=1, le=200),
    status_filter: Optional[str] = Query(None, description="Filter by status (QUEUED, RUNNING, COMPLETED, FAILED)"),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Global scan monitor across all users and websites.
    """
    query = db.query(Scan).order_by(Scan.created_at.desc())
    if status_filter:
        query = query.filter(Scan.status == status_filter.upper())
    return query.limit(limit).all()


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(
    limit: int = Query(100, ge=1, le=500),
    action: Optional[str] = Query(None, description="Filter by action type"),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Retrieves filterable audit log history.
    """
    query = db.query(AuditLog).order_by(AuditLog.timestamp.desc())
    if action:
        query = query.filter(AuditLog.action == action)
    return query.limit(limit).all()
