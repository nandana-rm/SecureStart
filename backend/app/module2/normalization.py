"""
Module 2: Vulnerability Finding Normalization
Task: SCRUM-8 – Implement Vulnerability Finding Normalization
Developer: Viya Pinto

This module normalizes raw security findings produced by disparate automated scanners
(e.g., OWASP ZAP API alerts, custom Python vulnerability checks, third-party scanner payloads,
and object instances) into a consistent, validated dictionary format.

Validation Policy:
- Severity standardization maps common aliases and numeric risk codes to canonical categories:
    * Critical
    * High
    * Medium
    * Low
    * Informational
- Invalid, unsupported, or missing severities are preserved as 'Unknown' (or sanitized custom label)
  with zero score deduction, ensuring they are NOT silently classified as Informational and remain
  transparently reported on the dashboard.
- Deterministic fingerprint hashes are generated when not provided by the upstream scanner.
- Output dictionaries are strictly compatible with Module 2's scoring engine (calculate_security_score).
"""

import hashlib
from typing import Any, Dict, Iterable, List, Optional, Union
from urllib.parse import urlsplit, urlunsplit


# Standard canonical severities recognized across SecureStart
CANONICAL_SEVERITIES = {
    "Critical",
    "High",
    "Medium",
    "Low",
    "Informational",
}

# Mapping of aliases and ZAP numeric codes to canonical severities
SEVERITY_ALIAS_MAP: Dict[str, str] = {
    # Critical
    "critical": "Critical",
    "crit": "Critical",
    "sev1": "Critical",
    "severe": "Critical",
    # High (ZAP risk code 3)
    "high": "High",
    "h": "High",
    "sev2": "High",
    "important": "High",
    "3": "High",
    # Medium (ZAP risk code 2)
    "medium": "Medium",
    "med": "Medium",
    "m": "Medium",
    "sev3": "Medium",
    "moderate": "Medium",
    "warning": "Medium",
    "2": "Medium",
    # Low (ZAP risk code 1)
    "low": "Low",
    "l": "Low",
    "sev4": "Low",
    "minor": "Low",
    "1": "Low",
    # Informational (ZAP risk code 0)
    "informational": "Informational",
    "info": "Informational",
    "inform": "Informational",
    "i": "Informational",
    "sev5": "Informational",
    "notice": "Informational",
    "note": "Informational",
    "0": "Informational",
}


def normalize_severity(raw_severity: Any, fallback: str = "Unknown") -> str:
    """
    Standardizes a raw severity string or risk code into canonical SecureStart categories.

    Validation Policy:
    - Matches case-insensitively against standard severity aliases and ZAP risk numbers.
    - If unrecognized, empty, or None: returns the fallback ('Unknown' by default).
    - Invalid severities are deliberately NOT converted to 'Informational' to ensure
      they are transparently audited and treated without unexpected deductions.

    Args:
        raw_severity: Raw severity string, integer, or code.
        fallback: String to return when severity is unsupported or missing.

    Returns:
        One of 'Critical', 'High', 'Medium', 'Low', 'Informational', or fallback.
    """
    if raw_severity is None:
        return fallback

    norm_str = str(raw_severity).strip().lower()
    if not norm_str:
        return fallback

    return SEVERITY_ALIAS_MAP.get(norm_str, fallback)


