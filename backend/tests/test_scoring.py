"""
Unit Tests for Module 2 Risk Scoring & Posture Rating Engine
Owner: Viya Pinto

Validates the deterministic scoring model, PRD severity deductions,
posture rating thresholds, duplicate detection priority, and edge cases.
"""

import pytest
from app.module2.scoring import (
    calculate_security_score,
    compute_posture_rating,
    SEVERITY_DEDUCTIONS,
)


class MockVulnerability:
    """Mock object simulating SQLAlchemy model or Pydantic instance."""

    def __init__(
        self,
        name: str,
        affected_url: str,
        severity: str,
        category: str = "A05:Security Misconfiguration",
        fingerprint_hash: str = None,
        vuln_id: str = None,
    ):
        self.name = name
        self.affected_url = affected_url
        self.severity = severity
        self.category = category
        self.fingerprint_hash = fingerprint_hash
        self.vuln_id = vuln_id


# ==============================================================================
# 1. Baseline & Empty Input Tests
# ==============================================================================

def test_empty_findings_list_returns_perfect_score():
    """A website with zero findings must receive a baseline score of 100 (Good)."""
    result = calculate_security_score([])
    assert result["final_score"] == 100
    assert result["rating"] == "Good"
    assert result["total_findings"] == 0
    assert result["total_deductions"] == 0
    assert result["deduction_details"] == []
    assert result["severity_breakdown"] == {
        "Critical": 0,
        "High": 0,
        "Medium": 0,
        "Low": 0,
        "Informational": 0,
    }


def test_none_input_handled_safely():
    """Passing None instead of a list must default cleanly without exception."""
    result = calculate_security_score(None)
    assert result["final_score"] == 100
    assert result["rating"] == "Good"
    assert result["total_findings"] == 0
    assert result["total_deductions"] == 0


def test_list_with_none_elements_skipped():
    """None elements inside the list must be safely skipped."""
    findings = [
        None,
        {"name": "Missing CSP", "affected_url": "https://test.com", "severity": "Medium"},
        None,
    ]
    result = calculate_security_score(findings)
    assert result["final_score"] == 95
    assert result["total_findings"] == 1


# ==============================================================================
# 2. Individual PRD Severity Deductions
# ==============================================================================

@pytest.mark.parametrize(
    "severity_input,expected_deduction,expected_score",
    [
        ("Critical", 20, 80),
        ("High", 10, 90),
        ("Medium", 5, 95),
        ("Low", 2, 98),
        ("Informational", 0, 100),
    ],
)
def test_individual_severity_deductions(severity_input, expected_deduction, expected_score):
    """Verifies that each severity level applies exact PRD point deductions."""
    findings = [
        {
            "name": f"Test {severity_input}",
            "affected_url": "https://example.com/test",
            "severity": severity_input,
            "category": "Test Category",
        }
    ]
    result = calculate_security_score(findings)
    assert result["total_deductions"] == expected_deduction
    assert result["final_score"] == expected_score
    assert result["total_findings"] == 1


# ==============================================================================
# 3. Posture Rating Thresholds & Boundaries
# ==============================================================================

def test_rating_boundary_80_is_good():
    """Score exactly at 80 must be classified as 'Good'."""
    # 1 Critical (-20) -> Score = 80
    findings = [{"name": "Env Leak", "affected_url": "https://test.com/.env", "severity": "Critical"}]
    result = calculate_security_score(findings)
    assert result["final_score"] == 80
    assert result["rating"] == "Good"


def test_rating_boundary_79_is_needs_attention():
    """Score below 80 (e.g. 78) must transition to 'Needs Attention'."""
    # 1 Critical (-20) + 1 Low (-2) -> Score = 78
    findings = [
        {"name": "Env Leak", "affected_url": "https://test.com/.env", "severity": "Critical"},
        {"name": "Server Banner", "affected_url": "https://test.com/", "severity": "Low"},
    ]
    result = calculate_security_score(findings)
    assert result["final_score"] == 78
    assert result["rating"] == "Needs Attention"


def test_rating_boundary_50_is_needs_attention():
    """Score exactly at 50 must be classified as 'Needs Attention'."""
    # 2 Criticals (-40) + 1 High (-10) -> Score = 50
    findings = [
        {"name": "Crit 1", "affected_url": "https://test.com/1", "severity": "Critical"},
        {"name": "Crit 2", "affected_url": "https://test.com/2", "severity": "Critical"},
        {"name": "High 1", "affected_url": "https://test.com/3", "severity": "High"},
    ]
    result = calculate_security_score(findings)
    assert result["final_score"] == 50
    assert result["rating"] == "Needs Attention"


