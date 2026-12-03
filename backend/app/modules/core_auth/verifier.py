import secrets
from urllib.parse import urlparse
import dns.resolver
import requests
from typing import Tuple
from app.core.config import settings


def generate_verification_token() -> str:
    """
    Generates a secure 32-character hexadecimal token.
    """
    return secrets.token_hex(16)


def normalize_target_url(url: str) -> str:
    """
    Normalizes an HTTP/HTTPS URL to scheme://host[:port] with lowercase scheme and host.
    Omits default ports 80 (http) and 443 (https) and strips trailing slashes/paths.
    """
    parsed = urlparse(url.strip())
    scheme = (parsed.scheme or "").lower()
    hostname = (parsed.hostname or "").lower()
    port = parsed.port

    if port and not ((scheme == "http" and port == 80) or (scheme == "https" and port == 443)):
        return f"{scheme}://{hostname}:{port}"
    return f"{scheme}://{hostname}"


def is_allowlisted_local_target(url: str) -> bool:
    """
    Checks whether the normalized URL matches an exact approved local test target
    from the developer-controlled allowlist (PRD F-1.3).
    """
    normalized = normalize_target_url(url)
    approved = {normalize_target_url(item) for item in settings.APPROVED_LOCAL_TARGETS}
    return normalized in approved


def verify_dns_txt_record(domain: str, expected_token: str) -> bool:
    """
    Queries DNS TXT records for the domain looking for:
    securestart-verify=<expected_token>
    (Reserved for future production deployment.)
    """
    target_value = f"securestart-verify={expected_token}"
    try:
        answers = dns.resolver.resolve(domain, "TXT", lifetime=5.0)
        for rdata in answers:
            for txt_string in rdata.strings:
                decoded = txt_string.decode("utf-8", errors="ignore").strip()
                if decoded == target_value or target_value in decoded:
                    return True
    except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer, dns.resolver.Timeout, dns.resolver.NoNameservers):
        return False
    except Exception:
        return False
    return False


def verify_html_file(url: str, domain: str, expected_token: str) -> bool:
    """
    Attempts to fetch https://<domain>/.well-known/securestart-verify.txt
    and checks if the expected token is contained within it.
    (Reserved for future production deployment.)
    """
    target_url = f"https://{domain}/.well-known/securestart-verify.txt"
    try:
        response = requests.get(target_url, timeout=6.0, verify=False)
        if response.status_code == 200:
            content = response.text.strip()
            if expected_token in content:
                return True
    except Exception:
        try:
            http_url = f"http://{domain}/.well-known/securestart-verify.txt"
            res = requests.get(http_url, timeout=6.0)
            if res.status_code == 200 and expected_token in res.text:
                return True
        except Exception:
            return False
    return False


def verify_website_ownership(url: str, domain: str, expected_token: str, method: str = "allowlist") -> Tuple[bool, str]:
    """
    Orchestrates website verification.
    In the current localhost prototype (PRD F-1.3), verifies against the developer-controlled
    allowlist of approved local targets (ports 5500, 5501, 3000).
    DNS TXT and HTML-file checks remain reserved for future production deployment.
    """
    if method == "allowlist":
        if not settings.ALLOW_LOCAL_TARGETS:
            return False, "Local allowlist verification is disabled in this environment."
        if is_allowlisted_local_target(url):
            normalized = normalize_target_url(url)
            return True, f"Website verified against developer-controlled allowlist ({normalized}). Reconnaissance and security scans are now unlocked."
        return (
            False,
            "Target URL rejected: only exact approved local targets (http://localhost:5500, http://localhost:5501, http://localhost:3000) are permitted in this prototype."
        )
    elif method == "dns_txt":
        verified = verify_dns_txt_record(domain, expected_token)
        if verified:
            return True, "Ownership verified via DNS TXT record! You can now run security scans."
        return False, "Token not detected in DNS TXT records yet. DNS updates can take a few minutes to propagate—please wait and try again."
    elif method == "html_file":
        verified = verify_html_file(url, domain, expected_token)
        if verified:
            return True, "Ownership verified via /.well-known/ verification file! You can now run security scans."
        return False, "Verification file not found or token mismatch at /.well-known/securestart-verify.txt. Please check the file path and try again."
    else:
        return False, "Invalid verification method selected."
