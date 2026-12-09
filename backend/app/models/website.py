from sqlalchemy import Column, String, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import generate_uuid, TimestampMixin


class Website(Base, TimestampMixin):
    __tablename__ = "websites"

    website_id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    user_id = Column(String(36), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True)
    url = Column(String(500), nullable=False)
    domain = Column(String(255), nullable=False, index=True)
    verification_token = Column(String(100), nullable=False, index=True)
    verification_method = Column(String(50), nullable=True)  # "dns_txt", "html_file"
    is_verified = Column(Boolean, default=False, nullable=False, index=True)

    # Relationships
    user = relationship("User", back_populates="websites")
    scans = relationship("Scan", back_populates="website", cascade="all, delete-orphan")
    reports = relationship("Report", back_populates="website", cascade="all, delete-orphan")
    remediation_records = relationship("RemediationRecord", back_populates="website", cascade="all, delete-orphan")
    attack_surface_assets = relationship("AttackSurfaceAsset", back_populates="website", cascade="all, delete-orphan")
