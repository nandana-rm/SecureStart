"""
Module 3: AI Remediation Engine, Security Dashboard & PDF Reporting
Owner: Nandana Rajesh Menon
"""

from app.module3.ai_engine import (
    GeminiRemediationClient,
    RemediationOutput,
    StaticFallbackEngine,
    generate_recommendation_for_vulnerability,
    generate_recommendations,
)
from app.module3.pdf_generator import generate_scan_pdf_report
from app.module3.remediation_tracker import (
    reconcile_scan_remediations,
    resolve_vulnerability_fingerprint,
    update_remediation_record,
)
from app.module3.router import router as module3_router

__all__ = [
    "module3_router",
    "RemediationOutput",
    "StaticFallbackEngine",
    "GeminiRemediationClient",
    "generate_recommendation_for_vulnerability",
    "generate_recommendations",
    "reconcile_scan_remediations",
    "resolve_vulnerability_fingerprint",
    "update_remediation_record",
    "generate_scan_pdf_report",
]
