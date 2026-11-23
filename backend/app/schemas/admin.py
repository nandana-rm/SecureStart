from datetime import datetime
from typing import Optional, Dict, Any
from pydantic import BaseModel, ConfigDict


class AdminStatsResponse(BaseModel):
    total_users: int
    total_verified_websites: int
    total_scans_run: int


class UserStatusUpdate(BaseModel):
    is_active: bool


class AuditLogResponse(BaseModel):
    log_id: str
    user_id: Optional[str] = None
    action: str
    details: Optional[Dict[str, Any]] = None
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)
