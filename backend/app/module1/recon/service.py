from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from urllib.parse import urlparse
from sqlalchemy.orm import Session

from app.models.attack_surface import AttackSurfaceAsset
from app.models.website import Website
from app.module1.recon.crawler import crawl_website
from app.module1.recon.profiler import profile_dns_records, profile_tls_metadata


async def run_website_recon(
    db: Session,
    website: Website,
    max_depth: int = 2,
    max_pages: int = 25,
    use_playwright: bool = True,
    scan_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Orchestrates Module 1 Website Reconnaissance & Attack Surface Mapping (PRD F-1.4):
    1. Crawls verified target within strict domain/port scope.
    2. Extracts pages, routes/endpoints, forms/inputs, and technologies.
    3. Profiles baseline HTTP headers, DNS records, and TLS/SSL metadata.
    4. Persists the structured inventory into attack_surface_assets.
    """
    crawl_result = await crawl_website(
        start_url=website.url,
        max_depth=max_depth,
        max_pages=max_pages,
        use_playwright=use_playwright,
    )

    hostname = urlparse(website.url).hostname or website.domain
    dns_records = profile_dns_records(hostname)
    tls_metadata = profile_tls_metadata(website.url)

    # Clear prior standalone recon snapshot before writing fresh inventory
    if scan_id is None:
        db.query(AttackSurfaceAsset).filter(
            AttackSurfaceAsset.website_id == website.website_id,
            AttackSurfaceAsset.scan_id.is_(None),
        ).delete(synchronize_session=False)

    now = datetime.now(timezone.utc)
    records_to_save: List[AttackSurfaceAsset] = []

    for page in crawl_result["pages"]:
        records_to_save.append(
            AttackSurfaceAsset(
                website_id=website.website_id,
                scan_id=scan_id,
                asset_type="page",
                path_or_name=page["url"],
                method="GET",
                metadata_json=page,
                discovered_at=now,
            )
        )

    for endpoint in crawl_result["endpoints"]:
        records_to_save.append(
            AttackSurfaceAsset(
                website_id=website.website_id,
                scan_id=scan_id,
                asset_type="endpoint",
                path_or_name=endpoint["path"],
                method=endpoint.get("method", "GET"),
                metadata_json=endpoint,
                discovered_at=now,
            )
        )

    for form in crawl_result["forms"]:
        records_to_save.append(
            AttackSurfaceAsset(
                website_id=website.website_id,
                scan_id=scan_id,
                asset_type="form",
                path_or_name=form["action"],
                method=form.get("method", "POST"),
                metadata_json=form,
                discovered_at=now,
            )
        )

    for tech in crawl_result["technologies"]:
        records_to_save.append(
            AttackSurfaceAsset(
                website_id=website.website_id,
                scan_id=scan_id,
                asset_type="technology",
                path_or_name=tech["name"],
                method=None,
                metadata_json=tech,
                discovered_at=now,
            )
        )

    if crawl_result["baseline_headers"]:
        records_to_save.append(
            AttackSurfaceAsset(
                website_id=website.website_id,
                scan_id=scan_id,
                asset_type="header",
                path_or_name="baseline_http_headers",
                method="GET",
                metadata_json={"headers": crawl_result["baseline_headers"], "engine": crawl_result["engine"]},
                discovered_at=now,
            )
        )

    for dns_rec in dns_records:
        records_to_save.append(
            AttackSurfaceAsset(
                website_id=website.website_id,
                scan_id=scan_id,
                asset_type="dns",
                path_or_name=f"{dns_rec['record_type']}:{dns_rec['name']}",
                method=None,
                metadata_json=dns_rec,
                discovered_at=now,
            )
        )

    records_to_save.append(
        AttackSurfaceAsset(
            website_id=website.website_id,
            scan_id=scan_id,
            asset_type="tls",
            path_or_name=website.url,
            method=None,
            metadata_json=tls_metadata,
            discovered_at=now,
        )
    )

    db.add_all(records_to_save)
    db.commit()

    return get_attack_surface_map(db, website.website_id)


def get_attack_surface_map(db: Session, website_id: str) -> Dict[str, Any]:
    """
    Reconstructs the structured Website Attack Surface Map from PostgreSQL.
    Used by both the Module 1 UI panel and Module 2 scanner handoff.
    """
    assets = (
        db.query(AttackSurfaceAsset)
        .filter(AttackSurfaceAsset.website_id == website_id)
        .order_by(AttackSurfaceAsset.discovered_at.desc())
        .all()
    )

    pages: List[Dict[str, Any]] = []
    endpoints: List[Dict[str, Any]] = []
    forms: List[Dict[str, Any]] = []
    technologies: List[Dict[str, Any]] = []
    baseline_headers: Dict[str, str] = {}
    dns_records: List[Dict[str, Any]] = []
    tls_metadata: Dict[str, Any] = {}
    crawler_engine: Optional[str] = None
    last_mapped_at: Optional[datetime] = None

    for asset in assets:
        if last_mapped_at is None or (asset.discovered_at and asset.discovered_at > last_mapped_at):
            last_mapped_at = asset.discovered_at

        meta = asset.metadata_json or {}
        if asset.asset_type == "page":
            pages.append(meta)
        elif asset.asset_type == "endpoint":
            endpoints.append(meta)
        elif asset.asset_type == "form":
            forms.append(meta)
        elif asset.asset_type == "technology":
            technologies.append(meta)
        elif asset.asset_type == "header" and not baseline_headers:
            baseline_headers = meta.get("headers", {})
            crawler_engine = meta.get("engine")
        elif asset.asset_type == "dns":
            dns_records.append(meta)
        elif asset.asset_type == "tls" and not tls_metadata:
            tls_metadata = meta

    total_inputs = sum(len(f.get("inputs", [])) for f in forms)

    return {
        "website_id": website_id,
        "last_mapped_at": last_mapped_at.isoformat() if last_mapped_at else None,
        "crawler_engine": crawler_engine,
        "summary": {
            "pages_count": len(pages),
            "endpoints_count": len(endpoints),
            "forms_count": len(forms),
            "inputs_count": total_inputs,
            "technologies_count": len(technologies),
            "dns_records_count": len(dns_records),
        },
        "pages": pages,
        "endpoints": endpoints,
        "forms": forms,
        "technologies": technologies,
        "baseline_headers": baseline_headers,
        "dns_records": dns_records,
        "tls_metadata": tls_metadata,
    }


def get_attack_surface_handoff(db: Session, website_id: str) -> Dict[str, Any]:
    """
    Canonical Module 1 -> Module 2 handoff contract providing verified target URLs,
    discovered pages, endpoints, forms, and detected technologies.
    """
    return get_attack_surface_map(db, website_id)
