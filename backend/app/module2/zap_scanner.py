"""
Module 2: OWASP ZAP Passive Scan & Spider Engine
Task: Phase 3.B OWASP ZAP API Integration
Owner: Viya Pinto

Implements the non-destructive OWASP ZAP REST API workflow:
1. ZAP health check
2. Authenticated ZAP API connection (via ZAP_API_KEY)
3. Docker host URL translation (localhost <-> host.docker.internal)
4. Spider scan initiation (bounded: max depth 2, max duration 2 mins)
5. Spider scan status retrieval
6. Discovered URL retrieval
7. Passive scan completion wait (pscan recordsToScan)
8. Passive vulnerability alert retrieval

Strictly passive scanning only: active attack endpoints are never called.
"""

import re
import time
from typing import Any, Callable, Dict, List, Optional
from urllib.parse import urljoin, urlparse, urlunparse

import requests

from app.core.config import settings
from app.module2.validator import validate_scan_target


DEFAULT_SPIDER_MAX_DEPTH = 2
DEFAULT_SPIDER_MAX_DURATION_MINUTES = 2
DEFAULT_POLL_TIMEOUT_SECONDS = 120.0
DEFAULT_POLL_INTERVAL_SECONDS = 1.0


def _build_zap_session(zap_url: str) -> requests.Session:
    """
    Creates an HTTP session for talking to OWASP ZAP.
    Disables proxy inheritance for localhost/127.0.0.1 so local ZAP daemon traffic
    is not intercepted by system HTTP_PROXY variables.
    """
    session = requests.Session()
    parsed = urlparse(zap_url)
    if (parsed.hostname or "").lower() in ("localhost", "127.0.0.1", "::1"):
        session.trust_env = False
    return session


def _to_zap_target_url(target_url: str, host_rewrite: Optional[str] = None) -> str:
    """
    Translates localhost/127.0.0.1 target URLs to the configured Docker host alias
    (e.g. 'host.docker.internal') so ZAP running inside a Docker container can
    reach services hosted on the developer machine.
    """
    rewrite = settings.ZAP_TARGET_HOST_REWRITE if host_rewrite is None else host_rewrite
    if not rewrite:
        return target_url

    parsed = urlparse(target_url)
    hostname = (parsed.hostname or "").lower()
    if hostname in ("localhost", "127.0.0.1"):
        netloc = f"{rewrite}:{parsed.port}" if parsed.port else rewrite
        return urlunparse((parsed.scheme, netloc, parsed.path, parsed.params, parsed.query, parsed.fragment))
    return target_url


def _from_zap_target_url(zap_target_url: str, original_target_url: str, host_rewrite: Optional[str] = None) -> str:
    """Translates Docker host alias URLs returned by ZAP back to the user's target host."""
    rewrite = settings.ZAP_TARGET_HOST_REWRITE if host_rewrite is None else host_rewrite
    if not rewrite or not zap_target_url:
        return zap_target_url

    zap_parsed = urlparse(zap_target_url)
    orig_parsed = urlparse(original_target_url)
    if (zap_parsed.hostname or "").lower() == rewrite.lower() and orig_parsed.hostname:
        netloc = f"{orig_parsed.hostname}:{zap_parsed.port}" if zap_parsed.port else orig_parsed.hostname
        return urlunparse((zap_parsed.scheme, netloc, zap_parsed.path, zap_parsed.params, zap_parsed.query, zap_parsed.fragment))
    return zap_target_url


def _sanitize_error_message(message: Any, api_key: str = "") -> str:
    """Redacts any ZAP API key or apikey query parameter from error messages."""
    text = str(message)
    if api_key:
        text = text.replace(api_key, "[REDACTED]")
    text = re.sub(r"(?i)(apikey=)[^&\s'\"]+", r"\1[REDACTED]", text)
    return text


def _extract_redirect_location(response_header: str) -> Optional[str]:
    """Extracts the Location header value when an HTTP 3xx redirect is returned."""
    if not response_header:
        return None
    first_line = response_header.splitlines()[0] if response_header.splitlines() else ""
    if not re.match(r"^HTTP/\S+\s+30[12378]\b", first_line):
        return None
    for line in response_header.splitlines()[1:]:
        if line.lower().startswith("location:"):
            return line.split(":", 1)[1].strip()
    return None


