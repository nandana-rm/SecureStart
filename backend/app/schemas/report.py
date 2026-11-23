from datetime import datetime
from pydantic import BaseModel, ConfigDict


class ReportResponse(BaseModel):
    report_id: str
    scan_id: str
    file_path: str
    generated_at: datetime

    model_config = ConfigDict(from_attributes=True)
