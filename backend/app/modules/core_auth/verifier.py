import secrets
import dns.resolver
import requests
from typing import Tuple


def generate_verification_token() -> str:
    """
    Generates a secure 32-character hexadecimal token.
    """
    return secrets.token_hex(16)


def verify_dns_txt_record(domain: str, expected_token: str) -> bool:
    """
    Queries DNS TXT records for the domain looking for:
    securestart-verify=<expected_token>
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
    """
    target_url = f"https://{domain}/.well-known/securestart-verify.txt"
    try:
        response = requests.get(target_url, timeout=6.0, verify=False)
        if response.status_code == 200:
            content = response.text.strip()
            if expected_token in content:
                return True
    except Exception:
        # Also try http fallback if https is not configured yet
        try:
            http_url = f"http://{domain}/.well-known/securestart-verify.txt"
            res = requests.get(http_url, timeout=6.0)
            if res.status_code == 200 and expected_token in res.text:
                return True
        except Exception:
            return False
    return False


def verify_website_ownership(url: str, domain: str, expected_token: str, method: str) -> Tuple[bool, str]:
    """
    Orchestrates ownership verification.
    """
    if method == "dns_txt":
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