def _zap_request(
    zap_url: str,
    endpoint: str,
    params: Optional[Dict[str, Any]] = None,
    api_key: str = "",
    timeout: float = 8.0,
) -> Dict[str, Any]:
    """Executes an authenticated HTTP GET request against the OWASP ZAP JSON API."""
    base = zap_url.rstrip("/")
    url = f"{base}/{endpoint.lstrip('/')}"
    query: Dict[str, Any] = dict(params or {})
    headers: Dict[str, str] = {}
    if api_key:
        # Send key strictly in request header so URLs in logs/exceptions never carry secrets
        headers["X-ZAP-API-Key"] = api_key

    with _build_zap_session(base) as session:
        response = session.get(url, params=query, headers=headers, timeout=timeout)
        response.raise_for_status()
        return response.json()


def check_zap_health(
    zap_url: Optional[str] = None,
    api_key: Optional[str] = None,
    timeout: float = 4.0,
) -> Dict[str, Any]:
    """
    Verifies OWASP ZAP daemon availability and API authentication.

    Returns:
        Dictionary with 'available' (bool), 'version' (str|None), 'zap_url', and 'error'.
    """
    base_url = zap_url or settings.ZAP_PROXY_URL
    key = settings.ZAP_API_KEY if api_key is None else api_key
    try:
        data = _zap_request(base_url, "JSON/core/view/version/", api_key=key, timeout=timeout)
        version = data.get("version")
        if version:
            return {
                "available": True,
                "version": str(version),
                "zap_url": base_url,
                "error": None,
            }
        return {
            "available": False,
            "version": None,
            "zap_url": base_url,
            "error": f"Unexpected ZAP version response from {base_url}.",
        }
    except requests.RequestException as exc:
        safe_err = _sanitize_error_message(exc, key)
        return {
            "available": False,
            "version": None,
            "zap_url": base_url,
            "error": f"OWASP ZAP daemon unreachable or API key rejected at {base_url}: {safe_err}",
        }
    except ValueError as exc:
        safe_err = _sanitize_error_message(exc, key)
        return {
            "available": False,
            "version": None,
            "zap_url": base_url,
            "error": f"Invalid JSON response from ZAP at {base_url}: {safe_err}",
        }


def is_zap_available(
    zap_url: Optional[str] = None,
    api_key: Optional[str] = None,
    timeout: float = 4.0,
) -> bool:
    """Boolean convenience wrapper around check_zap_health()."""
    return bool(check_zap_health(zap_url=zap_url, api_key=api_key, timeout=timeout)["available"])


def start_spider_scan(
    zap_url: str,
    zap_target_url: str,
    api_key: str,
    max_depth: int = DEFAULT_SPIDER_MAX_DEPTH,
    max_duration_minutes: int = DEFAULT_SPIDER_MAX_DURATION_MINUTES,
) -> str:
    """Configures bounded spider limits and initiates a ZAP spider scan, returning spider scan ID."""
    _zap_request(
        zap_url,
        "JSON/spider/action/setOptionMaxDepth/",
        params={"Integer": max_depth},
        api_key=api_key,
    )
    _zap_request(
        zap_url,
        "JSON/spider/action/setOptionMaxDuration/",
        params={"Integer": max_duration_minutes},
        api_key=api_key,
    )
    res = _zap_request(
        zap_url,
        "JSON/spider/action/scan/",
        params={"url": zap_target_url, "recurse": "true"},
        api_key=api_key,
    )
    scan_token = res.get("scan")
    if scan_token is None:
        raise ValueError(f"ZAP did not return a spider scan ID: {res}")
    return str(scan_token)


def get_spider_status(zap_url: str, spider_scan_id: str, api_key: str) -> int:
    """Retrieves current spider progress percentage (0-100)."""
    res = _zap_request(
        zap_url,
        "JSON/spider/view/status/",
        params={"scanId": spider_scan_id},
        api_key=api_key,
    )
    return int(res.get("status", 0))


