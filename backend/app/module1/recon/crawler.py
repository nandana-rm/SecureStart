import asyncio
import sys
from collections import deque
from typing import Dict, Any, List, Set, Tuple
from urllib.parse import urlparse
import httpx

from app.module1.recon.extractors import (
    canonical_origin,
    extract_page_artifacts,
    normalize_internal_url,
    fingerprint_technologies,
)
from app.module1.recon.profiler import profile_http_headers


async def _crawl_with_playwright(
    start_url: str,
    origin_scheme: str,
    origin_netloc: str,
    max_depth: int,
    max_pages: int,
) -> Dict[str, Any]:
    """
    Dynamic SPA-aware crawler using headless Chromium via Playwright.
    Captures rendered DOM routes, forms, inputs, and intercepted XHR/fetch API endpoints.
    """
    from playwright.async_api import async_playwright

    visited: Set[str] = set()
    queue: deque[Tuple[str, int]] = deque([(start_url, 0)])

    pages: List[Dict[str, Any]] = []
    endpoints_by_key: Dict[Tuple[str, str], Dict[str, Any]] = {}
    forms_by_key: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
    tech_by_name: Dict[str, Dict[str, Any]] = {}
    baseline_headers: Dict[str, str] = {}

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(ignore_https_errors=True)
        page = await context.new_page()

        # Intercept dynamic XHR/fetch API responses (useful for React/Angular SPAs)
        def on_response(resp):
            try:
                req_url = resp.url
                r_scheme, r_netloc = canonical_origin(req_url)
                if r_scheme == origin_scheme and r_netloc == origin_netloc:
                    parsed_r = urlparse(req_url)
                    req_type = resp.request.resource_type
                    if req_type in ("xhr", "fetch"):
                        path = parsed_r.path or "/"
                        if parsed_r.query:
                            path = f"{path}?{parsed_r.query}"
                        key = (resp.request.method.upper(), path)
                        if key not in endpoints_by_key:
                            endpoints_by_key[key] = {
                                "path": path,
                                "endpoint_type": "xhr_api",
                                "method": resp.request.method.upper(),
                                "source_page": page.url,
                            }
            except Exception:
                pass

        page.on("response", on_response)

        try:
            while queue and len(pages) < max_pages:
                current_url, depth = queue.popleft()
                if current_url in visited:
                    continue
                visited.add(current_url)

                status_code = None
                html = ""
                resp_headers: Dict[str, str] = {}

                try:
                    response = await page.goto(current_url, wait_until="domcontentloaded", timeout=10000)
                    await page.wait_for_timeout(350)
                    if response:
                        status_code = response.status
                        resp_headers = {str(k): str(v) for k, v in (await response.all_headers()).items()}
                        if not baseline_headers:
                            baseline_headers = resp_headers
                    html = await page.content()
                except Exception:
                    continue

                artifacts = extract_page_artifacts(
                    page_url=current_url,
                    html=html,
                    headers=resp_headers,
                    origin_scheme=origin_scheme,
                    origin_netloc=origin_netloc,
                )

                pages.append({
                    "url": current_url,
                    "path": urlparse(current_url).path or "/",
                    "status_code": status_code,
                    "title": artifacts["title"],
                    "depth": depth,
                    "links_found": len(artifacts["internal_links"]),
                    "forms_found": len(artifacts["forms"]),
                })

                for ep in artifacts["endpoints"]:
                    endpoints_by_key.setdefault((ep["method"], ep["path"]), ep)

                for form in artifacts["forms"]:
                    f_key = (form["method"], form["action"], form["page_url"])
                    forms_by_key.setdefault(f_key, form)

                for tech in artifacts["technologies"]:
                    tech_by_name.setdefault(tech["name"], tech)

                if depth < max_depth:
                    for link in artifacts["internal_links"]:
                        if link not in visited and len(visited) + len(queue) < max_pages * 2:
                            queue.append((link, depth + 1))
        finally:
            await context.close()
            await browser.close()

    return {
        "engine": "playwright",
        "pages": pages,
        "endpoints": list(endpoints_by_key.values()),
        "forms": list(forms_by_key.values()),
        "technologies": list(tech_by_name.values()),
        "baseline_headers": baseline_headers,
    }


