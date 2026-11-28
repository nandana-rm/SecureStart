"""
Module 2: Automated Security Scanning & Risk Scoring Engine
Owner: Viya Pinto
"""
from app.module2.router import router as module2_router
from app.module2.pipeline import enqueue_scan
from app.module2.deduplication import deduplicate_findings, build_deduplication_key
from app.module2.normalization import normalize_finding, normalize_findings
from app.module2.scoring import calculate_security_score, compute_posture_rating

__all__ = [
    "module2_router",
    "enqueue_scan",
    "deduplicate_findings",
    "build_deduplication_key",
    "normalize_finding",
    "normalize_findings",
    "calculate_security_score",
    "compute_posture_rating",
]