def get_spider_results(
    zap_url: str,
    spider_scan_id: str,
    original_target_url: str,
    api_key: str,
    host_rewrite: Optional[str] = None,
) -> List[str]:
    """Retrieves deduplicated URLs discovered by the ZAP spider, mapped back to original host."""
    res = _zap_request(
        zap_url,
        "JSON/spider/view/results/",
        params={"scanId": spider_scan_id},
        api_key=api_key,
    )
    raw_results = res.get("results", [])
    if not isinstance(raw_results, list):
        return []

    discovered: List[str] = []
    seen = set()
    for url_item in raw_results:
        if not isinstance(url_item, str) or not url_item.strip():
            continue
        mapped = _from_zap_target_url(url_item.strip(), original_target_url, host_rewrite=host_rewrite)
        if mapped not in seen:
            seen.add(mapped)
            discovered.append(mapped)
    return discovered


def get_passive_scan_records_remaining(zap_url: str, api_key: str) -> int:
    """Retrieves number of HTTP messages waiting in ZAP's passive scanner queue."""
    res = _zap_request(
        zap_url,
        "JSON/pscan/view/recordsToScan/",
        api_key=api_key,
    )
    return int(res.get("recordsToScan", 0))


def get_zap_alerts(
    zap_url: str,
    zap_target_url: str,
    original_target_url: str,
    api_key: str,
    host_rewrite: Optional[str] = None,
    page_size: int = 500,
    max_alerts: int = 5000,
) -> List[Dict[str, Any]]:
    """Retrieves all passive alerts scoped to the target URL (paginated) and maps hosts cleanly."""
    alerts: List[Dict[str, Any]] = []
    start = 0

    while start < max_alerts:
        res = _zap_request(
            zap_url,
            "JSON/core/view/alerts/",
            params={"baseurl": zap_target_url, "start": start, "count": page_size},
            api_key=api_key,
        )
        raw_alerts = res.get("alerts", [])
        if not isinstance(raw_alerts, list) or not raw_alerts:
            break

        for raw in raw_alerts:
            if not isinstance(raw, dict):
                continue
            item = dict(raw)
            item["source"] = "ZAP"
            if item.get("url"):
                item["url"] = _from_zap_target_url(str(item["url"]), original_target_url, host_rewrite=host_rewrite)
            alerts.append(item)

        if len(raw_alerts) < page_size:
            break
        start += len(raw_alerts)

    return alerts


