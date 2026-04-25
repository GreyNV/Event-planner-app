from pydantic import BaseModel
from uuid import UUID
from datetime import datetime


class VendorCreate(BaseModel):
    category_id: UUID | None = None
    business_name: str
    contact_name: str | None = None
    email: str | None = None
    phone: str | None = None
    website: str | None = None
    address: str | None = None
    city: str | None = None
    state: str | None = None
    serves_regions: list[str] | None = None
    kosher_certified: bool | None = None
    kashrus_authority: str | None = None
    chalav_yisrael: bool | None = None
    pas_yisrael: bool | None = None
    glatt: bool | None = None
    mechitza_available: bool | None = None
    mechitza_type: str | None = None
    separate_entrances: bool | None = None
    shabbat_elevator: bool | None = None
    eruv_coverage: bool | None = None
    jewish_repertoire: bool | None = None
    shomer_shabbat: bool | None = None
    female_photographer_available: bool | None = None
    notes: str | None = None


class VendorUpdate(VendorCreate):
    business_name: str | None = None
    is_active: bool | None = None


class KashrusUpdate(BaseModel):
    kashrus_verified: bool | None = None
    kashrus_verified_by: str | None = None
    kashrus_verification_status: str | None = None
    kashrus_authority: str | None = None
    kashrus_certificate_url: str | None = None


class VendorOut(BaseModel):
    id: UUID
    category_id: UUID | None
    business_name: str
    contact_name: str | None
    email: str | None
    phone: str | None
    website: str | None
    city: str | None
    state: str | None
    serves_regions: list[str] | None
    kosher_certified: bool | None
    kashrus_authority: str | None
    chalav_yisrael: bool | None
    pas_yisrael: bool | None
    glatt: bool | None
    mechitza_available: bool | None
    mechitza_type: str | None
    jewish_repertoire: bool | None
    shomer_shabbat: bool | None
    female_photographer_available: bool | None
    kashrus_verified: bool
    kashrus_verification_status: str | None
    notes: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class VendorCategoryOut(BaseModel):
    id: UUID
    name: str
    slug: str
    requires_kosher: bool
    requires_mechitza: bool
    sort_order: int

    class Config:
        from_attributes = True
