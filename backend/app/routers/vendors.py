from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.vendor import Vendor
from app.models.vendor_response import VendorResponse
from app.models.user import User
from app.schemas.vendor import VendorCreate, VendorUpdate, VendorOut, KashrusUpdate

from pydantic import BaseModel

router = APIRouter(prefix="/vendors", tags=["vendors"])


class BulkCreateResponse(BaseModel):
    created: int
    vendors: list[VendorOut]


@router.post("/bulk", response_model=BulkCreateResponse, status_code=201)
async def bulk_create_vendors(
    payload: list[VendorCreate],
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    """Import many vendors in a single transaction. Used by the CSV import page."""
    if not payload:
        raise HTTPException(status_code=400, detail="No vendors provided")
    if len(payload) > 500:
        raise HTTPException(status_code=400, detail="Maximum 500 vendors per import")

    created = []
    for item in payload:
        vendor = Vendor(**item.model_dump())
        db.add(vendor)
        created.append(vendor)

    await db.flush()
    return BulkCreateResponse(created=len(created), vendors=created)


@router.get("", response_model=list[VendorOut])
async def list_vendors(
    category_id: str | None = None,
    city: str | None = None,
    kosher_certified: bool | None = None,
    mechitza_available: bool | None = None,
    is_active: bool = True,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = select(Vendor).where(Vendor.is_active == is_active)
    if category_id:
        q = q.where(Vendor.category_id == category_id)
    if city:
        q = q.where(Vendor.city.ilike(f"%{city}%"))
    if kosher_certified is not None:
        q = q.where(Vendor.kosher_certified == kosher_certified)
    if mechitza_available is not None:
        q = q.where(Vendor.mechitza_available == mechitza_available)

    result = await db.execute(q.order_by(Vendor.business_name))
    return result.scalars().all()


@router.post("", response_model=VendorOut, status_code=201)
async def create_vendor(
    payload: VendorCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    vendor = Vendor(**payload.model_dump())
    db.add(vendor)
    await db.flush()
    return vendor


@router.get("/{vendor_id}", response_model=VendorOut)
async def get_vendor(
    vendor_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Vendor).where(Vendor.id == vendor_id))
    vendor = result.scalar_one_or_none()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    return vendor


@router.put("/{vendor_id}", response_model=VendorOut)
async def update_vendor(
    vendor_id: str,
    payload: VendorUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Vendor).where(Vendor.id == vendor_id))
    vendor = result.scalar_one_or_none()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(vendor, field, value)
    return vendor


@router.get("/{vendor_id}/history")
async def vendor_history(
    vendor_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(VendorResponse)
        .where(VendorResponse.vendor_id == vendor_id)
        .order_by(VendorResponse.received_at.desc())
    )
    responses = result.scalars().all()
    return {"vendor_id": vendor_id, "response_count": len(responses), "responses": responses}


@router.patch("/{vendor_id}/kashrus", response_model=VendorOut)
async def update_kashrus(
    vendor_id: str,
    payload: KashrusUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Vendor).where(Vendor.id == vendor_id))
    vendor = result.scalar_one_or_none()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(vendor, field, value)
    return vendor
