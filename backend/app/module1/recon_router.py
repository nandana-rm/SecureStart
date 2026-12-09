from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, log_audit_event
from app.models.user import User
from app.models.website import Website
from app.models.scan import Scan
from app.schemas.website import validate_public_url
from app.schemas.attack_surface import ReconRunRequest, AttackSurfaceMapResponse
from app.module1.recon.service import run_website_recon, get_attack_surface_map

router = APIRouter(prefix="/recon", tags=["Module 1 - Reconnaissance & Attack Surface"])


@router.post("/{website_id}/run", response_model=AttackSurfaceMapResponse)
async def trigger_website_recon(
    website_id: str,
    options: ReconRunRequest = ReconRunRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Executes Module 1 Website Reconnaissance & Attack Surface Mapping (PRD F-1.4)
    on a verified website after enforcing gatekeeper checks (F-1.5).
    """
    site = db.query(Website).filter(Website.website_id == website_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Website not found.")

    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to map this website.")

    if not site.is_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Website must pass allowlist verification before reconnaissance can begin.",
        )

    # Enforce allowlist / anti-SSRF policy on target URL prior to crawling
    try:
        validate_public_url(site.url)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    # Gatekeeper: block if user has an active scan in progress
    active_scan = (
        db.query(Scan)
        .join(Website, Scan.website_id == Website.website_id)
        .filter(
            Website.user_id == current_user.user_id,
            Scan.status.in_(["QUEUED", "RUNNING"]),
        )
        .first()
    )
    if active_scan:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="An active security scan is currently running. Wait for it to finish before mapping.",
        )

    surface_map = await run_website_recon(
        db=db,
        website=site,
        max_depth=options.max_depth,
        max_pages=options.max_pages,
        use_playwright=options.use_playwright,
    )

    log_audit_event(
        db=db,
        action="RECON_COMPLETED",
        user_id=current_user.user_id,
        details={
            "website_id": site.website_id,
            "url": site.url,
            "engine": surface_map.get("crawler_engine"),
            "summary": surface_map.get("summary"),
        },
    )

    return AttackSurfaceMapResponse(
        domain=site.domain,
        url=site.url,
        **surface_map,
    )


@router.get("/{website_id}/map", response_model=AttackSurfaceMapResponse)
def fetch_website_attack_surface_map(
    website_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieves the saved Website Attack Surface Map (Pages, Forms/Inputs, Endpoints,
    Technologies, and Baseline HTTP/DNS/TLS profile) for UI rendering and Module 2 handoff.
    """
    site = db.query(Website).filter(Website.website_id == website_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Website not found.")

    if site.user_id != current_user.user_id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized to view this website's attack surface.")

    surface_map = get_attack_surface_map(db, site.website_id)
    return AttackSurfaceMapResponse(
        domain=site.domain,
        url=site.url,
        **surface_map,
    )
