import ipaddress
import socket
from urllib.parse import urlparse
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator, ConfigDict
from app.core.config import settings


def validate_public_url(url: str) -> str:
    """
    Validates that the provided URL uses http/https and does not resolve
    to localhost, private (RFC 1918), loopback, or reserved IP ranges.
    Bypassed during local development when settings.ALLOW_LOCAL_TARGETS is True.
    """
    parsed = urlparse(url)
    if not parsed.scheme or parsed.scheme not in ("http", "https"):
        raise ValueError("URL must include http:// or https:// scheme")

    hostname = parsed.hostname
    if not hostname:
        raise ValueError("Invalid URL: Missing hostname")

    # Allow local targets (e.g. OWASP Juice Shop on http://localhost:3000) during dev
    if settings.ALLOW_LOCAL_TARGETS:
        return url

    # Lowercase hostname check for localhost
    hostname_lower = hostname.lower()
    if hostname_lower in ("localhost", "127.0.0.1", "0.0.0.0", "::1"):
        raise ValueError("Scanning localhost or loopback addresses is strictly prohibited.")

    # Try resolving hostname to check for private or reserved IPs
    try:
        ip_str = socket.gethostbyname(hostname)
        ip = ipaddress.ip_address(ip_str)
        if ip.is_private or ip.is_loopback or ip.is_reserved or ip.is_link_local:
            raise ValueError(f"Target resolves to a private or reserved network IP ({ip_str}), which is prohibited.")
    except socket.gaierror:
        # If hostname cannot be resolved at registration, we still enforce proper syntax
        pass

    return url


class WebsiteCreate(BaseModel):
    url: str = Field(..., max_length=500, description="Target website URL (e.g. https://example.com)")

    @field_validator("url")
    def validate_url(cls, v: str) -> str:
        return validate_public_url(v.strip())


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
    method: str = Field(..., pattern="^(dns_txt|html_file)$", description="Verification method: dns_txt or html_file")


class WebsiteVerifyResponse(BaseModel):
    website_id: str
    is_verified: bool
    verification_method: Optional[str] = None
    message: str
