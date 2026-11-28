"""
Module 2: Risk Scoring & Posture Rating Engine
Owner: Viya Pinto

This module implements the deterministic security scoring and posture rating
algorithm for SecureStart as defined in the Product Requirements Document (PRD).

Scoring Model:
- Baseline Score: 100
- Severity Deductions:
    * Critical:      -20 points
    * High:          -10 points
    * Medium:        -5 points
    * Low:           -2 points
    * Informational:  0 points
- Rating Categories:
    * 80 - 100: Good
    * 50 - 79:  Needs Attention
    * 0 - 49:   At Risk
- Score Floor: Clamped at 0 (cannot drop below 0).
"""

from typing import Any, Dict, List, Optional, Tuple, Union


# Standard PRD severity deductions
SEVERITY_DEDUCTIONS: Dict[str, int] = {
    "critical": 20,
    "high": 10,
    "medium": 5,
    "low": 2,
    "informational": 0,
}

# Standard display names
SEVERITY_CANONICAL_NAMES: Dict[str, str] = {
    "critical": "Critical",
    "high": "High",
    "medium": "Medium",
    "low": "Low",
    "informational": "Informational",
}


def _extract_field(item: Any, field_name: str, default: Any = None) -> Any:
    """Helper to extract a field from either a dict or an object instance."""
    if isinstance(item, dict):
        return item.get(field_name, default)
    return getattr(item, field_name, default)


def compute_posture_rating(score: int) -> str:
    """
    Classifies a numerical security score into qualitative posture rating bands.

    Categories:
    - 80 - 100: Good
    - 50 - 79:  Needs Attention
    - 0 - 49:   At Risk
    """
    if score >= 80:
        return "Good"
    elif score >= 50:
        return "Needs Attention"
    else:
        return "At Risk"


def _build_deduplication_key(item: Any) -> Union[str, Tuple[str, str, str]]:
    """
    Constructs a deduplication key using the priority order:
    1. fingerprint_hash (if present and non-empty)
    2. vuln_id (if present and non-empty)
    3. Composite key: (name, affected_url, category)
    """
    fingerprint = _extract_field(item, "fingerprint_hash")
    if fingerprint is not None and str(fingerprint).strip():
        return f"fp:{str(fingerprint).strip()}"

    vuln_id = _extract_field(item, "vuln_id")
    if vuln_id is not None and str(vuln_id).strip():
        return f"vid:{str(vuln_id).strip()}"

    name = str(_extract_field(item, "name", "") or "").strip().lower()
    url = str(_extract_field(item, "affected_url", "") or "").strip().lower()
    category = str(_extract_field(item, "category", "") or "").strip().lower()
    return ("composite", name, url, category)


def calculate_security_score(
    findings: Optional[List[Union[Dict[str, Any], Any]]]
) -> Dict[str, Any]:
    """
    Calculates the dynamic weighted security score (0-100) from a collection of findings.

    Rules:
    - Base score is 100.
    - Each unique finding deducts points based on severity:
        Critical (-20), High (-10), Medium (-5), Low (-2), Informational (0).
    - Deduplicates findings using fingerprint_hash -> vuln_id -> (name, affected_url, category).
    - Invalid or unknown severities deduct 0 points, but are counted in total_findings
      and tracked under their respective label without being treated as Informational.
    - Final score is floored at 0.
    - Computes posture rating: 'Good' (80-100), 'Needs Attention' (50-79), 'At Risk' (0-49).

    Args:
        findings: List of finding dictionaries or model instances.

    Returns:
        Structured result dict with score, rating, breakdown, and audit details.
    """
    if findings is None:
        findings = []

    # Initialize standard severity breakdown
    severity_breakdown: Dict[str, int] = {
        "Critical": 0,
        "High": 0,
        "Medium": 0,
        "Low": 0,
        "Informational": 0,
    }

    seen_keys = set()
    deduction_details: List[Dict[str, Any]] = []
    total_deductions = 0
    unique_findings_count = 0

    for item in findings:
        if item is None:
            continue

        # 1. Deduplication check
        dedup_key = _build_deduplication_key(item)
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)
        unique_findings_count += 1

        # 2. Extract metadata
        raw_name = _extract_field(item, "name", "Unnamed Vulnerability")
        raw_url = _extract_field(item, "affected_url", "N/A")
        raw_severity = _extract_field(item, "severity", None)

        # 3. Normalize severity and apply deduction
        norm_severity_key = (
            str(raw_severity).strip().lower() if raw_severity is not None else ""
        )

        if norm_severity_key in SEVERITY_DEDUCTIONS:
            canonical_severity = SEVERITY_CANONICAL_NAMES[norm_severity_key]
            deduction = SEVERITY_DEDUCTIONS[norm_severity_key]
            severity_breakdown[canonical_severity] += 1
        else:
            # Invalid or unknown severity: 0 deduction, but kept distinct from Informational
            if raw_severity is not None and str(raw_severity).strip():
                canonical_severity = str(raw_severity).strip().title()
            else:
                canonical_severity = "Unknown"

            deduction = 0
            severity_breakdown[canonical_severity] = (
                severity_breakdown.get(canonical_severity, 0) + 1
            )

        total_deductions += deduction

        deduction_details.append(
            {
                "finding_name": str(raw_name),
                "affected_url": str(raw_url),
                "severity": canonical_severity,
                "deduction": deduction,
            }
        )

    # 4. Final score calculation with lower floor bound at 0
    final_score = max(0, 100 - total_deductions)
    rating = compute_posture_rating(final_score)

    return {
        "final_score": final_score,
        "rating": rating,
        "total_findings": unique_findings_count,
        "severity_breakdown": severity_breakdown,
        "total_deductions": total_deductions,
        "deduction_details": deduction_details,
    }