def test_rating_boundary_48_is_at_risk():
    """Score below 50 (e.g. 48) must transition to 'At Risk'."""
    # 2 Criticals (-40) + 1 High (-10) + 1 Low (-2) -> Score = 48
    findings = [
        {"name": "Crit 1", "affected_url": "https://test.com/1", "severity": "Critical"},
        {"name": "Crit 2", "affected_url": "https://test.com/2", "severity": "Critical"},
        {"name": "High 1", "affected_url": "https://test.com/3", "severity": "High"},
        {"name": "Low 1", "affected_url": "https://test.com/4", "severity": "Low"},
    ]
    result = calculate_security_score(findings)
    assert result["final_score"] == 48
    assert result["rating"] == "At Risk"


# ==============================================================================
# 4. Cumulative Calculation & Floor Clamping at 0
# ==============================================================================

def test_cumulative_scoring_scenario():
    """Realistic multi-finding assessment scenario."""
    # 1 Critical (-20), 1 High (-10), 2 Mediums (-10), 1 Low (-2), 1 Info (0)
    # Total deduction: 42 -> Final Score: 58 (Needs Attention)
    findings = [
        {"name": "Exposed .env", "affected_url": "https://shop.com/.env", "severity": "Critical"},
        {"name": "No HTTPS Redirect", "affected_url": "http://shop.com", "severity": "High"},
        {"name": "Missing CSP", "affected_url": "https://shop.com", "severity": "Medium"},
        {"name": "SSL Expiring", "affected_url": "https://shop.com:443", "severity": "Medium"},
        {"name": "Server Info Leak", "affected_url": "https://shop.com", "severity": "Low"},
        {"name": "WordPress Detected", "affected_url": "https://shop.com", "severity": "Informational"},
    ]
    result = calculate_security_score(findings)
    assert result["total_findings"] == 6
    assert result["total_deductions"] == 42
    assert result["final_score"] == 58
    assert result["rating"] == "Needs Attention"
    assert result["severity_breakdown"]["Critical"] == 1
    assert result["severity_breakdown"]["High"] == 1
    assert result["severity_breakdown"]["Medium"] == 2
    assert result["severity_breakdown"]["Low"] == 1
    assert result["severity_breakdown"]["Informational"] == 1


def test_score_floor_strictly_clamped_at_zero():
    """Scores that would drop below zero must be strictly floored at 0."""
    # 6 Criticals = 6 * 20 = 120 deductions -> Final Score must be 0, not -20.
    findings = [
        {"name": f"Critical Vulnerability {i}", "affected_url": f"https://shop.com/{i}", "severity": "Critical"}
        for i in range(6)
    ]
    result = calculate_security_score(findings)
    assert result["total_findings"] == 6
    assert result["total_deductions"] == 120
    assert result["final_score"] == 0
    assert result["rating"] == "At Risk"


# ==============================================================================
# 5. Duplicate Detection Priority Tests
# ==============================================================================

def test_deduplication_priority_1_fingerprint_hash():
    """Duplicate items sharing the same fingerprint_hash must only be counted once."""
    findings = [
        {
            "name": "Missing CSP (Scan 1)",
            "affected_url": "https://shop.com/",
            "severity": "Medium",
            "fingerprint_hash": "hash-abc-123",
        },
        {
            "name": "Missing CSP (Scan 2 re-spider)",
            "affected_url": "https://shop.com/",
            "severity": "Medium",
            "fingerprint_hash": "hash-abc-123",
        },
    ]
    result = calculate_security_score(findings)
    assert result["total_findings"] == 1
    assert result["total_deductions"] == 5
    assert result["final_score"] == 95


def test_deduplication_priority_2_vuln_id():
    """When fingerprint_hash is absent, vuln_id must be used for deduplication."""
    findings = [
        {
            "name": "Exposed Backup",
            "affected_url": "https://shop.com/backup.zip",
            "severity": "Critical",
            "vuln_id": "vuln-999",
        },
        {
            "name": "Exposed Backup Duplicate",
            "affected_url": "https://shop.com/backup.zip",
            "severity": "Critical",
            "vuln_id": "vuln-999",
        },
    ]
    result = calculate_security_score(findings)
    assert result["total_findings"] == 1
    assert result["total_deductions"] == 20
    assert result["final_score"] == 80


