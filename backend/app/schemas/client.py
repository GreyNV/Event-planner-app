from pydantic import BaseModel, EmailStr
from decimal import Decimal
from uuid import UUID
from datetime import datetime


class ClientCreate(BaseModel):
    chosson_name: str
    kallah_name: str
    chosson_family: str | None = None
    kallah_family: str | None = None
    primary_contact_name: str | None = None
    primary_contact_phone: str | None = None
    primary_contact_email: EmailStr | None = None
    denomination: str = "Ashkenazi Orthodox"
    community_notes: str | None = None
    total_budget: Decimal | None = None
    currency: str = "USD"


class ClientUpdate(BaseModel):
    chosson_name: str | None = None
    kallah_name: str | None = None
    chosson_family: str | None = None
    kallah_family: str | None = None
    primary_contact_name: str | None = None
    primary_contact_phone: str | None = None
    primary_contact_email: EmailStr | None = None
    denomination: str | None = None
    community_notes: str | None = None
    total_budget: Decimal | None = None
    currency: str | None = None
    status: str | None = None


class ClientOut(BaseModel):
    id: UUID
    user_id: UUID
    chosson_name: str
    kallah_name: str
    chosson_family: str | None
    kallah_family: str | None
    primary_contact_name: str | None
    primary_contact_phone: str | None
    primary_contact_email: str | None
    denomination: str
    community_notes: str | None
    total_budget: Decimal | None
    currency: str
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ClientList(BaseModel):
    items: list[ClientOut]
    total: int
    page: int
    page_size: int


# ── Client-portal schemas (client-role only) ──────────────────────────────────
# Deliberately narrower than ClientOut — no user_id, no organiser internals.

class EventSummaryForClient(BaseModel):
    """Minimal event info shown in the client portal."""
    id: UUID
    name: str
    event_type: str | None
    event_date: datetime  # date serialised as datetime for JSON compat
    city: str | None
    state: str | None
    guest_count_approx: int | None
    status: str

    class Config:
        from_attributes = True


class ClientPortalOut(BaseModel):
    """What a client-role user sees about their own record."""
    id: UUID
    chosson_name: str
    kallah_name: str
    chosson_family: str | None
    kallah_family: str | None
    primary_contact_name: str | None
    primary_contact_phone: str | None
    primary_contact_email: str | None
    denomination: str
    community_notes: str | None
    total_budget: Decimal | None
    currency: str
    status: str
    events: list[EventSummaryForClient] = []

    class Config:
        from_attributes = True


class ClientPortalUpdate(BaseModel):
    """Fields a client is allowed to edit on their own record."""
    chosson_name: str | None = None
    kallah_name: str | None = None
    chosson_family: str | None = None
    kallah_family: str | None = None
    primary_contact_name: str | None = None
    primary_contact_phone: str | None = None
    primary_contact_email: EmailStr | None = None
    total_budget: Decimal | None = None
    community_notes: str | None = None
    # Blocked: status, user_id, portal_user_id, denomination, currency — not client-editable


class ClientPortalReportOut(BaseModel):
    """Report access info returned to a client."""
    report_id: UUID
    share_token: str
    share_url: str
    generated_at: datetime

    class Config:
        from_attributes = True