def run_zap_passive_scan(
    target_url: str,
    zap_url: Optional[str] = None,
    api_key: Optional[str] = None,
    host_rewrite: Optional[str] = None,
    max_depth: int = DEFAULT_SPIDER_MAX_DEPTH,
    max_duration_minutes: int = DEFAULT_SPIDER_MAX_DURATION_MINUTES,
    poll_timeout_seconds: float = DEFAULT_POLL_TIMEOUT_SECONDS,
    poll_interval_seconds: float = DEFAULT_POLL_INTERVAL_SECONDS,
    on_progress: Optional[Callable[[str], None]] = None,
) -> Dict[str, Any]:
    """
    Executes the full bounded OWASP ZAP spider + passive scan workflow:
    1. Checks ZAP health and API key authentication.
    2. Verifies target website reachability from inside ZAP via accessUrl.
    3. Initiates bounded spider (maxDepth=2, maxDuration=2m) and polls completion.
    4. Retrieves all discovered URLs from spider results.
    5. Waits for passive scanner queue to drain (no active scanning).
    6. Retrieves passive security alerts scoped to target_url.

    Returns:
        Dictionary containing:
        - zap_available: bool
        - target_reachable: bool
        - zap_version: Optional[str]
        - spider_scan_id: Optional[str]
        - discovered_urls: List[str]
        - discovered_url_count: int
        - alerts: List[Dict[str, Any]]
        - error: Optional[str]
    """
    base_zap = zap_url or settings.ZAP_PROXY_URL
    key = settings.ZAP_API_KEY if api_key is None else api_key
    zap_target_url = _to_zap_target_url(target_url, host_rewrite=host_rewrite)

    health = check_zap_health(zap_url=base_zap, api_key=key)
    if not health["available"]:
        return {
            "zap_available": False,
            "target_reachable": False,
            "zap_version": None,
            "spider_scan_id": None,
            "discovered_urls": [],
            "discovered_url_count": 0,
            "alerts": [],
            "error": health["error"],
        }

    try:
        # Step 1: Verify ZAP can reach the target website without following off-site redirects
        access_res = _zap_request(
            base_zap,
            "JSON/core/action/accessUrl/",
            params={"url": zap_target_url, "followRedirects": "false"},
            api_key=key,
            timeout=12.0,
        )
        access_msgs = access_res.get("accessUrl", [])
        if not access_msgs or not any(str(m.get("responseHeader", "")).startswith("HTTP/") for m in access_msgs if isinstance(m, dict)):
            return {
                "zap_available": True,
                "target_reachable": False,
                "zap_version": health["version"],
                "spider_scan_id": None,
                "discovered_urls": [],
                "discovered_url_count": 0,
                "alerts": [],
                "error": f"Target website {target_url} is unavailable or did not return an HTTP response to OWASP ZAP.",
            }

        # Validate any HTTP redirect Location does not point to an external/unapproved target
        for msg in access_msgs:
            if not isinstance(msg, dict):
                continue
            redirect_loc = _extract_redirect_location(str(msg.get("responseHeader", "")))
            if redirect_loc:
                resolved_zap = urljoin(zap_target_url, redirect_loc)
                resolved_orig = _from_zap_target_url(resolved_zap, target_url, host_rewrite=host_rewrite)
                ok_redir, _, _ = validate_scan_target(resolved_orig)
                if not ok_redir:
                    return {
                        "zap_available": True,
                        "target_reachable": False,
                        "zap_version": health["version"],
                        "spider_scan_id": None,
                        "discovered_urls": [],
                        "discovered_url_count": 0,
                        "alerts": [],
                        "error": f"Redirect blocked: target redirected to unapproved destination '{resolved_orig}'.",
                    }

        # Step 2: Initiate bounded spider scan
        if on_progress:
            on_progress("Spidering target URLs (max depth 2)...")
        spider_id = start_spider_scan(
            base_zap,
            zap_target_url,
            api_key=key,
            max_depth=max_depth,
            max_duration_minutes=max_duration_minutes,
        )

        # Step 3: Poll spider status until 100% or timeout
        deadline = time.monotonic() + poll_timeout_seconds
        while time.monotonic() < deadline:
            if get_spider_status(base_zap, spider_id, api_key=key) >= 100:
                break
            time.sleep(poll_interval_seconds)

        # Step 4: Retrieve discovered URLs
        discovered_urls = get_spider_results(
            base_zap,
            spider_id,
            original_target_url=target_url,
            api_key=key,
            host_rewrite=host_rewrite,
        )
        # Ensure base target URL is included cleanly
        if target_url not in discovered_urls and f"{target_url.rstrip('/')}/" not in discovered_urls:
            discovered_urls.insert(0, target_url)

        # Step 5: Wait for passive scanner queue to finish analyzing spidered responses
        if on_progress:
            on_progress("Running non-destructive passive security analysis...")
        while time.monotonic() < deadline:
            if get_passive_scan_records_remaining(base_zap, api_key=key) <= 0:
                break
            time.sleep(poll_interval_seconds)

        # Step 6: Retrieve normalized-ready ZAP passive alerts
        alerts = get_zap_alerts(
            base_zap,
            zap_target_url=zap_target_url,
            original_target_url=target_url,
            api_key=key,
            host_rewrite=host_rewrite,
        )

        return {
            "zap_available": True,
            "target_reachable": True,
            "zap_version": health["version"],
            "spider_scan_id": spider_id,
            "discovered_urls": discovered_urls,
            "discovered_url_count": len(discovered_urls),
            "alerts": alerts,
            "error": None,
        }

    except (requests.RequestException, ValueError) as exc:
        safe_err = _sanitize_error_message(exc, key)
        return {
            "zap_available": True,
            "target_reachable": False,
            "zap_version": health["version"],
            "spider_scan_id": None,
            "discovered_urls": [],
            "discovered_url_count": 0,
            "alerts": [],
            "error": f"OWASP ZAP scan execution failed for {target_url}: {safe_err}",
        }
