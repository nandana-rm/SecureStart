from fastapi import APIRouter
from app.core.database import check_db_connection, get_sanitized_db_info

router = APIRouter(prefix="/module3", tags=["Module 3 - AI Remediation & Reports"])


@router.get("/status")
def module3_status():
    return {
        "module": "Module 3 - AI Remediation Engine & PDF Reporting",
        "owner": "Nandana Rajesh Menon",
        "status": "ready"
    }


@router.get("/db-health")
def database_health_check():
    """
    Health check endpoint for the shared Supabase PostgreSQL connection (SCRUM-27).
    Returns sanitized database metadata and ping status without exposing credentials.
    """
    is_healthy, message = check_db_connection()
    db_info = get_sanitized_db_info()
    return {
        "status": "healthy" if is_healthy else "unhealthy",
        "message": message,
        "database": db_info
    }
