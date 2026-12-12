from fastapi import APIRouter

from app.module2.zap_scanner import check_zap_health

router = APIRouter(prefix="/module2", tags=["Module 2 - Scanning & Scoring"])


@router.get("/status")
def module2_status():
    return {
        "module": "Module 2 - Automated Security Scanning & Risk Scoring Engine",
        "owner": "Viya Pinto",
        "status": "ready",
    }


@router.get("/zap-health")
def zap_health_check():
    """
    Verifies connectivity and API key authentication with the OWASP ZAP daemon.
    """
    health = check_zap_health()
    return {
        "status": "connected" if health["available"] else "unavailable",
        "available": health["available"],
        "version": health["version"],
        "zap_url": health["zap_url"],
        "error": health["error"],
    }
