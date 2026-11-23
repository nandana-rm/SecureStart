"""
Module 3: AI Remediation Engine, Security Dashboard & PDF Reporting
Owner: Nandana Rajesh Menon
"""
from app.module3.router import router as module3_router
from app.module3.ai_engine import generate_recommendations

__all__ = ["module3_router", "generate_recommendations"]
