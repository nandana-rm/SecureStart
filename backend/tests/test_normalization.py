"""
Unit Tests for Module 2 Vulnerability Finding Normalization
Task: SCRUM-8 – Implement Vulnerability Finding Normalization
Developer: Viya Pinto

Validates finding normalization across disparate scanner formats,
severity standardization, missing optional fields, invalid severity handling,
and end-to-end compatibility with the Module 2 scoring engine.
"""

import pytest
from app.module2.normalization import (
    CANONICAL_SEVERITIES,
    generate_finding_fingerprint,
    normalize_finding,
    normalize_findings,
    normalize_severity,
)
from app.module2.scoring import calculate_security_score


class MockScannerAlert:
    """Mock object simulating an ORM model or custom scanner class instance."""

    def __init__(
        self,
        name: str,
        affected_url: str,
        severity: str,
        category: str = "A01:Broken Access Control",
        description: str = None,
        evidence: str = None,
        vuln_id: str = None,
        fingerprint_hash: str = None,
        source: str = "CUSTOM",
    ):
        self.name = name
        self.affected_url = affected_url
        self.severity = severity
        self.category = category
        self.description = description
        self.evidence = evidence
        self.vuln_id = vuln_id
        self.fingerprint_hash = fingerprint_hash
        self.source = source


# ==============================================================================
# 1. Severity Standardization Tests
# ==============================================================================


def test_canonical_severities_preserved():
    """Canonical severities must be preserved with exact casing."""
    for sev in ["Critical", "High", "Medium", "Low", "Informational"]:
        assert normalize_severity(sev) == sev


def test_case_insensitive_severity_matching():
    """Severity matching must handle uppercase, lowercase, and mixed case."""
    assert normalize_severity("critical") == "Critical"
    assert normalize_severity("CRITICAL") == "Critical"
    assert normalize_severity("hIgH") == "High"
    assert normalize_severity("mEdIuM") == "Medium"
    assert normalize_severity("low") == "Low"
    assert normalize_severity("informational") == "Informational"


def test_severity_alias_mapping():
    """Common scanner aliases must correctly map to standard severities."""
    assert normalize_severity("crit") == "Critical"
    assert normalize_severity("sev1") == "Critical"
    assert normalize_severity("severe") == "Critical"
    assert normalize_severity("sev2") == "High"
    assert normalize_severity("important") == "High"
    assert normalize_severity("moderate") == "Medium"
    assert normalize_severity("warning") == "Medium"
    assert normalize_severity("minor") == "Low"
    assert normalize_severity("sev4") == "Low"
    assert normalize_severity("info") == "Informational"
    assert normalize_severity("notice") == "Informational"


def test_zap_numeric_risk_code_mapping():
    """OWASP ZAP numeric risk codes (3, 2, 1, 0) must map to proper severities."""
    # Integer codes
    assert normalize_severity(3) == "High"
    assert normalize_severity(2) == "Medium"
    assert normalize_severity(1) == "Low"
    assert normalize_severity(0) == "Informational"

    # String codes
    assert normalize_severity("3") == "High"
    assert normalize_severity("2") == "Medium"
    assert normalize_severity("1") == "Low"
    assert normalize_severity("0") == "Informational"


def test_invalid_and_unknown_severity_validation_policy():
    """
    Invalid, unsupported, empty, or None severities must return 'Unknown' (fallback).
    They must NEVER be silently converted to 'Informational'.
    """
    assert normalize_severity(None) == "Unknown"
    assert normalize_severity("") == "Unknown"
    assert normalize_severity("   ") == "Unknown"
    assert normalize_severity("Catastrophic") == "Unknown"
    assert normalize_severity("999") == "Unknown"
    assert normalize_severity("unspecified_risk") == "Unknown"

    # Custom fallback specification
    assert normalize_severity("invalid_val", fallback="Unrated") == "Unrated"


# ==============================================================================
# 2. Single Finding Normalization Tests
# ==============================================================================


def test_normalize_valid_standard_finding():
    """A standard dictionary finding must normalize into the canonical schema."""
    raw = {
        "name": "SQL Injection",
        "affected_url": "https://example.com/api/login",
        "severity": "critical",
        "category": "A03:2021-Injection",
        "description": "User input concatenated into SQL query.",
        "evidence": "id=' OR 1=1--",
        "source": "CUSTOM",
        "vuln_id": "SEC-001",
        "fingerprint_hash": "custom_fp_12345",
    }

    normalized = normalize_finding(raw)
    assert normalized is not None
    assert normalized["name"] == "SQL Injection"
    assert normalized["affected_url"] == "https://example.com/api/login"
    assert normalized["severity"] == "Critical"
    assert normalized["category"] == "A03:2021-Injection"
    assert normalized["description"] == "User input concatenated into SQL query."
    assert normalized["evidence"] == "id=' OR 1=1--"
    assert normalized["source"] == "CUSTOM"
    assert normalized["vuln_id"] == "SEC-001"
    assert normalized["fingerprint_hash"] == "custom_fp_12345"


