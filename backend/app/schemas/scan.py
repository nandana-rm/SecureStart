from datetime import datetime
from typing import Optional, List, Dict
from pydantic import BaseModel, ConfigDict
from app.schemas.vulnerability import VulnerabilityResponse


class ScanTriggerRequest(BaseModel):
    website_id: str


class ScanResponse(BaseModel):
    scan_id: str
    website_id: str
    status: str
    security_score: Optional[int] = None
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ScanDetailResponse(ScanResponse):
    vulnerabilities: List[VulnerabilityResponse] = []
    severity_breakdown: Dict[str, int] = {}
    score_rating: Optional[str] = None  # "Good", "Needs Attention", "At Risk"

    model_config = ConfigDict(from_attributes=True)
