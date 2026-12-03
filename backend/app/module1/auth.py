from typing import Optional, Dict, Any
import httpx
from fastapi import Depends, HTTPException, status, APIRouter
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.user import User, AuditLog

security = HTTPBearer(auto_error=False)
router = APIRouter(prefix="/auth", tags=["Module 1 - Supabase Auth"])


def validate_supabase_access_token(token: str) -> Optional[Dict[str, Any]]:
    """
    Validates a Supabase-issued access token.
    1. Uses local HS256 JWT verification if SUPABASE_JWT_SECRET is configured.
    2. Falls back to Supabase Auth /auth/v1/user verification using SUPABASE_URL + SUPABASE_ANON_KEY.
    Returns the Supabase user payload dict on success, or None if invalid/expired.
    """
    if not token or token.count(".") != 2:
        return None

    # 1. Optional fast local JWT signature verification
    if settings.SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            sub = payload.get("sub")
            email = payload.get("email")
            if sub and email:
                return {
                    "id": sub,
                    "email": email,
                    "user_metadata": payload.get("user_metadata", {}),
                }
        except JWTError:
            # Fall through to Supabase Auth API in case token uses asymmetric signing (ES256/RS256)
            pass

    # 2. Authoritative verification against Supabase Auth endpoint
    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        return None

    base_url = settings.SUPABASE_URL.rstrip("/")
    try:
        with httpx.Client(timeout=5.0) as client:
            response = client.get(
                f"{base_url}/auth/v1/user",
                headers={
                    "Authorization": f"Bearer {token}",
                    "apikey": settings.SUPABASE_ANON_KEY,
                },
            )
        if response.status_code == 200:
            data = response.json()
            if data.get("id") and data.get("email"):
                return data
    except httpx.RequestError:
        return None

    return None


def get_or_create_supabase_user(db: Session, sb_user: Dict[str, Any]) -> User:
    """
    Retrieves an existing SecureStart user profile or automatically provisions one
    on first-time Google OAuth sign-in via Supabase Auth.
    """
    sb_id = str(sb_user.get("id") or sb_user.get("sub") or "").strip()
    email = str(sb_user.get("email") or "").strip().lower()
    if not sb_id or not email:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Supabase token missing required identity claims.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter((User.user_id == sb_id) | (User.email == email)).first()
    if user:
        return user

    metadata = sb_user.get("user_metadata") or {}
    full_name = (
        metadata.get("full_name")
        or metadata.get("name")
        or email.split("@")[0]
        or "Google User"
    )

    new_user = User(
        user_id=sb_id,
        name=str(full_name)[:255],
        email=email,
        password_hash="SUPABASE_OAUTH_NO_PASSWORD",
        role="user",
        is_active=True,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    audit = AuditLog(
        user_id=new_user.user_id,
        action="USER_GOOGLE_SIGNIN",
        details={"email": new_user.email, "provider": "google", "first_login": True},
    )
    db.add(audit)
    db.commit()

    return new_user


def verify_supabase_token(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    """
    FastAPI dependency enforcing valid Supabase-issued Bearer token authentication.
    """
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    sb_user = validate_supabase_access_token(credentials.credentials)
    if sb_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Supabase authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = get_or_create_supabase_user(db, sb_user)
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been suspended. Contact support.",
        )

    return user


@router.post("/session")
def sync_google_session(
    current_user: User = Depends(verify_supabase_token),
    db: Session = Depends(get_db),
):
    """
    Validates the Supabase Google OAuth token, ensures the SecureStart user profile exists,
    and records the sign-in audit event.
    """
    audit = AuditLog(
        user_id=current_user.user_id,
        action="USER_SIGNIN",
        details={"email": current_user.email, "provider": "google"},
    )
    db.add(audit)
    db.commit()

    return {
        "status": "authenticated",
        "user": {
            "user_id": current_user.user_id,
            "name": current_user.name,
            "email": current_user.email,
            "role": current_user.role,
            "is_active": current_user.is_active,
        },
    }


@router.get("/verify")
def protected_endpoint(current_user: User = Depends(verify_supabase_token)):
    return {
        "message": "Supabase token validated successfully",
        "user_id": current_user.user_id,
        "email": current_user.email,
    }
