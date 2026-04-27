from pydantic import BaseModel
from uuid import UUID
from decimal import Decimal
from datetime import datetime


class OutreachComposeRequest(BaseModel):
    event_id: UUID
    vendor_ids: list[UUID]


class OutreachSendRequest(BaseModel):
    outreach_request_ids: list[UUID]


class OutreachRequestOut(BaseModel):
    id: UUID
    event_id: UUID
    vendor_id: UUID
    email_sent_at: datetime | None
    email_subject: str | None
    email_body: str | None
    status: str
    follow_up_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class AddVendorToEventRequest(BaseModel):
    vendor_id: UUID


# ── Thread view schemas ───────────────────────────────────────────────────────

class ParsedSummary(BaseModel):
    """The Claude-extracted fields shown alongside the raw vendor reply."""
    is_available: bool | None
    quoted_price: Decimal | None
    price_type: str | None        # per_head | flat | hourly | range
    price_min: Decimal | None
    price_max: Decimal | None
    conditions: str | None
    vendor_notes: str | None
    parse_confidence: str | None  # high | medium | low
    needs_human_review: bool


class ThreadEvent(BaseModel):
    """A single message in an outreach thread, normalised across all sources.

    type values:
      'outreach_sent' — the initial email composed by Claude and sent by the organiser
      'follow_up'     — a follow-up email sent by the organiser
      'vendor_reply'  — an inbound email from the vendor, parsed by Claude

    Fields present per type:
      outreach_sent  → at, from_email, subject, body
      follow_up      → at, subject, body  (from_email omitted — sender is the organiser)
      vendor_reply   → at, from_email, body, parsed
    """
    type: str
    at: datetime
    from_email: str | None = None
    subject: str | None = None
    body: str | None = None
    parsed: ParsedSummary | None = None  # vendor_reply only


class SelectionCreate(BaseModel):
    event_id: UUID
    vendor_id: UUID
    category_id: UUID
    vendor_response_id: UUID | None = None
    status: str = "shortlisted"
    organiser_notes: str | None = None


class SelectionUpdate(BaseModel):
    status: str | None = None
    organiser_notes: str | None = None


class SelectionOut(BaseModel):
    id: UUID
    event_id: UUID
    vendor_id: UUID
    category_id: UUID
    vendor_response_id: UUID | None
    status: str
    organiser_notes: str | None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
