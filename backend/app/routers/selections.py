from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.event_vendor_selection import EventVendorSelection
from app.models.user import User
from app.schemas.outreach import SelectionCreate, SelectionUpdate, SelectionOut

router = APIRouter(prefix="/selections", tags=["selections"])


@router.post("", response_model=SelectionOut, status_code=201)
async def create_selection(
    payload: SelectionCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    selection = EventVendorSelection(**payload.model_dump())
    db.add(selection)
    await db.flush()
    return selection


@router.put("/{selection_id}", response_model=SelectionOut)
async def update_selection(
    selection_id: str,
    payload: SelectionUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(EventVendorSelection).where(EventVendorSelection.id == selection_id)
    )
    selection = result.scalar_one_or_none()
    if not selection:
        raise HTTPException(status_code=404, detail="Selection not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(selection, field, value)
    return selection


@router.get("/event/{event_id}", response_model=list[SelectionOut])
async def list_event_selections(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(EventVendorSelection).where(EventVendorSelection.event_id == event_id)
    )
    return result.scalars().all()
