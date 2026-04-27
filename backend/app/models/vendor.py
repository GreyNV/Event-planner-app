import uuid
from datetime import datetime
from sqlalchemy import String, Text, Boolean, DateTime, ForeignKey, ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base


class Vendor(Base):
    __tablename__ = "vendors"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    category_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("vendor_categories.id"))

    # Identity
    business_name: Mapped[str] = mapped_column(String(255), nullable=False)
    contact_name: Mapped[str | None] = mapped_column(String(255))
    email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(50))
    website: Mapped[str | None] = mapped_column(String(255))

    # Location
    address: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(50))
    serves_regions: Mapped[list[str] | None] = mapped_column(ARRAY(String))

    # Kosher compliance
    kosher_certified: Mapped[bool | None] = mapped_column(Boolean)
    kashrus_authority: Mapped[str | None] = mapped_column(String(100))
    kashrus_certificate_url: Mapped[str | None] = mapped_column(Text)
    chalav_yisrael: Mapped[bool | None] = mapped_column(Boolean)
    pas_yisrael: Mapped[bool | None] = mapped_column(Boolean)
    glatt: Mapped[bool | None] = mapped_column(Boolean)

    # Venue compliance
    mechitza_available: Mapped[bool | None] = mapped_column(Boolean)
    mechitza_type: Mapped[str | None] = mapped_column(String(50))
    separate_entrances: Mapped[bool | None] = mapped_column(Boolean)
    shabbat_elevator: Mapped[bool | None] = mapped_column(Boolean)
    eruv_coverage: Mapped[bool | None] = mapped_column(Boolean)

    # Music-specific
    jewish_repertoire: Mapped[bool | None] = mapped_column(Boolean)
    shomer_shabbat: Mapped[bool | None] = mapped_column(Boolean)

    # Photography-specific
    female_photographer_available: Mapped[bool | None] = mapped_column(Boolean)

    # Kashrus verification (v2)
    kashrus_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    kashrus_verified_by: Mapped[str | None] = mapped_column(String(100))
    kashrus_verified_at: Mapped[datetime | None] = mapped_column(DateTime)
    kashrus_verification_status: Mapped[str | None] = mapped_column(String(50))

    notes: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Scraper metadata (added migration 002)
    # source: 'google_places' | 'yelp' | 'theknot' | 'weddingwire' | 'jewish_dir' | 'manual'
    source: Mapped[str | None] = mapped_column(String(50), nullable=True)
    scrape_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    category = relationship("VendorCategory", back_populates="vendors")
    outreach_requests = relationship("OutreachRequest", back_populates="vendor")
    responses = relationship("VendorResponse", back_populates="vendor")
    selections = relationship("EventVendorSelection", back_populates="vendor")