def test_deduplication_priority_3_composite_key():
    """When both fingerprint and vuln_id are absent, composite key (name, url, category) deduplicates."""
    findings = [
        {
            "name": "Cookie Without HttpOnly",
            "affected_url": "https://shop.com/login",
            "category": "A07:Identification and Authentication Failures",
            "severity": "High",
        },
        {
            "name": "Cookie Without HttpOnly",
            "affected_url": "https://shop.com/login",
            "category": "A07:Identification and Authentication Failures",
            "severity": "High",
        },
    ]
    result = calculate_security_score(findings)
    assert result["total_findings"] == 1
    assert result["total_deductions"] == 10
    assert result["final_score"] == 90


def test_different_findings_are_not_deduplicated():
    """Different URLs or finding names must be preserved as distinct issues."""
    findings = [
        {"name": "Missing CSP", "affected_url": "https://shop.com/home", "severity": "Medium"},
        {"name": "Missing CSP", "affected_url": "https://shop.com/checkout", "severity": "Medium"},
    ]
    result = calculate_security_score(findings)
    assert result["total_findings"] == 2
    assert result["total_deductions"] == 10
    assert result["final_score"] == 90


# ==============================================================================
# 6. Invalid & Unknown Severities Handling
# ==============================================================================

def test_invalid_and_unknown_severity_handling():
    """
    Invalid or unknown severities:
    - Receive 0 point deduction.
    - Are included in total_findings.
    - Are NOT silently converted to Informational.
    - Are recorded under their own category in severity_breakdown.
    """
    findings = [
        {"name": "Custom Check Alert", "affected_url": "https://shop.com", "severity": "Unknown_Tier"},
        {"name": "Unspecified Severity", "affected_url": "https://shop.com/2", "severity": None},
        {"name": "Valid High", "affected_url": "https://shop.com/3", "severity": "High"},
    ]
    result = calculate_security_score(findings)
    assert result["total_findings"] == 3
    assert result["total_deductions"] == 10  # Only Valid High deducts
    assert result["final_score"] == 90

    # Informational count remains 0 because neither was classified as Informational
    assert result["severity_breakdown"]["Informational"] == 0
    assert result["severity_breakdown"]["High"] == 1
    assert result["severity_breakdown"]["Unknown_Tier"] == 1
    assert result["severity_breakdown"]["Unknown"] == 1


def test_case_insensitive_severity_strings():
    """Severities with inconsistent casing must resolve correctly."""
    findings = [
        {"name": "Issue 1", "affected_url": "https://shop.com/1", "severity": "cRiTiCaL"},
        {"name": "Issue 2", "affected_url": "https://shop.com/2", "severity": "HIGH"},
        {"name": "Issue 3", "affected_url": "https://shop.com/3", "severity": "medium"},
    ]
    result = calculate_security_score(findings)
    # Deductions: 20 + 10 + 5 = 35 -> Score: 65
    assert result["total_deductions"] == 35
    assert result["final_score"] == 65
    assert result["severity_breakdown"]["Critical"] == 1
    assert result["severity_breakdown"]["High"] == 1
    assert result["severity_breakdown"]["Medium"] == 1


# ==============================================================================
# 7. Support for Object Instances & Deduction Details Audit
# ==============================================================================

def test_object_instances_support():
    """The engine must accept class instances (simulating SQLAlchemy/Pydantic models)."""
    obj1 = MockVulnerability(name="Git Exposed", affected_url="https://shop.com/.git", severity="Critical")
    obj2 = MockVulnerability(name="HSTS Missing", affected_url="https://shop.com", severity="Medium")

    result = calculate_security_score([obj1, obj2])
    assert result["total_findings"] == 2
    assert result["total_deductions"] == 25
    assert result["final_score"] == 75
    assert result["rating"] == "Needs Attention"


def test_deduction_details_structure():
    """Audit details list must accurately record finding names, URLs, and deductions."""
    findings = [
        {"name": "Exposed Secret", "affected_url": "https://shop.com/.env", "severity": "Critical"},
        {"name": "Cookie Flag Missing", "affected_url": "https://shop.com/login", "severity": "Low"},
    ]
    result = calculate_security_score(findings)
    details = result["deduction_details"]
    assert len(details) == 2
    assert details[0] == {
        "finding_name": "Exposed Secret",
        "affected_url": "https://shop.com/.env",
        "severity": "Critical",
        "deduction": 20,
    }
    assert details[1] == {
        "finding_name": "Cookie Flag Missing",
        "affected_url": "https://shop.com/login",
        "severity": "Low",
        "deduction": 2,
    }
