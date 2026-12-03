from fastapi import APIRouter
from app.module1.auth import router as supabase_auth_router

router = APIRouter(prefix="/module1", tags=["Module 1 - Platform Core & Auth"])
router.include_router(supabase_auth_router)


@router.get("/status")
def module1_status():
    return {
        "module": "Module 1 - Platform Core, Authentication, Verification & Reconnaissance Engine",
        "owner": "Anirudhh Kansara",
        "status": "ready"
    }
