import uuid
from datetime import datetime
from decimal import Decimal
from sqlalchemy import String, Text, DateTime, Boolean, Numeric, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base


class VendorResponse(Base):
    __tablename__ = "vendor_responses"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    outreach_request_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("outreach_requests.id"))
    vendor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("vendors.id"))
    event_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("events.id"))

    # Raw inbound
    raw_email_body: Mapped[str] = mapped_column(Text, nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    from_email: Mapped[str | None] = mapped_column(String(255))

    # Parsed (Claude-extracted)
    is_available: Mapped[bool | None] = mapped_column(Boolean)
    quoted_price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    price_type: Mapped[str | None] = mapped_column(String(50))  # per_head | flat | hourly | range
    price_min: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    price_max: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    conditions: Mapped[str | None] = mapped_column(Text)
    vendor_notes: Mapped[str | None] = mapped_column(Text)

    # Parsing metadata
    parsed_at: Mapped[datetime | None] = mapped_column(DateTime)
    parse_confidence: Mapped[str | None] = mapped_column(String(20))  # high | medium | low
    needs_human_review: Mapped[bool] = mapped_column(Boolean, default=False)
    review_reason: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    outreach_request = relationship("OutreachRequest", back_populates="responses")
    vendor = relationship("Vendor", back_populates="responses")
    event = relationship("Event", back_populates="vendor_responses")
    reviewer = relationship("User", foreign_keys=[reviewed_by])
    selections = relationship("EventVendorSelection", back_populates="vendor_response")
