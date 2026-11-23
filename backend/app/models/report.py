from sqlalchemy import Column, String, Integer, Text, ForeignKey, DateTime, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base
from app.models.base import generate_uuid, TimestampMixin


class Recommendation(Base):
    __tablename__ = "recommendations"

    rec_id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    vuln_id = Column(String(36), ForeignKey("vulnerabilities.vuln_id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    explanation = Column(Text, nullable=False)
    business_impact = Column(Text, nullable=False)
    remediation_steps = Column(JSON, nullable=False)  # Array of strings
    priority = Column(Integer, default=2, nullable=False)  # 1 = Immediate, 2 = Soon, 3 = Best Practice
    generated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    vulnerability = relationship("Vulnerability", back_populates="recommendation")


class Report(Base):
    __tablename__ = "reports"

    report_id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    scan_id = Column(String(36), ForeignKey("scans.scan_id", ondelete="CASCADE"), nullable=False, index=True)
    file_path = Column(String(500), nullable=False)
    generated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    scan = relationship("Scan", back_populates="reports")
