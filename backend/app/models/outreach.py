import uuid
from datetime import datetime
from typing import Any
from sqlalchemy import String, Text, DateTime, Integer, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB
from app.core.database import Base


class OutreachRequest(Base):
    __tablename__ = "outreach_requests"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("events.id", ondelete="CASCADE"))
    vendor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("vendors.id"))

    # Email tracking
    email_sent_at: Mapped[datetime | None] = mapped_column(DateTime)
    email_message_id: Mapped[str | None] = mapped_column(String(255))
    email_subject: Mapped[str | None] = mapped_column(String(500))
    email_body: Mapped[str | None] = mapped_column(Text)

    # Status: pending | sent | responded | parsed | needs_review | unavailable | no_response
    status: Mapped[str] = mapped_column(String(50), default="pending")

    # Follow-up
    follow_up_sent_at: Mapped[datetime | None] = mapped_column(DateTime)
    follow_up_count: Mapped[int] = mapped_column(Integer, default=0)
    # Thread history: [{sent_at: ISO8601, subject: str, body: str}, ...] (added migration 002)
    follow_up_bodies: Mapped[list[Any]] = mapped_column(JSONB, nullable=False, default=list)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    event = relationship("Event", back_populates="outreach_requests")
    vendor = relationship("Vendor", back_populates="outreach_requests")
    responses = relationship("VendorResponse", back_populates="outreach_request")
