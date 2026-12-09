"""
Module 2: Backend Scan Target URL Validation
Task: Phase 3.A Website Validation
Owner: Viya Pinto

Restricts automated security scanning strictly to approved local test targets:
- http://localhost:5500 (Bloom Cafe)
- http://localhost:5501 (Urban Bites)
- http://localhost:3000 (OWASP Juice Shop)

Rejects arbitrary external domains, unapproved localhost ports, private IPs,
and malformed URLs, while reusing Module 1's allowlist normalization helper
for clean future integration with Module 1's website verification system.
"""

from typing import Tuple
from urllib.parse import urlparse

from app.core.config import settings
from app.modules.core_auth.verifier import is_allowlisted_local_target, normalize_target_url


def validate_scan_target(url: str) -> Tuple[bool, str, str]:
    """
    Validates that a target URL is well-formed and matches an approved scan target.

    Args:
        url: Raw target URL provided by client or stored on Website model.

    Returns:
        Tuple of (is_valid, normalized_base_url, error_or_status_message).
    """
    if not url or not isinstance(url, str) or not url.strip():
        return False, "", "Target URL is required."

    raw = url.strip()
    if any(ch.isspace() for ch in raw):
        return False, "", "Target URL must not contain whitespace."

    parsed = urlparse(raw)
    if parsed.scheme.lower() not in ("http", "https"):
        return False, "", "Invalid URL scheme. Only HTTP or HTTPS target URLs are permitted."

    if not parsed.hostname:
        return False, "", "Invalid URL: missing hostname."

    if parsed.username or parsed.password:
        return False, "", "Invalid URL: embedded credentials are not permitted."

    if ".." in (parsed.path or ""):
        return False, "", "Invalid URL path: directory traversal segments are not permitted."

    normalized_base = normalize_target_url(raw)

    if not is_allowlisted_local_target(raw):
        allowed_list = ", ".join(settings.APPROVED_LOCAL_TARGETS)
        return (
            False,
            normalized_base,
            f"Unapproved scan target '{normalized_base}'. Only approved targets ({allowed_list}) are permitted in Sprint 1.",
        )

    # Preserve clean base target (or specific subpath on approved host if supplied without traversal)
    path = parsed.path.rstrip("/")
    full_normalized = f"{normalized_base}{path}" if path else normalized_base
    return True, full_normalized, f"Target '{full_normalized}' is valid and allowlisted."
