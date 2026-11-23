from fastapi import APIRouter

router = APIRouter(prefix="/module2", tags=["Module 2 - Scanning & Scoring"])


@router.get("/status")
def module2_status():
    return {
        "module": "Module 2 - Automated Security Scanning & Risk Scoring Engine",
        "owner": "Viya Pinto",
        "status": "ready"
    }
