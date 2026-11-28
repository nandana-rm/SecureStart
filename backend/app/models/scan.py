from sqlalchemy import Column, String, Integer, Text, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base
from app.models.base import generate_uuid, TimestampMixin


class Scan(Base, TimestampMixin):
    __tablename__ = "scans"

    scan_id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    website_id = Column(String(36), ForeignKey("websites.website_id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(50), default="QUEUED", nullable=False, index=True)  # QUEUED, RUNNING, COMPLETED, FAILED
    security_score = Column(Integer, nullable=True)  # 0 to 100
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    website = relationship("Website", back_populates="scans")
    vulnerabilities = relationship("Vulnerability", back_populates="scan", cascade="all, delete-orphan")
    reports = relationship("Report", back_populates="scan", cascade="all, delete-orphan")


class Vulnerability(Base, TimestampMixin):
    __tablename__ = "vulnerabilities"

    vuln_id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    scan_id = Column(String(36), ForeignKey("scans.scan_id", ondelete="CASCADE"), nullable=False, index=True)
    fingerprint_hash = Column(String(64), nullable=True, index=True)  # Deterministic issue fingerprint
    name = Column(String(255), nullable=False)
    category = Column(String(255), nullable=False)  # OWASP category
    severity = Column(String(50), nullable=False, index=True)  # Critical, High, Medium, Low, Informational
    source = Column(String(50), nullable=False)  # CUSTOM, ZAP
    affected_url = Column(String(1000), nullable=False)
    description = Column(Text, nullable=True)
    evidence = Column(Text, nullable=True)

    # Relationships
    scan = relationship("Scan", back_populates="vulnerabilities")
    recommendation = relationship("Recommendation", back_populates="vulnerability", uselist=False, cascade="all, delete-orphan")
