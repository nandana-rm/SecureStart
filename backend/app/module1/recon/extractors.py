import re
from typing import Dict, Any, List, Optional, Tuple
from urllib.parse import urljoin, urlparse, urlunparse
from bs4 import BeautifulSoup


API_PATH_PATTERN = re.compile(r"""["'](/(?:api|rest|graphql|v\d+)/[a-zA-Z0-9_\-/{}.?=&]+)["']""")


def canonical_origin(url: str) -> Tuple[str, str]:
    """Returns (scheme, host[:port]) with default ports normalized."""
    parsed = urlparse(url.strip())
    scheme = (parsed.scheme or "http").lower()
    host = (parsed.hostname or "").lower()
    port = parsed.port
    if port and not ((scheme == "http" and port == 80) or (scheme == "https" and port == 443)):
        return scheme, f"{host}:{port}"
    return scheme, host


def normalize_internal_url(
    base_url: str,
    href: str,
    origin_scheme: str,
    origin_netloc: str,
) -> Optional[str]:
    """
    Resolves a link relative to base_url, strips URL fragments, and enforces
    strict domain + port scope locking to the target origin.
    """
    if not href:
        return None
    raw = href.strip()
    if raw.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
        return None

    joined = urljoin(base_url, raw)
    parsed = urlparse(joined)
    scheme = (parsed.scheme or "").lower()
    if scheme not in ("http", "https"):
        return None

    target_scheme, target_netloc = canonical_origin(joined)
    if target_scheme != origin_scheme or target_netloc != origin_netloc:
        return None

    path = parsed.path or "/"
    normalized = urlunparse((target_scheme, target_netloc, path, "", parsed.query, ""))
    return normalized


def _infer_form_purpose(action: str, inputs: List[Dict[str, Any]]) -> str:
    action_lower = (action or "").lower()
    input_types = {str(inp.get("type", "")).lower() for inp in inputs}
    input_names = " ".join(str(inp.get("name", "")).lower() for inp in inputs)

    if "password" in input_types or "login" in action_lower or "signin" in action_lower:
        return "login"
    if "search" in input_types or "search" in action_lower or "q" in input_names.split():
        return "search"
    if "contact" in action_lower or "message" in input_names or "textarea" in input_types:
        return "contact"
    if "register" in action_lower or "signup" in action_lower:
        return "registration"
    return "form"


def fingerprint_technologies(
    html: str,
    headers: Dict[str, str],
) -> List[Dict[str, Any]]:
    """
    Identifies detectable web servers, frameworks, CMS platforms, and frontend
    libraries from response headers and HTML signals (discovery only, no scoring).
    """
    detected: Dict[str, Dict[str, Any]] = {}
    lower_headers = {k.lower(): v for k, v in (headers or {}).items()}
    html_lower = (html or "").lower()

    def add_tech(name: str, category: str, evidence: str) -> None:
        if name not in detected:
            detected[name] = {
                "name": name,
                "category": category,
                "evidence": evidence,
            }

    server = lower_headers.get("server")
    if server:
        add_tech(server.split("/")[0].strip(), "Web Server", f"Server header: {server}")

    powered_by = lower_headers.get("x-powered-by")
    if powered_by:
        add_tech(powered_by.split("/")[0].strip(), "Runtime / Framework", f"X-Powered-By: {powered_by}")

    # HTML / JS framework signatures
    signatures = [
        ("React", "Frontend Framework", ("data-reactroot", "react-dom", "__react")),
        ("Angular", "Frontend Framework", ("ng-version", "ng-app", "angular.min.js", "main-es2015")),
        ("Vue.js", "Frontend Framework", ("data-v-", "vue.min.js", "__vue__")),
        ("Next.js", "Fullstack Framework", ("__next_data__", "/_next/static")),
        ("WordPress", "CMS", ("/wp-content/", "/wp-includes/", "wp-json")),
        ("Tailwind CSS", "CSS Framework", ("tailwindcss", "tailwind")),
        ("Bootstrap", "CSS Framework", ("bootstrap.min.css", "bootstrap.bundle")),
        ("jQuery", "JavaScript Library", ("jquery.min.js", "jquery-")),
    ]
    for tech_name, category, markers in signatures:
        for marker in markers:
            if marker in html_lower:
                add_tech(tech_name, category, f"DOM/HTML marker: {marker}")
                break

    if html:
        soup = BeautifulSoup(html, "html.parser")
        gen_meta = soup.find("meta", attrs={"name": re.compile(r"^generator$", re.I)})
        if gen_meta and gen_meta.get("content"):
            content = str(gen_meta["content"]).strip()
            add_tech(content[:100], "Meta Generator", f"<meta name='generator' content='{content[:100]}'>")

    return list(detected.values())