def test_normalize_zap_alert_format():
    """
    OWASP ZAP alert format with 'alert', 'url', 'risk', 'cweid', 'pluginId'
    must normalize correctly and detect ZAP source.
    """
    zap_alert = {
        "alert": "Cross Site Scripting (Reflected)",
        "url": "https://example.com/search?q=<script>",
        "risk": "High",
        "confidence": "Medium",
        "cweid": "79",
        "pluginId": "40012",
        "description": "Reflected XSS occurs when malicious script is echoed back.",
        "attack": "<script>alert(1)</script>",
    }

    normalized = normalize_finding(zap_alert)
    assert normalized is not None
    assert normalized["name"] == "Cross Site Scripting (Reflected)"
    assert normalized["affected_url"] == "https://example.com/search?q=<script>"
    assert normalized["severity"] == "High"
    assert normalized["source"] == "ZAP"
    assert normalized["vuln_id"] == "40012"  # extracted from pluginId
    assert normalized["evidence"] == "<script>alert(1)</script>"  # extracted from attack
    assert len(normalized["fingerprint_hash"]) == 16


def test_normalize_zap_numeric_risk_alert():
    """ZAP alert with numeric risk code 2 must normalize to Medium."""
    zap_alert = {
        "alert": "Content Security Policy (CSP) Header Not Set",
        "url": "https://example.com",
        "risk": "2",
        "pluginId": "10038",
    }
    normalized = normalize_finding(zap_alert)
    assert normalized["severity"] == "Medium"
    assert normalized["source"] == "ZAP"


def test_normalize_object_model_instance():
    """Object instances with attributes must normalize seamlessly."""
    obj = MockScannerAlert(
        name="Missing X-Frame-Options",
        affected_url="https://example.com/dashboard",
        severity="medium",
        category="A05:Security Misconfiguration",
        vuln_id="CWE-1021",
    )
    normalized = normalize_finding(obj)
    assert normalized["name"] == "Missing X-Frame-Options"
    assert normalized["affected_url"] == "https://example.com/dashboard"
    assert normalized["severity"] == "Medium"
    assert normalized["vuln_id"] == "CWE-1021"
    assert normalized["source"] == "CUSTOM"
    assert len(normalized["fingerprint_hash"]) == 16


def test_normalize_primitive_string_input():
    """A plain string finding must produce a safe, non-crashing finding."""
    normalized = normalize_finding("Unencrypted Password Field", default_url="https://example.com")
    assert normalized is not None
    assert normalized["name"] == "Unencrypted Password Field"
    assert normalized["affected_url"] == "https://example.com"
    assert normalized["severity"] == "Unknown"
    assert normalized["source"] == "CUSTOM"
    assert len(normalized["fingerprint_hash"]) == 16


def test_normalize_missing_optional_fields():
    """Findings with minimal fields must populate defaults and None values safely."""
    minimal = {
        "name": "Open Redirect",
        "affected_url": "https://example.com/redirect",
        "severity": "Low",
    }
    normalized = normalize_finding(minimal)
    assert normalized["name"] == "Open Redirect"
    assert normalized["affected_url"] == "https://example.com/redirect"
    assert normalized["severity"] == "Low"
    assert normalized["description"] is None
    assert normalized["evidence"] is None
    assert normalized["vuln_id"] is None
    assert normalized["category"] == "A05:2021-Security Misconfiguration"
    assert len(normalized["fingerprint_hash"]) == 16


def test_normalize_none_and_empty_inputs():
    """Passing None, empty string, or empty dict returns None without error."""
    assert normalize_finding(None) is None
    assert normalize_finding("") is None
    assert normalize_finding("   ") is None
    assert normalize_finding({}) is None


def test_normalize_finding_unsupported_primitives():
    """
    Unsupported primitive values (integers, floats, booleans, bytes, raw objects)
    must return None and not become artificial 'Unnamed Vulnerability' findings.
    """
    assert normalize_finding(123) is None
    assert normalize_finding(0) is None
    assert normalize_finding(45.67) is None
    assert normalize_finding(0.0) is None
    assert normalize_finding(True) is None
    assert normalize_finding(False) is None
    assert normalize_finding(b"malformed byte payload") is None
    assert normalize_finding(object()) is None