def normalize_url_for_fingerprint(url: Optional[str]) -> str:
    """
    Normalizes a URL string for deterministic fingerprint hashing.

    Rules:
    - Strips whitespace and lowercases scheme and hostname.
    - Strips trailing slashes from the path segment, including when query parameters
      or fragments are present (e.g. '/search/?q=1' -> '/search?q=1').
    - Root paths ('/' or empty) normalize to empty path without trailing slash.
    - Preserves query parameters and fragments without altering parameter values or order.
    - Falls back safely to lowercase stripped string with trailing slash removed if URL parsing fails.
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


def generate_finding_fingerprint(name: str, affected_url: str, category: str = "") -> str:
    """
    Generates a deterministic 16-character SHA-256 fingerprint hash for finding identity.

    Args:
        name: Vulnerability title.
        affected_url: Target URL or asset path.
        category: Vulnerability category.

    Returns:
        16-character hexadecimal fingerprint hash.
    """
    clean_name = str(name).strip().lower()
    clean_url = normalize_url_for_fingerprint(affected_url)
    clean_cat = str(category).strip().lower()
    content = f"{clean_name}|{clean_url}|{clean_cat}"
    return hashlib.sha256(content.encode("utf-8")).hexdigest()[:16]


def _extract_first_present(source: Any, keys: List[str], default: Any = None) -> Any:
    """
    Extracts the first matching key/attribute present in either a dictionary or object.
    """
    if isinstance(source, dict):
        for k in keys:
            if k in source and source[k] is not None:
                val = source[k]
                if isinstance(val, str):
                    val_str = val.strip()
                    if val_str:
                        return val_str
                else:
                    return val
        return default

    # Object attribute access (SQLAlchemy model, Pydantic instance, or custom class)
    for k in keys:
        if hasattr(source, k):
            val = getattr(source, k)
            if val is not None:
                if isinstance(val, str):
                    val_str = val.strip()
                    if val_str:
                        return val_str
                else:
                    return val
    return default


def normalize_finding(
    raw_finding: Any, default_url: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    """
    Converts a single raw scanner finding into a standardized dictionary.

    Supported Input Formats:
    - Custom Python security check outputs (name, affected_url, severity, evidence, etc.)
    - OWASP ZAP alert format (alert, url, risk, cweid, description, evidence, etc.)
    - SQLAlchemy models & Pydantic schemas (Vulnerability, VulnerabilityBase)
    - Generic third-party scanner payloads (title, target, priority, etc.)

    Standardized Output Schema (extensible for Sprint 2 custom checks):
    {
        "finding_id": str,
        "name": str,
        "affected_url": str,
        "severity": str,
        "category": str,
        "description": Optional[str],
        "confidence": Optional[str],
        "solution": Optional[str],
        "suggested_solution": Optional[str],
        "evidence": Optional[str],
        "source": str,
        "vuln_id": Optional[str],
        "fingerprint_hash": str,
    }

    Args:
        raw_finding: Finding dictionary or object instance.
        default_url: Fallback URL if affected asset is not specified in finding.

    Returns:
        Standardized finding dictionary, or None if raw_finding is empty/invalid.
    """
    if raw_finding is None:
        return None

    # Reject unsupported primitive types (integers, floats, booleans, bytes)
    # Note: bool is a subclass of int in Python, so (int, float, bool) covers all numeric/boolean primitives
    if isinstance(raw_finding, (int, float, bool, bytes, bytearray, complex)):
        return None

    # Handle primitive string input gracefully
    if isinstance(raw_finding, str):
        title = raw_finding.strip()
        if not title:
            return None
        target = default_url or "N/A"
        category = "General Security Finding"
        fp = generate_finding_fingerprint(title, target, category)
        return {
            "finding_id": fp,
            "name": title,
            "affected_url": target,
            "severity": "Unknown",
            "category": category,
            "description": None,
            "confidence": None,
            "solution": None,
            "suggested_solution": None,
            "evidence": None,
            "source": "CUSTOM",
            "vuln_id": None,
            "fingerprint_hash": fp,
        }

    # If input is a dictionary, an empty dict contains no finding data
    if isinstance(raw_finding, dict):
        if not raw_finding:
            return None
    else:
        # For arbitrary object instances, verify the instance carries at least one finding attribute
        candidate_attrs = [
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
            "severity",
            "risk",
            "level",
            "priority",
            "pluginId",
            "plugin_id",
            "cweid",
            "cwe_id",
            "vuln_id",
            "id",
        ]
        if not any(hasattr(raw_finding, attr) for attr in candidate_attrs):
            return None

    # 1. Extract Vulnerability Title / Name
    name = _extract_first_present(
        raw_finding,
        ["name", "title", "alert", "vulnerability", "issue_name", "issue"],
        default="Unnamed Vulnerability",
    )

    # 2. Extract Affected Asset / URL
    affected_url = _extract_first_present(
        raw_finding,
        ["affected_url", "url", "uri", "target", "asset", "endpoint"],
        default=default_url or "N/A",
    )

    # 3. Extract and Normalize Severity
    raw_severity = _extract_first_present(
        raw_finding, ["severity", "risk", "level", "priority"], default=None
    )
    severity = normalize_severity(raw_severity, fallback="Unknown")

    # 4. Extract Category (e.g. OWASP category or CWE classification)
    category = _extract_first_present(
        raw_finding,
        ["category", "type", "owasp_category", "alert_type", "wascid", "cweid", "cwe_id", "cwe"],
        default="A05:2021-Security Misconfiguration",
    )

    # 5. Extract Optional Description, Confidence, Solution & Evidence
    description = _extract_first_present(
        raw_finding, ["description", "desc", "summary", "details", "other"], default=None
    )
    confidence = _extract_first_present(
        raw_finding, ["confidence", "conf"], default=None
    )
    solution = _extract_first_present(
        raw_finding, ["solution", "suggested_solution", "remediation", "fix"], default=None
    )
    evidence = _extract_first_present(
        raw_finding, ["evidence", "proof", "payload", "detail", "attack"], default=None
    )

    # 6. Extract Source (ZAP vs CUSTOM)
    # Check explicit source first
    explicit_source = _extract_first_present(
        raw_finding, ["source", "scanner", "engine"], default=None
    )
    if explicit_source:
        source = str(explicit_source).strip().upper()
    else:
        # Strong ZAP-specific indicators: pluginId, cweid, wascid.
        # Note: 'alert' alone is generic across custom scanners and does NOT imply ZAP.
        zap_indicators = ["pluginId", "plugin_id", "cweid", "cwe_id", "wascid"]
        zap_detected = False
        if isinstance(raw_finding, dict):
            zap_detected = any(k in raw_finding for k in zap_indicators)
        else:
            zap_detected = any(hasattr(raw_finding, k) for k in zap_indicators)

        source = "ZAP" if zap_detected else "CUSTOM"

    # 7. Extract Genuinely Unique Vulnerability Identifier (vuln_id, CVE, pluginId)
    # Note: CWE identifiers represent vulnerability categories/classes, not unique findings.
    vuln_id = _extract_first_present(
        raw_finding,
        ["vuln_id", "id", "cve", "cve_id", "pluginId", "plugin_id"],
        default=None,
    )
    if vuln_id is not None:
        vuln_id = str(vuln_id).strip()

    # 8. Extract or Generate Deterministic Fingerprint
    fingerprint_hash = _extract_first_present(
        raw_finding, ["fingerprint_hash", "fingerprint", "hash"], default=None
    )
    if not fingerprint_hash:
        fingerprint_hash = generate_finding_fingerprint(name, affected_url, category)
    else:
        fingerprint_hash = str(fingerprint_hash).strip()

    return {
        "finding_id": str(fingerprint_hash),
        "name": str(name),
        "affected_url": str(affected_url),
        "severity": severity,
        "category": str(category),
        "description": str(description) if description is not None else None,
        "confidence": str(confidence) if confidence is not None else None,
        "solution": str(solution) if solution is not None else None,
        "suggested_solution": str(solution) if solution is not None else None,
        "evidence": str(evidence) if evidence is not None else None,
        "source": str(source),
        "vuln_id": vuln_id,
        "fingerprint_hash": str(fingerprint_hash),
    }


def normalize_findings(
    raw_findings: Optional[Iterable[Any]], default_url: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Normalizes an iterable of raw scanner findings into a standardized list.

    Safe Batch Handling Policy:
    - If raw_findings is None: returns [].
    - If raw_findings is a string or bytes: returns [] (does not iterate over individual characters).
    - If raw_findings is a dictionary: returns [] (does not iterate over dictionary keys).
      A single dictionary represents one finding and should be wrapped in a list or passed to normalize_finding().
    - If raw_findings is not an iterable: returns [].
    - Safely skips None, empty, or invalid elements within valid collections.

    Args:
        raw_findings: Iterable of finding dicts or objects.
        default_url: Fallback URL for items missing explicit URL fields.

    Returns:
        List of standardized finding dictionaries.
    """
    if raw_findings is None:
        return []

    # Safeguard against single-item strings/bytes or single dictionaries passed to batch function
    if isinstance(raw_findings, (str, bytes, bytearray, dict)):
        return []

    normalized_list: List[Dict[str, Any]] = []

    try:
        iterator = iter(raw_findings)
    except TypeError:
        return []

    for item in iterator:
        if item is None:
            continue
        normalized = normalize_finding(item, default_url=default_url)
        if normalized is not None:
            normalized_list.append(normalized)

    return normalized_list