def extract_page_artifacts(
    page_url: str,
    html: str,
    headers: Dict[str, str],
    origin_scheme: str,
    origin_netloc: str,
) -> Dict[str, Any]:
    """
    Parses HTML for a single crawled page to extract internal links, endpoints,
    forms/inputs, and technology signals within the locked target scope.
    """
    soup = BeautifulSoup(html or "", "html.parser")
    title_tag = soup.find("title")
    title = title_tag.get_text(strip=True)[:200] if title_tag else ""

    internal_links: List[str] = []
    seen_links = set()

    for anchor in soup.find_all("a", href=True):
        norm = normalize_internal_url(page_url, anchor["href"], origin_scheme, origin_netloc)
        if norm and norm not in seen_links:
            seen_links.add(norm)
            internal_links.append(norm)

    endpoints: List[Dict[str, Any]] = []
    seen_endpoints = set()

    def add_endpoint(path: str, endpoint_type: str, method: str = "GET") -> None:
        key = (method.upper(), path)
        if key not in seen_endpoints:
            seen_endpoints.add(key)
            endpoints.append({
                "path": path,
                "endpoint_type": endpoint_type,
                "method": method.upper(),
                "source_page": page_url,
            })

    # Links discovered as page routes
    for link in internal_links:
        parsed_link = urlparse(link)
        route_path = parsed_link.path or "/"
        if parsed_link.query:
            route_path = f"{route_path}?{parsed_link.query}"
        add_endpoint(route_path, "route", "GET")

    # Script / stylesheet / static assets within scope
    for tag, attr, kind in [
        ("script", "src", "script"),
        ("link", "href", "stylesheet_or_asset"),
        ("img", "src", "static_media"),
    ]:
        for node in soup.find_all(tag):
            val = node.get(attr)
            norm = normalize_internal_url(page_url, val, origin_scheme, origin_netloc)
            if norm:
                add_endpoint(urlparse(norm).path or "/", kind, "GET")

    # API / REST paths referenced in HTML or inline scripts
    for match in API_PATH_PATTERN.findall(html or ""):
        add_endpoint(match, "api_reference", "GET")

    # Forms & Inputs discovery
    forms: List[Dict[str, Any]] = []
    for form in soup.find_all("form"):
        raw_action = form.get("action") or ""
        resolved_action = normalize_internal_url(page_url, raw_action, origin_scheme, origin_netloc)
        action_path = urlparse(resolved_action).path if resolved_action else urlparse(page_url).path or "/"
        method = str(form.get("method") or "GET").upper()

        inputs: List[Dict[str, Any]] = []
        for field in form.find_all(["input", "textarea", "select"]):
            tag_name = field.name.lower()
            field_type = str(field.get("type") or ("textarea" if tag_name == "textarea" else "select" if tag_name == "select" else "text")).lower()
            if field_type == "submit":
                continue
            field_name = str(field.get("name") or field.get("id") or f"unnamed_{field_type}")
            inputs.append({
                "name": field_name,
                "type": field_type,
                "required": field.has_attr("required"),
                "placeholder": str(field.get("placeholder") or "")[:100],
            })

        forms.append({
            "page_url": page_url,
            "action": action_path,
            "method": method,
            "purpose": _infer_form_purpose(action_path, inputs),
            "inputs": inputs,
        })

    technologies = fingerprint_technologies(html, headers)

    return {
        "title": title,
        "internal_links": internal_links,
        "endpoints": endpoints,
        "forms": forms,
        "technologies": technologies,
    }