async def _crawl_with_httpx(
    start_url: str,
    origin_scheme: str,
    origin_netloc: str,
    max_depth: int,
    max_pages: int,
) -> Dict[str, Any]:
    """
    Fast async HTTPX + BeautifulSoup4 crawler fallback when browser binaries
    are unavailable or not needed.
    """
    visited: Set[str] = set()
    queue: deque[Tuple[str, int]] = deque([(start_url, 0)])

    pages: List[Dict[str, Any]] = []
    endpoints_by_key: Dict[Tuple[str, str], Dict[str, Any]] = {}
    forms_by_key: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
    tech_by_name: Dict[str, Dict[str, Any]] = {}
    baseline_headers: Dict[str, str] = {}

    async with httpx.AsyncClient(follow_redirects=True, timeout=8.0, verify=False) as client:
        while queue and len(pages) < max_pages:
            current_url, depth = queue.popleft()
            if current_url in visited:
                continue
            visited.add(current_url)

            try:
                response = await client.get(current_url)
            except Exception:
                continue

            resp_headers = {str(k): str(v) for k, v in response.headers.items()}
            if not baseline_headers:
                baseline_headers = resp_headers

            content_type = resp_headers.get("content-type", resp_headers.get("Content-Type", "")).lower()
            html = response.text if ("html" in content_type or not content_type) else ""

            artifacts = extract_page_artifacts(
                page_url=current_url,
                html=html,
                headers=resp_headers,
                origin_scheme=origin_scheme,
                origin_netloc=origin_netloc,
            )

            pages.append({
                "url": current_url,
                "path": urlparse(current_url).path or "/",
                "status_code": response.status_code,
                "title": artifacts["title"],
                "depth": depth,
                "links_found": len(artifacts["internal_links"]),
                "forms_found": len(artifacts["forms"]),
            })

            for ep in artifacts["endpoints"]:
                endpoints_by_key.setdefault((ep["method"], ep["path"]), ep)

            for form in artifacts["forms"]:
                f_key = (form["method"], form["action"], form["page_url"])
                forms_by_key.setdefault(f_key, form)

            for tech in artifacts["technologies"]:
                tech_by_name.setdefault(tech["name"], tech)

            if depth < max_depth:
                for link in artifacts["internal_links"]:
                    if link not in visited and len(visited) + len(queue) < max_pages * 2:
                        queue.append((link, depth + 1))

    if not baseline_headers:
        baseline_headers = await profile_http_headers(start_url)
        for tech in fingerprint_technologies("", baseline_headers):
            tech_by_name.setdefault(tech["name"], tech)

    return {
        "engine": "httpx_bs4",
        "pages": pages,
        "endpoints": list(endpoints_by_key.values()),
        "forms": list(forms_by_key.values()),
        "technologies": list(tech_by_name.values()),
        "baseline_headers": baseline_headers,
    }


def _run_playwright_in_dedicated_loop(
    start_url: str,
    origin_scheme: str,
    origin_netloc: str,
    max_depth: int,
    max_pages: int,
) -> Dict[str, Any]:
    """
    Runs Playwright on a dedicated ProactorEventLoop in a worker thread on Windows
    so headless Chromium launches reliably even when Uvicorn uses SelectorEventLoop.
    """
    if sys.platform == "win32":
        loop = asyncio.ProactorEventLoop()
    else:
        loop = asyncio.new_event_loop()
    try:
        asyncio.set_event_loop(loop)
        return loop.run_until_complete(
            _crawl_with_playwright(
                start_url=start_url,
                origin_scheme=origin_scheme,
                origin_netloc=origin_netloc,
                max_depth=max_depth,
                max_pages=max_pages,
            )
        )
    finally:
        loop.close()


async def crawl_website(
    start_url: str,
    max_depth: int = 2,
    max_pages: int = 25,
    use_playwright: bool = True,
) -> Dict[str, Any]:
    """
    Crawls a verified website within strict domain/port scope locking,
    using Playwright when available with seamless HTTPX + BS4 fallback.
    """
    origin_scheme, origin_netloc = canonical_origin(start_url)
    normalized_start = normalize_internal_url(start_url, start_url, origin_scheme, origin_netloc) or start_url

    if use_playwright:
        try:
            return await _crawl_with_playwright(
                start_url=normalized_start,
                origin_scheme=origin_scheme,
                origin_netloc=origin_netloc,
                max_depth=max_depth,
                max_pages=max_pages,
            )
        except NotImplementedError:
            try:
                return await asyncio.to_thread(
                    _run_playwright_in_dedicated_loop,
                    normalized_start,
                    origin_scheme,
                    origin_netloc,
                    max_depth,
                    max_pages,
                )
            except Exception:
                pass
        except Exception:
            # Browser binaries unavailable or target unreachable via browser; fall back to HTTPX+BS4
            pass

    return await _crawl_with_httpx(
        start_url=normalized_start,
        origin_scheme=origin_scheme,
        origin_netloc=origin_netloc,
        max_depth=max_depth,
        max_pages=max_pages,
    )
