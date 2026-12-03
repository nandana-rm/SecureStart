import ipaddress
import socket
from urllib.parse import urlparse
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator, ConfigDict
from app.core.config import settings
from app.modules.core_auth.verifier import normalize_target_url, is_allowlisted_local_target


def validate_public_url(url: str) -> str:
    """
    Validates that the provided URL uses http/https, enforces the developer-controlled
    local allowlist when ALLOW_LOCAL_TARGETS is True, and strictly rejects arbitrary
    localhost ports, private (RFC 1918), loopback, link-local, and internal targets.
    """
    parsed = urlparse(url.strip())
    if not parsed.scheme or parsed.scheme.lower() not in ("http", "https"):
        raise ValueError("URL must include http:// or https:// scheme")

    hostname = parsed.hostname
    if not hostname:
        raise ValueError("Invalid URL: Missing hostname")

    normalized = normalize_target_url(url)

    # Allow ONLY exact approved local targets when local targets are enabled (PRD F-1.3)
    if settings.ALLOW_LOCAL_TARGETS and is_allowlisted_local_target(normalized):
        return normalized

    hostname_lower = hostname.lower()
    if hostname_lower in ("localhost", "127.0.0.1", "0.0.0.0", "::1") or hostname_lower.endswith(".localhost"):
        raise ValueError(
            "Arbitrary localhost addresses and unapproved ports are strictly prohibited. "
            "Only approved targets (http://localhost:5500, http://localhost:5501, http://localhost:3000) are permitted."
        )

    private_tlds = (".local", ".internal", ".lan", ".home", ".test", ".invalid", ".onion")
    if hostname_lower.endswith(private_tlds):
        raise ValueError("Internal or local network domains are strictly prohibited.")

    # Direct IP address check (covers IPv4/IPv6 private, loopback, link-local, reserved)
    try:
        ip = ipaddress.ip_address(hostname_lower)
        if ip.is_private or ip.is_loopback or ip.is_reserved or ip.is_link_local or ip.is_unspecified:
            raise ValueError(f"Target IP ({hostname_lower}) belongs to a private or reserved range, which is prohibited.")
    except ValueError as exc:
        if "prohibited" in str(exc):
            raise

    # Try resolving hostname to check for private or reserved IPs
    try:
        ip_str = socket.gethostbyname(hostname)
        ip = ipaddress.ip_address(ip_str)
        if ip.is_private or ip.is_loopback or ip.is_reserved or ip.is_link_local or ip.is_unspecified:
            raise ValueError(f"Target resolves to a private or reserved network IP ({ip_str}), which is prohibited.")
    except socket.gaierror:
        pass

    return normalized


class WebsiteCreate(BaseModel):
    url: str = Field(..., max_length=500, description="Target website URL (e.g. http://localhost:5500)")

    @field_validator("url")
    def validate_url(cls, v: str) -> str:
        return validate_public_url(v)


class WebsiteUpdate(BaseModel):
    url: str = Field(..., max_length=500, description="Updated target website URL")

    @field_validator("url")
    def validate_url(cls, v: str) -> str:
        return validate_public_url(v)


class WebsiteResponse(BaseModel):
    website_id: str
    user_id: str
    url: str
    domain: str
    verification_token: str
    verification_method: Optional[str] = None
    is_verified: bool
    created_at: datetime
    latest_score: Optional[int] = None
    last_scanned_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class WebsiteVerifyRequest(BaseModel):
    method: str = Field(
        default="allowlist",
        pattern="^(allowlist|dns_txt|html_file)$",
        description="Verification method: allowlist (prototype), dns_txt or html_file (reserved)"
    )


class WebsiteVerifyResponse(BaseModel):
    website_id: str
    is_verified: bool
    verification_method: Optional[str] = None
    message: str
