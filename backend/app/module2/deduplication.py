"""
Module 2: Vulnerability Deduplication Engine
Task: SCRUM-9 – Implement Vulnerability Deduplication
Developer: Viya Pinto

This module provides reusable, deterministic deduplication logic for security findings
collected from disparate scanning tools (custom checks, OWASP ZAP, third-party payloads,
ORM models, and normalized dictionaries).

Deduplication Priority Hierarchy:
1. fingerprint_hash (highest priority cross-scan deterministic fingerprint)
2. vuln_id (secondary fallback identifier, e.g. CVE, CWE, or ZAP plugin ID)
3. Composite key: (name, affected_url, category/severity) (final fallback)

Guarantees:
- Retains only the first occurrence of duplicate findings (FIFO).
- Preserves distinct vulnerabilities even with similar names or URLs.
- Safely handles missing fields, None elements, and malformed inputs.
- Compatible with Module 2's normalization and scoring components.
"""

from typing import Any, Dict, Iterable, List, Optional, Set, Tuple, Union
from urllib.parse import urlsplit, urlunsplit


# Recognizable finding attribute keys across scanner schemas
FINDING_CANDIDATE_ATTRS = (
    "fingerprint_hash",
    "fingerprint",
    "hash",
    "vuln_id",
    "id",
    "pluginId",
    "plugin_id",
    "cweid",
    "cwe_id",
    "name",
    "title",
    "alert",
    "vulnerability",
    "issue_name",
    "issue",
    "affected_url",
    "url",
    "uri",
    "target",
    "asset",
    "endpoint",
    "category",
    "type",
    "owasp_category",
    "alert_type",
    "wascid",
    "severity",
    "risk",
    "level",
    "priority",
)


def _normalize_url_for_dedup(url: Optional[str]) -> str:
    """
    Normalizes a URL string for consistent deduplication comparisons.
    Strips trailing slashes from path segments while preserving query parameters and fragments.
    """
    if not url:
        return ""

    url_str = str(url).strip()
    if not url_str:
        return ""

    try:
        parsed = urlsplit(url_str)
        scheme = parsed.scheme.lower()
        netloc = parsed.netloc.lower()
        path = parsed.path.rstrip("/")
        query = parsed.query
        fragment = parsed.fragment
        normalized = urlunsplit((scheme, netloc, path, query, fragment))
        return normalized.lower()
    except Exception:
        return url_str.lower().rstrip("/")


def _extract_field_value(item: Any, keys: List[str], default: Any = None) -> Any:
    """
    Extracts the first matching key/attribute value present in a dictionary or object instance.
    """
    if isinstance(item, dict):
        for k in keys:
            if k in item and item[k] is not None:
                val = item[k]
                if isinstance(val, str):
                    val_str = val.strip()
                    if val_str:
                        return val_str
                else:
                    return val
        return default

    # Attribute access on custom class instances or ORM models
    for k in keys:
        if hasattr(item, k):
            val = getattr(item, k)
            if val is not None:
                if isinstance(val, str):
                    val_str = val.strip()
                    if val_str:
                        return val_str
                else:
                    return val
    return default


