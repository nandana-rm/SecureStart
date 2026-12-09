from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.websites import router as websites_router
from app.api.v1.scans import router as scans_router
from app.api.v1.admin import router as admin_router
from app.api.v1.reports import router as reports_router
from app.module1.recon_router import router as recon_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(websites_router)
api_router.include_router(recon_router)
api_router.include_router(scans_router)
api_router.include_router(admin_router)
api_router.include_router(reports_router)
