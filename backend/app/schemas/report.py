from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict


class ReportResponse(BaseModel):
    report_id: str
    scan_id: str
    website_id: Optional[str] = None
    file_path: str
    file_name: Optional[str] = None
    file_size_bytes: Optional[int] = None
    generated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RemediateScanResponse(BaseModel):
    scan_id: str
    total_vulnerabilities: int
    generated: int
    ai_count: int
    fallback_count: int
    skipped: int


class RemediationRecordResponse(BaseModel):
    rem_id: str
    website_id: str
    fingerprint_hash: str
    vuln_name: str
    severity: str
    manual_status: str
    verified_status: str
    previous_scan_status: Optional[str] = None
    latest_scan_status: Optional[str] = None
    assigned_priority: int
    developer_notes: Optional[str] = None
    first_detected_at: datetime
    last_checked_at: Optional[datetime] = None
    verified_resolved_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class RemediationUpdateRequest(BaseModel):
    manual_status: Optional[Literal["Pending", "In Progress", "Ready for Verification"]] = None
    developer_notes: Optional[str] = None


class ReconcileResponse(BaseModel):
    scan_id: str
    website_id: str
    created: int
    still_detected: int
    verified_resolved: int
    total_tracked: int


class ScanTrendPoint(BaseModel):
    scan_id: str
    date: str
    security_score: Optional[int] = None
    critical_high_count: int


class ScanHistoryItem(BaseModel):
    scan_id: str
    date: datetime
    security_score: Optional[int] = None
    score_rating: Optional[str] = None
    severity_breakdown: Dict[str, int]
    total_vulnerabilities: int
    status: str
    report_available: bool
    report_id: Optional[str] = None


class ScanHistoryResponse(BaseModel):
    website_id: str
    domain: str
    url: str
    total_scans: int
    trend_data: List[ScanTrendPoint]
    history: List[ScanHistoryItem]
