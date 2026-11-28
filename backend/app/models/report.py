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
    developer_instructions = Column(Text, nullable=True)  # Concise copyable developer sheet
    priority = Column(Integer, default=2, nullable=False)  # 1 = Immediate, 2 = Soon, 3 = Best Practice
    generated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    vulnerability = relationship("Vulnerability", back_populates="recommendation")


class RemediationRecord(Base):
    __tablename__ = "remediation_records"

    rem_id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    website_id = Column(String(36), ForeignKey("websites.website_id", ondelete="CASCADE"), nullable=False, index=True)
    fingerprint_hash = Column(String(64), nullable=False, index=True)  # Unique issue fingerprint for cross-scan tracking
    vuln_name = Column(String(255), nullable=False)
    severity = Column(String(50), nullable=False, index=True)

    # Decoupled Manual vs Technical Statuses (PRD F-3.2 / SRS Module 7)
    manual_status = Column(String(50), default="Pending", nullable=False, index=True)  # "Pending", "In Progress", "Ready for Verification"
    verified_status = Column(String(50), default="Unverified", nullable=False, index=True)  # "Unverified", "Still Detected", "Verified Resolved"

    # Cross-Scan Status Progression Tracking
    previous_scan_status = Column(String(50), nullable=True)  # Status in previous scan
    latest_scan_status = Column(String(50), nullable=True)    # Status in latest scan

    assigned_priority = Column(Integer, default=2, nullable=False)  # 1 = Immediate, 2 = Soon, 3 = Best Practice
    developer_notes = Column(Text, nullable=True)

    # Timestamps for tracking improvement over time
    first_detected_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    last_checked_at = Column(DateTime(timezone=True), nullable=True)
    verified_resolved_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    website = relationship("Website", back_populates="remediation_records")


class Report(Base):
    __tablename__ = "reports"

    report_id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    scan_id = Column(String(36), ForeignKey("scans.scan_id", ondelete="CASCADE"), nullable=False, index=True)
    website_id = Column(String(36), ForeignKey("websites.website_id", ondelete="CASCADE"), nullable=True, index=True)
    file_path = Column(String(500), nullable=False)
    file_name = Column(String(255), nullable=True)
    file_size_bytes = Column(Integer, nullable=True)
    generated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    scan = relationship("Scan", back_populates="reports")
    website = relationship("Website", back_populates="reports")
