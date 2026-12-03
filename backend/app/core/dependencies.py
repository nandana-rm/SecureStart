from typing import Optional, Dict, Any
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import decode_access_token
from app.models.user import User, AuditLog
from app.module1.auth import validate_supabase_access_token, get_or_create_supabase_user

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    """
    Validates either a Supabase-issued OAuth access token or a local SecureStart JWT
    and returns the authenticated User instance (auto-creating Supabase profiles on first login).
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    user: Optional[User] = None

    # 1. Try local SecureStart JWT first (for dev/test compatibility)
    payload = decode_access_token(token)
    if payload is not None:
        user_id: Optional[str] = payload.get("sub")
        if user_id:
            user = db.query(User).filter(User.user_id == user_id).first()

    # 2. If not a local JWT, validate as a Supabase-issued access token (F-1.1)
    if user is None:
        sb_user = validate_supabase_access_token(token)
        if sb_user is None:
            raise credentials_exception
        user = get_or_create_supabase_user(db, sb_user)

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended. Contact support."
        )

    return user


def require_admin(
    current_user: User = Depends(get_current_user)
) -> User:
    """
    Ensures that the current user has Administrator privileges.
    """
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required for this operation."
        )
    return current_user


def log_audit_event(
    db: Session,
    action: str,
    user_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None
) -> AuditLog:
    """
    Utility helper to safely record an audit log event.
    """
    log_entry = AuditLog(
        user_id=user_id,
        action=action,
        details=details or {}
    )
    db.add(log_entry)
    db.commit()
    db.refresh(log_entry)
    return log_entry
