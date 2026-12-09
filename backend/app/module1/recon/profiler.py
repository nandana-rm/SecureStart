import socket
import ssl
from typing import Dict, Any, List
from urllib.parse import urlparse
import dns.resolver
import httpx


async def profile_http_headers(url: str) -> Dict[str, str]:
    """
    Collects baseline HTTP response headers from the target root URL
    without performing vulnerability or compliance grading.
    """
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=6.0, verify=False) as client:
            response = await client.get(url)
            return {str(k): str(v) for k, v in response.headers.items()}
    except Exception as exc:
        return {"_error": f"Unable to retrieve baseline headers: {str(exc)}"}


def profile_dns_records(hostname: str) -> List[Dict[str, Any]]:
    """
    Collects baseline DNS records (A, AAAA, MX, TXT, NS) via DNSPython.
    Handles localhost targets cleanly without failing reconnaissance.
    """
    clean_host = (hostname or "").strip().lower()
    if not clean_host:
        return []

    if clean_host in ("localhost", "127.0.0.1", "::1"):
        return [
            {
                "record_type": "A",
                "name": clean_host,
                "values": ["127.0.0.1 (Local Loopback)"],
            }
        ]

    records: List[Dict[str, Any]] = []
    for rtype in ("A", "AAAA", "MX", "TXT", "NS"):
        try:
            answers = dns.resolver.resolve(clean_host, rtype, lifetime=3.0)
            values = [rdata.to_text().strip('"') for rdata in answers]
            if values:
                records.append({
                    "record_type": rtype,
                    "name": clean_host,
                    "values": values[:10],
                })
        except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer, dns.resolver.Timeout, dns.resolver.NoNameservers):
            continue
        except Exception:
            continue

    return records


def profile_tls_metadata(url: str) -> Dict[str, Any]:
    """
    Collects baseline TLS/SSL certificate and protocol metadata using Python ssl/socket.
    For HTTP local targets, records tls_enabled=False factually.
    """
    parsed = urlparse(url)
    scheme = (parsed.scheme or "http").lower()
    hostname = parsed.hostname
    port = parsed.port or (443 if scheme == "https" else 80)

    if scheme != "https" or not hostname:
        return {
            "tls_enabled": False,
            "scheme": scheme,
            "port": port,
            "note": "Target uses plain HTTP; TLS handshake metadata is not applicable.",
        }

    context = ssl.create_default_context()
    try:
        with socket.create_connection((hostname, port), timeout=5.0) as sock:
            with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert() or {}
                cipher = ssock.cipher()
                subject = dict(x[0] for x in cert.get("subject", ())) if cert.get("subject") else {}
                issuer = dict(x[0] for x in cert.get("issuer", ())) if cert.get("issuer") else {}
                return {
                    "tls_enabled": True,
                    "scheme": "https",
                    "port": port,
                    "tls_version": ssock.version(),
                    "cipher": cipher[0] if cipher else None,
                    "subject_cn": subject.get("commonName"),
                    "issuer_cn": issuer.get("commonName") or issuer.get("organizationName"),
                    "not_before": cert.get("notBefore"),
                    "not_after": cert.get("notAfter"),
                }
    except Exception as exc:
        return {
            "tls_enabled": True,
            "scheme": "https",
            "port": port,
            "error": str(exc),
        }
