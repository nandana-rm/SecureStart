from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field


class ReconRunRequest(BaseModel):
    max_depth: int = Field(default=2, ge=1, le=3, description="Maximum crawl link depth")
    max_pages: int = Field(default=25, ge=1, le=50, description="Maximum internal pages to crawl")
    use_playwright: bool = Field(default=True, description="Use Playwright headless browser when available")


class ReconSummary(BaseModel):
    pages_count: int = 0
    endpoints_count: int = 0
    forms_count: int = 0
    inputs_count: int = 0
    technologies_count: int = 0
    dns_records_count: int = 0


class AttackSurfaceMapResponse(BaseModel):
    website_id: str
    domain: Optional[str] = None
    url: Optional[str] = None
    last_mapped_at: Optional[str] = None
    crawler_engine: Optional[str] = None
    summary: ReconSummary
    pages: List[Dict[str, Any]] = []
    endpoints: List[Dict[str, Any]] = []
    forms: List[Dict[str, Any]] = []
    technologies: List[Dict[str, Any]] = []
    baseline_headers: Dict[str, str] = {}
    dns_records: List[Dict[str, Any]] = []
    tls_metadata: Dict[str, Any] = {}
