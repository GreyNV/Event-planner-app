from pydantic import BaseModel
from uuid import UUID
from datetime import datetime, date, time


class EventCreate(BaseModel):
    client_id: UUID
    name: str
    event_type: str | None = None
    event_date: date
    start_time: time | None = None
    end_time: time | None = None
    is_motzei_shabbat: bool = False
    havdalah_buffer: bool = False
    during_sefirah: bool = False
    during_three_weeks: bool = False
    shabbat_blackout: bool = False
    city: str | None = None
    state: str | None = None
    guest_count_approx: int | None = None
    gender_separation: bool = True
    notes: str | None = None


class EventUpdate(BaseModel):
    name: str | None = None
    event_type: str | None = None
    event_date: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    is_motzei_shabbat: bool | None = None
    havdalah_buffer: bool | None = None
    during_sefirah: bool | None = None
    during_three_weeks: bool | None = None
    shabbat_blackout: bool | None = None
    city: str | None = None
    state: str | None = None
    guest_count_approx: int | None = None
    gender_separation: bool | None = None
    notes: str | None = None
    status: str | None = None


class EventOut(BaseModel):
    id: UUID
    client_id: UUID
    user_id: UUID
    name: str
    event_type: str | None
    event_date: date
    start_time: time | None
    end_time: time | None
    is_motzei_shabbat: bool
    havdalah_buffer: bool
    during_sefirah: bool
    during_three_weeks: bool
    shabbat_blackout: bool
    city: str | None
    state: str | None
    guest_count_approx: int | None
    gender_separation: bool
    notes: str | None
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