def test_zap_source_detection_indicators_and_custom_scanners():
    """
    Verifies that 'alert' alone does not classify a finding as ZAP.
    ZAP requires strong indicators (pluginId, cweid, wascid) unless explicit.
    """
    # 1. Custom scanner using 'alert' field without ZAP indicators -> CUSTOM
    custom_finding = {
        "alert": "Insecure Admin Password Policy",
        "url": "https://example.com/admin",
        "risk": "Medium",
    }
    normalized_custom = normalize_finding(custom_finding)
    assert normalized_custom["source"] == "CUSTOM"
    assert normalized_custom["name"] == "Insecure Admin Password Policy"

    # 2. ZAP alert with pluginId -> ZAP
    zap_plugin_finding = {
        "alert": "CSP Missing",
        "url": "https://example.com",
        "risk": "2",
        "pluginId": "10038",
    }
    assert normalize_finding(zap_plugin_finding)["source"] == "ZAP"

    # 3. ZAP alert with cweid -> ZAP
    zap_cwe_finding = {
        "alert": "SQL Injection",
        "url": "https://example.com/api",
        "risk": "3",
        "cweid": "89",
    }
    assert normalize_finding(zap_cwe_finding)["source"] == "ZAP"

    # 4. Explicit source override takes precedence even if pluginId is present
    custom_override = {
        "name": "Custom Internal Plugin Scan",
        "url": "https://example.com",
        "pluginId": "99999",
        "source": "CUSTOM",
    }
    assert normalize_finding(custom_override)["source"] == "CUSTOM"

    # 5. Explicit ZAP source override
    explicit_zap = {
        "name": "Generic Alert",
        "url": "https://example.com",
        "source": "ZAP",
    }
    assert normalize_finding(explicit_zap)["source"] == "ZAP"


def test_deterministic_fingerprint_generation():
    """Same finding attributes must yield the exact same fingerprint hash."""
    fp1 = generate_finding_fingerprint("CORS Wildcard", "https://example.com", "A05")
    fp2 = generate_finding_fingerprint("cors wildcard", "https://example.com/", "a05")
    assert fp1 == fp2
    assert len(fp1) == 16


def test_fingerprint_url_normalization_with_query_parameters():
    """
    Trailing slashes in URL paths must be normalized even when query parameters are present.
    Root URLs with or without trailing slash must be normalized.
    """
    # Path with trailing slash before query string
    fp_query1 = generate_finding_fingerprint("SQLi", "https://example.com/search/?q=1", "A03")
    fp_query2 = generate_finding_fingerprint("SQLi", "https://example.com/search?q=1", "A03")
    assert fp_query1 == fp_query2

    # Root domain with and without trailing slash
    fp_root1 = generate_finding_fingerprint("HSTS Missing", "https://example.com/", "A05")
    fp_root2 = generate_finding_fingerprint("HSTS Missing", "https://example.com", "A05")
    assert fp_root1 == fp_root2


def test_fingerprint_url_distinct_parameters_and_paths():
    """
    Different query parameter values, different parameter keys, or different paths
    must remain distinct and produce different fingerprints.
    """
    # Different query parameter values
    fp_val1 = generate_finding_fingerprint("SQLi", "https://example.com/search?q=1", "A03")
    fp_val2 = generate_finding_fingerprint("SQLi", "https://example.com/search?q=2", "A03")
    assert fp_val1 != fp_val2

    # Different query parameter keys
    fp_key1 = generate_finding_fingerprint("SQLi", "https://example.com/search?user=admin", "A03")
    fp_key2 = generate_finding_fingerprint("SQLi", "https://example.com/search?admin=1", "A03")
    assert fp_key1 != fp_key2

    # Different paths
    fp_path1 = generate_finding_fingerprint("SQLi", "https://example.com/api/v1/users", "A03")
    fp_path2 = generate_finding_fingerprint("SQLi", "https://example.com/api/v1/posts", "A03")
    assert fp_path1 != fp_path2


# ==============================================================================
# 3. Batch Normalization Tests (normalize_findings)
# ==============================================================================


def test_normalize_findings_empty_and_invalid_iterables():
    """Empty, None, or non-iterable inputs must return an empty list."""
    assert normalize_findings([]) == []
    assert normalize_findings(None) == []
    assert normalize_findings(12345) == []


