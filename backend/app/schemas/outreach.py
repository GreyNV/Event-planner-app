from pydantic import BaseModel
from uuid import UUID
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
