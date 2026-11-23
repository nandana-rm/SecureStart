from fastapi import APIRouter

router = APIRouter(prefix="/module1", tags=["Module 1 - Platform Core & Auth"])


@router.get("/status")
def module1_status():
    return {
        "module": "Module 1 - Platform Core, Authentication & Admin Governance",
        "owner": "Anirudhh Kansara",
        "status": "ready"
    }
