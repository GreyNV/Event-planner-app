import uuid
from datetime import datetime
from decimal import Decimal
from sqlalchemy import String, Text, DateTime, Numeric, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base


class Client(Base):
    __tablename__ = "clients"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"))
    # Client-portal login link: set to a client-role User's id to grant portal access (added migration 002)
    portal_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    # Couple details
    chosson_name: Mapped[str] = mapped_column(String(255), nullable=False)
    kallah_name: Mapped[str] = mapped_column(String(255), nullable=False)
    chosson_family: Mapped[str | None] = mapped_column(String(255))
    kallah_family: Mapped[str | None] = mapped_column(String(255))

    # Contact
    primary_contact_name: Mapped[str | None] = mapped_column(String(255))
    primary_contact_phone: Mapped[str | None] = mapped_column(String(50))
    primary_contact_email: Mapped[str | None] = mapped_column(String(255))

    # Community
    denomination: Mapped[str] = mapped_column(String(100), default="Ashkenazi Orthodox")
    community_notes: Mapped[str | None] = mapped_column(Text)

    # Budget
    total_budget: Mapped[Decimal | None] = mapped_column(Numeric(12, 2))
    currency: Mapped[str] = mapped_column(String(10), default="USD")

    # Status
    status: Mapped[str] = mapped_column(String(50), default="active")

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="clients", foreign_keys=[user_id])
    # The client-role user account linked for portal access (optional)
    portal_user = relationship("User", foreign_keys=[portal_user_id])
    events = relationship("Event", back_populates="client", cascade="all, delete-orphan")
