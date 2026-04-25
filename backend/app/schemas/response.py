from pydantic import BaseModel
from uuid import UUID
from decimal import Decimal
from datetime import datetime


class VendorResponseOut(BaseModel):
    id: UUID
    outreach_request_id: UUID
    vendor_id: UUID
    event_id: UUID
    from_email: str | None
    is_available: bool | None
    quoted_price: Decimal | None
    price_type: str | None
    price_min: Decimal | None
    price_max: Decimal | None
    conditions: str | None
    vendor_notes: str | None
    parsed_at: datetime | None
    parse_confidence: str | None
    needs_human_review: bool
    review_reason: str | None
    reviewed_by: UUID | None
    reviewed_at: datetime | None
    received_at: datetime
    created_at: datetime

    class Config:
        from_attributes = True


class ReviewSubmit(BaseModel):
    is_available: bool | None = None
    quoted_price: Decimal | None = None
    price_type: str | None = None
    price_min: Decimal | None = None
    price_max: Decimal | None = None
    conditions: str | None = None
    vendor_notes: str | None = None
    needs_human_review: bool = False


class WebhookInboundEmail(BaseModel):
    """SendGrid Inbound Parse payload fields we care about."""
    to: str
    from_: str | None = None
    subject: str | None = None
    text: str | None = None
    html: str | None = None
    envelope: str | None = None  # JSON string from SendGrid
