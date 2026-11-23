"""
Module 2: Automated Security Scanning & Risk Scoring Engine
Owner: Viya Pinto
"""
from app.module2.router import router as module2_router
from app.module2.pipeline import enqueue_scan

__all__ = ["module2_router", "enqueue_scan"]