def test_normalize_findings_string_and_dict_batch_inputs():
    """
    Passing a single string or a single dictionary representing one finding
    to normalize_findings must return an empty list instead of iterating over characters or keys.
    """
    # Single string input
    assert normalize_findings("SQL Injection") == []
    assert normalize_findings("") == []

    # Single dictionary input
    single_dict = {"name": "SQL Injection", "severity": "High"}
    assert normalize_findings(single_dict) == []

    # Single bytes input
    assert normalize_findings(b"SQL Injection") == []


def test_normalize_findings_skips_none_elements():
    """None or invalid elements in a findings list are safely skipped."""
    raw_list = [
        {"name": "Finding A", "affected_url": "https://example.com", "severity": "High"},
        None,
        "",
        {"name": "Finding B", "affected_url": "https://example.com", "severity": "Low"},
    ]
    normalized = normalize_findings(raw_list)
    assert len(normalized) == 2
    assert normalized[0]["name"] == "Finding A"
    assert normalized[1]["name"] == "Finding B"


def test_normalize_findings_mixed_formats():
    """Batch normalization must handle heterogeneous scanner inputs."""
    mixed_batch = [
        # 1. Custom dict
        {"name": "Insecure Cookie", "affected_url": "https://example.com", "severity": "Medium"},
        # 2. ZAP alert dict
        {
            "alert": "Directory Browsing",
            "url": "https://example.com/images/",
            "risk": "1",
            "pluginId": "10072",
        },
        # 3. Object instance
        MockScannerAlert(
            name="Remote Code Execution",
            affected_url="https://example.com/exec",
            severity="critical",
        ),
    ]
    normalized = normalize_findings(mixed_batch)
    assert len(normalized) == 3
    assert normalized[0]["severity"] == "Medium"
    assert normalized[1]["severity"] == "Low"
    assert normalized[1]["source"] == "ZAP"
    assert normalized[2]["severity"] == "Critical"


# ==============================================================================
# 4. End-to-End Compatibility with Module 2 Scoring Engine
# ==============================================================================


def test_normalized_findings_compatible_with_scoring_engine():
    """
    Normalized findings fed into calculate_security_score must compute
    the exact expected score, rating, and breakdown without schema errors.
    """
    raw_scanner_output = [
        # Critical (-20)
        {"alert": "Remote Code Execution", "url": "https://example.com/api", "risk": "Critical"},
        # High (-10)
        {"name": "SQL Injection", "affected_url": "https://example.com/login", "severity": "high"},
        # Medium (-5)
        {"title": "Weak Cipher Suites", "target": "https://example.com", "level": "med"},
        # Low (-2)
        {"issue": "Clickjacking: X-Frame-Options", "endpoint": "https://example.com", "risk": "1"},
        # Informational (0)
        {"name": "Server Header Leaked", "affected_url": "https://example.com", "severity": "info"},
        # Unknown/Invalid (0 deduction, counted in total_findings)
        {"name": "Vendor Custom Alert", "affected_url": "https://example.com", "severity": "experimental"},
    ]

    normalized = normalize_findings(raw_scanner_output)
    assert len(normalized) == 6

    # Score calculation: 100 - (20 + 10 + 5 + 2 + 0 + 0) = 63 (Needs Attention)
    score_result = calculate_security_score(normalized)

    assert score_result["final_score"] == 63
    assert score_result["rating"] == "Needs Attention"
    assert score_result["total_findings"] == 6
    assert score_result["total_deductions"] == 37
    assert score_result["severity_breakdown"]["Critical"] == 1
    assert score_result["severity_breakdown"]["High"] == 1
    assert score_result["severity_breakdown"]["Medium"] == 1
    assert score_result["severity_breakdown"]["Low"] == 1
    assert score_result["severity_breakdown"]["Informational"] == 1


def test_normalized_findings_deduplication_via_fingerprint():
    """
    Duplicate scanner findings normalized with matching fingerprints
    must deduplicate correctly in calculate_security_score.
    """
    duplicate_batch = [
        {"name": "XSS Reflected", "affected_url": "https://example.com/search", "severity": "High"},
        {"alert": "XSS Reflected", "url": "https://example.com/search", "risk": "High"},
    ]

    normalized = normalize_findings(duplicate_batch)
    assert len(normalized) == 2
    # Both normalized items should have matching fingerprint hashes
    assert normalized[0]["fingerprint_hash"] == normalized[1]["fingerprint_hash"]

    # Deduplication in scoring engine should count it once (-10 deduction -> score 90)
    score_result = calculate_security_score(normalized)
    assert score_result["final_score"] == 90
    assert score_result["total_findings"] == 1
    assert score_result["severity_breakdown"]["High"] == 1
