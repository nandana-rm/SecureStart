from urllib.parse import urlparse
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.dependencies import get_current_user, log_audit_event
from app.models.user import User
from app.models.website import Website
from app.models.scan import Scan
from app.schemas.website import (
    WebsiteCreate,
    WebsiteUpdate,
    WebsiteResponse,
    WebsiteVerifyRequest,
    WebsiteVerifyResponse,
)
from app.modules.core_auth.verifier import (
    generate_verification_token,
    verify_website_ownership,
)

router = APIRouter(prefix="/websites", tags=["Websites"])


def _extract_domain_label(normalized_url: str) -> str:
    """
    Extracts host[:port] so distinct local services (e.g., localhost:5500 vs localhost:5501)
    remain clearly distinguishable across the dashboard and database.
    """
    parsed = urlparse(normalized_url)
    host = (parsed.hostname or "").lower()
    if parsed.port:
        return f"{host}:{parsed.port}"
    return host


def _build_website_response(site: Website, db: Session) -> WebsiteResponse:
    latest_scan = (
        db.query(Scan)
        .filter(Scan.website_id == site.website_id, Scan.status.in_(["Completed", "COMPLETED"]))
        .order_by(Scan.completed_at.desc())
        .first()
    )
    return WebsiteResponse(
        website_id=site.website_id,
        user_id=site.user_id,
        url=site.url,
        domain=site.domain,
        verification_token=site.verification_token,
        verification_method=site.verification_method,
        is_verified=site.is_verified,
        created_at=site.created_at,
        latest_score=latest_scan.security_score if latest_scan else None,
        last_scanned_at=latest_scan.completed_at if latest_scan else None,
    )


@router.post("/", response_model=WebsiteResponse, status_code=status.HTTP_201_CREATED)
def register_website(
    website_in: WebsiteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Registers a new target website for the authenticated user and generates
    a unique verification token.
    """
    domain = _extract_domain_label(website_in.url)

    existing = db.query(Website).filter(
        Website.user_id == current_user.user_id,
        Website.url == website_in.url
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You have already registered {website_in.url}. Check your dashboard."
        )

    token = generate_verification_token()
    website = Website(
        user_id=current_user.user_id,
        url=website_in.url,
        domain=domain,
        verification_token=token,
        is_verified=False,
    )
    db.add(website)
    db.commit()
    db.refresh(website)

    log_audit_event(
        db=db,
        action="WEBSITE_REGISTER",
        user_id=current_user.user_id,
        details={"website_id": website.website_id, "url": website.url, "domain": domain}
    )

    return website


@router.get("/", response_model=List[WebsiteResponse])
def list_user_websites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists all websites registered by the authenticated user, annotated with
    latest security score and scan timestamp.
    """
    websites = (
        db.query(Website)
        .filter(Website.user_id == current_user.user_id)
        .order_by(Website.created_at.desc())
        .all()
    )
    return [_build_website_response(site, db) for site in websites]


@router.get("/{website_id}", response_model=WebsiteResponse)
def get_website_detail(
    website_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieves details for a specific registered website.
    """
    site = db.query(Website).filter(Website.website_id == website_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Website not found")

    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to view this website")

    return _build_website_response(site, db)


@router.put("/{website_id}", response_model=WebsiteResponse)
def update_website(
    website_id: str,
    website_in: WebsiteUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Updates a registered website URL (PRD F-1.2).
    Resets verification status and generates a fresh verification token so allowlist
    verification must be re-confirmed before scanning.
    """
    site = db.query(Website).filter(Website.website_id == website_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Website not found")

    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to edit this website")

    duplicate = db.query(Website).filter(
        Website.user_id == site.user_id,
        Website.url == website_in.url,
        Website.website_id != website_id,
    ).first()
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{website_in.url} is already registered under your account."
        )

    new_domain = _extract_domain_label(website_in.url)
    old_url = site.url

    site.url = website_in.url
    site.domain = new_domain
    site.is_verified = False
    site.verification_method = None
    site.verification_token = generate_verification_token()
    db.commit()
    db.refresh(site)

    log_audit_event(
        db=db,
        action="WEBSITE_UPDATED",
        user_id=current_user.user_id,
        details={"website_id": site.website_id, "old_url": old_url, "new_url": site.url}
    )

    return _build_website_response(site, db)


@router.delete("/{website_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_website(
    website_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Permanently deletes a registered website and all its child scans and reports.
    """
    site = db.query(Website).filter(Website.website_id == website_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Website not found")

    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to delete this website")

    domain = site.domain
    db.delete(site)
    db.commit()

    log_audit_event(
        db=db,
        action="WEBSITE_DELETED",
        user_id=current_user.user_id,
        details={"website_id": website_id, "domain": domain}
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{website_id}/verify", response_model=WebsiteVerifyResponse)
def verify_website(
    website_id: str,
    verify_in: WebsiteVerifyRequest = WebsiteVerifyRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Verifies a registered website against the developer-controlled local target allowlist
    (PRD F-1.3), or reserved DNS TXT / HTML verification methods.
    """
    site = db.query(Website).filter(Website.website_id == website_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Website not found")

    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to verify this website")

    success, message = verify_website_ownership(
        url=site.url,
        domain=site.domain,
        expected_token=site.verification_token,
        method=verify_in.method,
    )

    if success:
        site.is_verified = True
        site.verification_method = verify_in.method
        db.commit()

        log_audit_event(
            db=db,
            action="WEBSITE_VERIFIED",
            user_id=current_user.user_id,
            details={"website_id": site.website_id, "url": site.url, "method": verify_in.method}
        )

    return WebsiteVerifyResponse(
        website_id=site.website_id,
        is_verified=site.is_verified,
        verification_method=site.verification_method,
        message=message,
    )


@router.get("/{website_id}/verification-file")
def get_verification_file_content(
    website_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Returns the downloadable file content for reserved HTML file verification.
    """
    site = db.query(Website).filter(Website.website_id == website_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Website not found")

    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")

    content = f"securestart-verify={site.verification_token}\n"
    return Response(
        content=content,
        media_type="text/plain",
        headers={"Content-Disposition": 'attachment; filename="securestart-verify.txt"'}
    )
