"""
Module 2: Automated Security Scanning & Risk Scoring Engine
Owner: Viya Pinto
"""
from app.module2.router import router as module2_router
from app.module2.pipeline import enqueue_scan, run_security_scan
from app.module2.validator import validate_scan_target
from app.module2.zap_scanner import run_zap_passive_scan, check_zap_health, is_zap_available
from app.module2.deduplication import deduplicate_findings, build_deduplication_key
from app.module2.normalization import normalize_finding, normalize_findings

__all__ = [
    "module2_router",
    "enqueue_scan",
    "run_security_scan",
    "validate_scan_target",
    "run_zap_passive_scan",
    "check_zap_health",
    "is_zap_available",
    "deduplicate_findings",
    "build_deduplication_key",
    "normalize_finding",
    "normalize_findings",
]
