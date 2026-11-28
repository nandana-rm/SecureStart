"""
Unit Tests for Module 2 Vulnerability Deduplication Engine
Task: SCRUM-9 – Implement Vulnerability Deduplication
Developer: Viya Pinto

Validates the prioritized deduplication strategy:
1. fingerprint_hash (highest priority)
2. vuln_id (secondary fallback)
3. Composite key: (name, affected_url, category/severity) (final fallback)

Also validates first-occurrence retention (FIFO), distinct finding preservation,
missing fields, malformed inputs, mixed formats, and integration with scoring.
"""

import pytest
from app.module2.deduplication import build_deduplication_key, deduplicate_findings
from app.module2.normalization import normalize_findings
from app.module2.scoring import calculate_security_score


class MockFindingObject:
    """Mock object simulating ORM models or custom scanner finding class instances."""

    def __init__(
        self,
        name: str,
        affected_url: str,
        severity: str,
        category: str = "A05:Security Misconfiguration",
        vuln_id: str = None,
        fingerprint_hash: str = None,
        source: str = "CUSTOM",
    ):
        self.name = name
        self.affected_url = affected_url
        self.severity = severity
        self.category = category
        self.vuln_id = vuln_id
        self.fingerprint_hash = fingerprint_hash
        self.source = source


# ==============================================================================
# 1. Deduplication Priority Hierarchy Tests
# ==============================================================================


