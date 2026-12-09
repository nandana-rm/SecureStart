from datetime import datetime
from typing import Optional, List, Dict
from pydantic import BaseModel, ConfigDict
from app.schemas.vulnerability import VulnerabilityResponse


class ScanTriggerRequest(BaseModel):
    website_id: Optional[str] = None
    target_url: Optional[str] = None


class ScanResponse(BaseModel):
    scan_id: str
    website_id: str
    status: str
    security_score: Optional[int] = None
    error_message: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    domain: Optional[str] = None
    url: Optional[str] = None
    score_rating: Optional[str] = None
    discovered_url_count: int = 0
    discovered_urls: List[str] = []
    total_vulnerability_count: int = 0
    total_vulns: int = 0
    severity_breakdown: Dict[str, int] = {}

    model_config = ConfigDict(from_attributes=True)


class ScanDetailResponse(ScanResponse):
    vulnerabilities: List[VulnerabilityResponse] = []

    model_config = ConfigDict(from_attributes=True)
