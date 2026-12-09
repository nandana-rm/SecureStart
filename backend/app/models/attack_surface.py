from sqlalchemy import Column, String, ForeignKey, DateTime, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base
from app.models.base import generate_uuid


class AttackSurfaceAsset(Base):
    """
    Stores discovered pages, endpoints, forms, inputs, technologies, and baseline
    HTTP/DNS/TLS metadata mapped by Module 1's Reconnaissance Engine prior to scanning.
    """
    __tablename__ = "attack_surface_assets"

    asset_id = Column(String(36), primary_key=True, default=generate_uuid, index=True)
    website_id = Column(
        String(36),
        ForeignKey("websites.website_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scan_id = Column(
        String(36),
        ForeignKey("scans.scan_id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    asset_type = Column(String(50), nullable=False, index=True)  # page, endpoint, form, input, technology, header, dns, tls
    path_or_name = Column(String(500), nullable=False)
    method = Column(String(20), nullable=True)  # GET, POST, PUT, etc.
    metadata_json = Column(JSON, nullable=True)
    discovered_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False, index=True)

    # Relationships
    website = relationship("Website", back_populates="attack_surface_assets")
