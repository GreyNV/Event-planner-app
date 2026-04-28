import uuid
from datetime import datetime
from sqlalchemy import String, Text, DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(50))

    # Role system (added migration 002)
    # role: 'admin' | 'organiser' | 'client'
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="organiser")
    # account_status: 'pending_approval' | 'active' | 'deactivated'
    account_status: Mapped[str] = mapped_column(String(30), nullable=False, default="active")
    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    approved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    clients = relationship("Client", back_populates="user", cascade="all, delete-orphan",
                           foreign_keys="Client.user_id")
    events = relationship("Event", back_populates="user")
    # Self-referencing: the admin who approved this account
    approver = relationship("User", foreign_keys=[approved_by], remote_side="User.id")