def build_deduplication_key(item: Any) -> Optional[Union[str, Tuple[str, str, str, str]]]:
    """
    Constructs a deterministic deduplication key for a finding using the priority hierarchy:
    1. fingerprint_hash (Priority 1: fp:<hash>)
    2. vuln_id (Priority 2: vid:<id>)
    3. Composite key (Priority 3: ('composite', name, url, category/severity))

    Args:
        item: Finding dictionary, object instance, or string.

    Returns:
        Deduplication key (string or tuple), or None if the item is invalid/empty.
    """
    if item is None:
        return None

    # Reject non-finding primitives (integers, floats, booleans, bytes)
    if isinstance(item, (int, float, bool, bytes, bytearray, complex)):
        return None

    # Handle string inputs gracefully
    if isinstance(item, str):
        cleaned_str = item.strip()
        if not cleaned_str:
            return None
        return ("composite", cleaned_str.lower(), "", "")

    # Reject empty dictionaries
    if isinstance(item, dict) and not item:
        return None

    # For objects, ensure the instance carries at least one finding attribute
    if not isinstance(item, dict):
        if not any(hasattr(item, attr) for attr in FINDING_CANDIDATE_ATTRS):
            return None

    # --------------------------------------------------------------------------
    # Priority 1: Fingerprint Hash
    # --------------------------------------------------------------------------
    fingerprint = _extract_field_value(
        item, ["fingerprint_hash", "fingerprint", "hash"]
    )
    if fingerprint is not None and str(fingerprint).strip():
        return f"fp:{str(fingerprint).strip()}"

    # --------------------------------------------------------------------------
    # Priority 2: Genuinely Unique Vulnerability Identifier (vuln_id, CVE, pluginId)
    # Note: CWE IDs describe weakness classes rather than uniquely identifying
    # specific vulnerability instances; CWE is evaluated in Priority 3 composite fallback.
    # --------------------------------------------------------------------------
    vuln_id = _extract_field_value(
        item, ["vuln_id", "id", "cve", "cve_id", "pluginId", "plugin_id"]
    )
    if vuln_id is not None and str(vuln_id).strip():
        return f"vid:{str(vuln_id).strip()}"

    # --------------------------------------------------------------------------
    # Priority 3: Composite Key (name, affected_url, category/severity)
    # --------------------------------------------------------------------------
    raw_name = _extract_field_value(
        item, ["name", "title", "alert", "vulnerability", "issue_name", "issue"], default=""
    )
    raw_url = _extract_field_value(
        item, ["affected_url", "url", "uri", "target", "asset", "endpoint"], default=""
    )
    raw_cat = _extract_field_value(
        item,
        ["category", "type", "owasp_category", "alert_type", "wascid", "cweid", "cwe_id", "cwe"],
        default="",
    )
    raw_sev = _extract_field_value(
        item, ["severity", "risk", "level", "priority"], default=""
    )

    clean_name = str(raw_name).strip().lower()
    clean_url = _normalize_url_for_dedup(raw_url)
    clean_cat = str(raw_cat).strip().lower()
    clean_sev = str(raw_sev).strip().lower()

    # Category takes precedence; severity acts as fallback if category is missing
    classifier = clean_cat or clean_sev

    # If all components are empty, item has no identifying information
    if not clean_name and not clean_url and not classifier:
        return None

    return ("composite", clean_name, clean_url, classifier)


def deduplicate_findings(
    findings: Optional[Iterable[Any]], retain_first: bool = True
) -> List[Any]:
    """
    Deduplicates a collection of security findings based on the prioritized deduplication strategy:
    1. fingerprint_hash (highest priority)
    2. vuln_id (secondary fallback)
    3. composite key: (name, affected_url, category/severity) (final fallback)

    Behavior:
    - Retains only the first occurrence of a duplicate finding (FIFO).
    - Preserves distinct findings even with similar names or categories.
    - Handles missing fields, None elements, and malformed inputs safely.
    - Returns an empty list for None, strings, dicts, or non-iterable batch inputs.

    Args:
        findings: Iterable collection of findings (dicts or model objects).
        retain_first: If True, retains the first occurrence (default: True).

    Returns:
        List of deduplicated findings in their original order.
    """
    if findings is None:
        return []

    # Safeguard against single-item strings/bytes or single dictionaries passed to batch function
    if isinstance(findings, (str, bytes, bytearray, dict)):
        return []

    try:
        iterator = iter(findings)
    except TypeError:
        return []

    seen_keys: Set[Any] = set()
    unique_findings: List[Any] = []

    for item in iterator:
        if item is None:
            continue

        key = build_deduplication_key(item)
        if key is None:
            continue

        if key in seen_keys:
            continue

        seen_keys.add(key)
        unique_findings.append(item)

    return unique_findings