def test_deduplication_priority_1_fingerprint_hash():
    """
    Priority 1: When fingerprint_hash is present, findings with identical
    fingerprints must be deduplicated, even if names, urls, or vuln_ids differ.
    """
    findings = [
        {
            "name": "SQL Injection (Alert variant 1)",
            "affected_url": "https://example.com/api/users",
            "fingerprint_hash": "fp-sql-hash-001",
            "vuln_id": "vid-111",
            "severity": "Critical",
        },
        {
            "name": "SQL Injection (Alert variant 2 - different title)",
            "affected_url": "https://example.com/api/users/",
            "fingerprint_hash": "fp-sql-hash-001",
            "vuln_id": "vid-222",
            "severity": "Critical",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 1
    # First occurrence is retained
    assert deduped[0]["name"] == "SQL Injection (Alert variant 1)"
    assert deduped[0]["vuln_id"] == "vid-111"


def test_deduplication_priority_2_vuln_id_fallback():
    """
    Priority 2: When fingerprint_hash is absent, vuln_id, CVE, or pluginId must
    be used as the fallback deduplication identifier.
    """
    findings = [
        {
            "name": "Missing Content-Security-Policy",
            "affected_url": "https://example.com/",
            "vuln_id": "ZAP-10038",
            "severity": "Medium",
        },
        {
            "name": "CSP Header Not Set (Scan 2)",
            "affected_url": "https://example.com",
            "vuln_id": "ZAP-10038",
            "severity": "Medium",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 1
    assert deduped[0]["name"] == "Missing Content-Security-Policy"


def test_deduplication_priority_2_cve_identifier():
    """Priority 2: CVE identifiers are treated as unique vulnerability identifiers."""
    findings = [
        {
            "name": "Log4j Vulnerability",
            "affected_url": "https://example.com/app",
            "cve": "CVE-2021-44228",
            "severity": "Critical",
        },
        {
            "name": "Apache Log4j RCE (Duplicate Scan)",
            "affected_url": "https://example.com/app",
            "cve": "CVE-2021-44228",
            "severity": "Critical",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 1
    assert deduped[0]["cve"] == "CVE-2021-44228"


def test_cwe_alone_is_not_treated_as_unique_vulnerability_id():
    """
    CWE identifiers describe weakness classes (e.g. CWE-79 for XSS, CWE-89 for SQLi)
    and must NOT be treated as globally unique vulnerability instance IDs.
    Two distinct findings sharing the same CWE on different URLs must NOT be deduplicated.
    """
    findings = [
        {
            "name": "Cross-Site Scripting (Reflected)",
            "affected_url": "https://example.com/search?q=test",
            "cweid": "79",
            "severity": "High",
        },
        {
            "name": "Cross-Site Scripting (Stored)",
            "affected_url": "https://example.com/profile/comments",
            "cweid": "79",
            "severity": "High",
        },
    ]

    deduped = deduplicate_findings(findings)
    # Both distinct findings must be preserved despite sharing CWE-79
    assert len(deduped) == 2
    assert deduped[0]["affected_url"] == "https://example.com/search?q=test"
    assert deduped[1]["affected_url"] == "https://example.com/profile/comments"


def test_cwe_on_identical_endpoint_deduplicates_via_composite_key():
    """
    Two findings sharing the same CWE on the SAME affected URL and title
    must deduplicate under Priority 3 composite fallback.
    """
    findings = [
        {
            "name": "SQL Injection",
            "affected_url": "https://example.com/api/login",
            "cwe_id": "89",
            "severity": "Critical",
        },
        {
            "name": "SQL Injection",
            "affected_url": "https://example.com/api/login",
            "cwe_id": "89",
            "severity": "Critical",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 1
    assert deduped[0]["affected_url"] == "https://example.com/api/login"


def test_deduplication_priority_3_composite_key_fallback():
    """
    Priority 3: When neither fingerprint_hash nor vuln_id is present,
    the composite key (name, affected_url, category/severity) deduplicates.
    """
    findings = [
        {
            "name": "Strict-Transport-Security Header Missing",
            "affected_url": "https://example.com",
            "category": "A05:Security Misconfiguration",
            "severity": "Low",
        },
        {
            "name": "strict-transport-security header missing",
            "affected_url": "https://example.com/",
            "category": "a05:security misconfiguration",
            "severity": "Low",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 1
    assert deduped[0]["name"] == "Strict-Transport-Security Header Missing"


def test_deduplication_composite_key_severity_fallback_when_category_missing():
    """
    When category is missing or empty, the composite key uses severity
    to distinguish or deduplicate findings.
    """
    findings = [
        {
            "name": "Insecure TLS Cipher Suite",
            "affected_url": "https://example.com",
            "severity": "High",
        },
        {
            "name": "Insecure TLS Cipher Suite",
            "affected_url": "https://example.com",
            "severity": "High",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 1


# ==============================================================================
# 2. First Occurrence Retention (FIFO) Tests
# ==============================================================================


def test_retain_first_occurrence_of_duplicates():
    """Deduplication must strictly preserve the first occurrence of duplicate findings."""
    findings = [
        {"name": "XSS", "affected_url": "https://example.com", "vuln_id": "VID-01", "scan_order": 1},
        {"name": "XSS", "affected_url": "https://example.com", "vuln_id": "VID-01", "scan_order": 2},
        {"name": "XSS", "affected_url": "https://example.com", "vuln_id": "VID-01", "scan_order": 3},
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 1
    assert deduped[0]["scan_order"] == 1


def test_repeated_findings_in_large_batch():
    """Large batches containing repeated duplicates across multiple scans must reduce cleanly."""
    base_item = {
        "name": "Cookie Without SameSite",
        "affected_url": "https://example.com/login",
        "fingerprint_hash": "fp-cookie-samesite-1",
        "severity": "Low",
    }
    distinct_item = {
        "name": "Clickjacking X-Frame-Options",
        "affected_url": "https://example.com/login",
        "fingerprint_hash": "fp-clickjacking-2",
        "severity": "Medium",
    }

    # Interleave 10 duplicates of base_item and 5 of distinct_item
    batch = [base_item.copy() for _ in range(10)] + [distinct_item.copy() for _ in range(5)]
    deduped = deduplicate_findings(batch)

    assert len(deduped) == 2
    assert deduped[0]["fingerprint_hash"] == "fp-cookie-samesite-1"
    assert deduped[1]["fingerprint_hash"] == "fp-clickjacking-2"


# ==============================================================================
# 3. Preservation of Distinct Vulnerabilities
# ==============================================================================


def test_distinct_vulnerabilities_with_different_urls_preserved():
    """Findings with identical names but different URLs must remain distinct."""
    findings = [
        {"name": "Missing CSP", "affected_url": "https://example.com/home", "severity": "Medium"},
        {"name": "Missing CSP", "affected_url": "https://example.com/dashboard", "severity": "Medium"},
        {"name": "Missing CSP", "affected_url": "https://example.com/checkout", "severity": "Medium"},
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 3


def test_distinct_vulnerabilities_with_similar_names_preserved():
    """Findings with similar names targeting the same URL must remain distinct."""
    findings = [
        {
            "name": "SQL Injection in 'id' parameter",
            "affected_url": "https://example.com/api/query",
            "severity": "Critical",
        },
        {
            "name": "SQL Injection in 'search' parameter",
            "affected_url": "https://example.com/api/query",
            "severity": "Critical",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 2


def test_distinct_vulnerabilities_with_different_categories_preserved():
    """Findings with same name and URL but different categories must remain distinct."""
    findings = [
        {
            "name": "Improper Access Control",
            "affected_url": "https://example.com/api",
            "category": "A01:Broken Access Control",
            "severity": "High",
        },
        {
            "name": "Improper Access Control",
            "affected_url": "https://example.com/api",
            "category": "A05:Security Misconfiguration",
            "severity": "High",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 2


def test_distinct_vulnerabilities_with_different_vuln_ids_preserved():
    """Findings with different vuln_ids must remain distinct."""
    findings = [
        {"name": "Header Missing", "affected_url": "https://example.com", "vuln_id": "CWE-16"},
        {"name": "Header Missing", "affected_url": "https://example.com", "vuln_id": "CWE-693"},
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 2


# ==============================================================================
# 4. URL Path Normalization in Composite Deduplication
# ==============================================================================


def test_composite_key_url_path_trailing_slashes_normalized():
    """URLs differing only by a trailing slash must deduplicate under the composite key."""
    findings = [
        {
            "name": "Cross-Origin Resource Sharing Misconfiguration",
            "affected_url": "https://example.com/api",
            "category": "A05",
        },
        {
            "name": "Cross-Origin Resource Sharing Misconfiguration",
            "affected_url": "https://example.com/api/",
            "category": "A05",
        },
    ]

    deduped = deduplicate_findings(findings)
    assert len(deduped) == 1


def test_composite_key_url_query_parameters_preserved():
    """Trailing slash before query parameters must deduplicate, but distinct query params remain distinct."""
    # 1. Equivalent endpoints with/without trailing slash before query string
    equivalent = [
        {"name": "XSS", "affected_url": "https://example.com/search/?q=1", "severity": "High"},
        {"name": "XSS", "affected_url": "https://example.com/search?q=1", "severity": "High"},
    ]
    assert len(deduplicate_findings(equivalent)) == 1

    # 2. Distinct query parameters remain separate
    distinct = [
        {"name": "XSS", "affected_url": "https://example.com/search?q=1", "severity": "High"},
        {"name": "XSS", "affected_url": "https://example.com/search?q=2", "severity": "High"},
    ]
    assert len(deduplicate_findings(distinct)) == 2


# ==============================================================================
# 5. Missing Fields, Malformed Inputs & Primitives Safety
# ==============================================================================


def test_deduplicate_none_and_invalid_batch_inputs():
    """None, strings, single dictionaries, and non-iterable batch inputs return an empty list."""
    assert deduplicate_findings(None) == []
    assert deduplicate_findings("SQL Injection") == []
    assert deduplicate_findings(b"raw bytes") == []
    assert deduplicate_findings({"name": "SQLi", "severity": "High"}) == []
    assert deduplicate_findings(12345) == []


def test_deduplicate_skips_none_and_malformed_elements():
    """None elements, empty dictionaries, and raw primitive numbers in a list are safely skipped."""
    raw_list = [
        {"name": "Valid Finding 1", "affected_url": "https://example.com", "severity": "High"},
        None,
        {},
        12345,
        True,
        object(),
        {"name": "Valid Finding 2", "affected_url": "https://example.com", "severity": "Low"},
    ]

    deduped = deduplicate_findings(raw_list)
    assert len(deduped) == 2
    assert deduped[0]["name"] == "Valid Finding 1"
    assert deduped[1]["name"] == "Valid Finding 2"


def test_build_deduplication_key_safely_handles_edge_cases():
    """Direct verification of build_deduplication_key with edge-case inputs."""
    assert build_deduplication_key(None) is None
    assert build_deduplication_key(123) is None
    assert build_deduplication_key(True) is None
    assert build_deduplication_key({}) is None
    assert build_deduplication_key(object()) is None

    # Completely blank finding dict
    blank = {"name": "", "affected_url": "", "category": "", "severity": ""}
    assert build_deduplication_key(blank) is None


# ==============================================================================
# 6. Mixed Formats (Dicts, ZAP Alerts, Object Instances, Strings)
# ==============================================================================


def test_mixed_format_deduplication():
    """
    Deduplication handles heterogeneous scanner inputs:
    - Dict with 'vuln_id'
    - ZAP alert with 'pluginId'
    - Object model instance
    - String finding
    """
    mixed_batch = [
        # 1. Custom dict with vuln_id
        {
            "name": "Directory Browsing",
            "affected_url": "https://example.com/files",
            "vuln_id": "10072",
        },
        # 2. ZAP alert format with pluginId matching vuln_id 10072 -> DUPLICATE of #1
        {
            "alert": "Directory Browsing Alert",
            "url": "https://example.com/files/",
            "pluginId": "10072",
        },
        # 3. Object instance with unique vuln_id -> DISTINCT
        MockFindingObject(
            name="Remote Code Execution",
            affected_url="https://example.com/cmd",
            severity="Critical",
            vuln_id="CVE-2023-9999",
        ),
        # 4. String finding -> DISTINCT
        "Insecure Cookie Handling",
        # 5. Duplicate of string finding #4 -> DUPLICATE of #4
        "insecure cookie handling",
    ]

    deduped = deduplicate_findings(mixed_batch)
    assert len(deduped) == 3

    # Check that item 1 was retained and ZAP duplicate was dropped
    assert deduped[0]["name"] == "Directory Browsing"
    # Check that item 3 (object model) was retained
    assert deduped[1].name == "Remote Code Execution"
    # Check that item 4 (string) was retained once
    assert deduped[2] == "Insecure Cookie Handling"


# ==============================================================================
# 7. End-to-End Pipeline & Scoring Integration
# ==============================================================================


def test_deduplication_idempotency():
    """Running deduplication multiple times on the same dataset produces identical results."""
    findings = [
        {"name": "XSS", "affected_url": "https://example.com", "severity": "High"},
        {"name": "XSS", "affected_url": "https://example.com", "severity": "High"},
        {"name": "CSRF", "affected_url": "https://example.com", "severity": "Medium"},
    ]

    pass1 = deduplicate_findings(findings)
    pass2 = deduplicate_findings(pass1)
    assert pass1 == pass2
    assert len(pass2) == 2


def test_deduplication_integration_with_scoring_engine():
    """
    Findings deduplicated via deduplicate_findings feed into calculate_security_score
    and produce exact expected scores without duplicate penalties.
    """
    raw_findings = [
        # Critical: Remote Code Execution (-20)
        {"name": "RCE", "affected_url": "https://example.com", "severity": "Critical", "vuln_id": "V-01"},
        {"name": "RCE duplicate", "affected_url": "https://example.com", "severity": "Critical", "vuln_id": "V-01"},
        # High: SQL Injection (-10)
        {"name": "SQLi", "affected_url": "https://example.com", "severity": "High", "vuln_id": "V-02"},
        {"name": "SQLi duplicate", "affected_url": "https://example.com", "severity": "High", "vuln_id": "V-02"},
    ]

    # Pre-deduplicate
    deduped = deduplicate_findings(raw_findings)
    assert len(deduped) == 2

    # Score: 100 - (20 + 10) = 70 (Needs Attention)
    score_result = calculate_security_score(deduped)
    assert score_result["final_score"] == 70
    assert score_result["rating"] == "Needs Attention"
    assert score_result["total_findings"] == 2
    assert score_result["total_deductions"] == 30


def test_full_module2_pipeline_normalization_then_deduplication():
    """
    Validates end-to-end Module 2 pipeline:
    Raw scanner batch -> normalize_findings -> deduplicate_findings -> calculate_security_score
    """
    raw_scanner_batch = [
        # ZAP alert 1
        {"alert": "XSS Reflected", "url": "https://example.com/search", "risk": "High", "pluginId": "40012"},
        # Duplicate ZAP alert (re-spider)
        {"alert": "XSS Reflected", "url": "https://example.com/search/", "risk": "High", "pluginId": "40012"},
        # Custom scanner alert for the same XSS
        {"name": "XSS Reflected", "affected_url": "https://example.com/search", "severity": "High", "vuln_id": "40012"},
        # Distinct finding
        {"alert": "Missing Anti-Clickjacking Header", "url": "https://example.com", "risk": "Low", "pluginId": "10020"},
    ]

    # 1. Normalize
    normalized = normalize_findings(raw_scanner_batch)
    assert len(normalized) == 4

    # 2. Deduplicate
    unique = deduplicate_findings(normalized)
    assert len(unique) == 2

    # 3. Score: 100 - (High 10 + Low 2) = 88 (Good)
    score = calculate_security_score(unique)
    assert score["final_score"] == 88
    assert score["rating"] == "Good"
    assert score["total_findings"] == 2
    assert score["severity_breakdown"]["High"] == 1
    assert score["severity_breakdown"]["Low"] == 1
