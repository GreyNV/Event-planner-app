import uuid
from datetime import datetime, date, time
from sqlalchemy import String, Text, DateTime, Date, Time, Boolean, Integer, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base


class Event(Base):
    __tablename__ = "events"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    client_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("clients.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"))

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    event_type: Mapped[str | None] = mapped_column(String(100))  # chuppah, tish, reception, sheva_brachot

    # Scheduling
    event_date: Mapped[date] = mapped_column(Date, nullable=False)
    start_time: Mapped[time | None] = mapped_column(Time)
    end_time: Mapped[time | None] = mapped_column(Time)
    is_motzei_shabbat: Mapped[bool] = mapped_column(Boolean, default=False)
    havdalah_buffer: Mapped[bool] = mapped_column(Boolean, default=False)

    # Restrictions
    during_sefirah: Mapped[bool] = mapped_column(Boolean, default=False)
    during_three_weeks: Mapped[bool] = mapped_column(Boolean, default=False)
    shabbat_blackout: Mapped[bool] = mapped_column(Boolean, default=False)

    # Location
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(50))

    # Details
    guest_count_approx: Mapped[int | None] = mapped_column(Integer)
    gender_separation: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(50), default="planning")

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    client = relationship("Client", back_populates="events")
    user = relationship("User", back_populates="events")
    outreach_requests = relationship("OutreachRequest", back_populates="event", cascade="all, delete-orphan")
    vendor_responses = relationship("VendorResponse", back_populates="event")
    vendor_selections = relationship("EventVendorSelection", back_populates="event")
    reports = relationship("ClientReport", back_populates="event")
