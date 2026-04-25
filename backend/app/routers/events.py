from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.event import Event
from app.models.outreach import OutreachRequest
from app.models.vendor_response import VendorResponse
from app.models.user import User
from app.schemas.event import EventCreate, EventUpdate, EventOut
from app.schemas.outreach import AddVendorToEventRequest, OutreachRequestOut

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[EventOut])
async def list_events(
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = select(Event).where(Event.user_id == current_user.id)
    if status:
        q = q.where(Event.status == status)
    q = q.order_by(Event.event_date)
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=EventOut, status_code=201)
async def create_event(
    payload: EventCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = Event(**payload.model_dump(), user_id=current_user.id)
    db.add(event)
    await db.flush()
    return event


@router.get("/{event_id}", response_model=EventOut)
async def get_event(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event).where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.put("/{event_id}", response_model=EventOut)
async def update_event(
    event_id: str,
    payload: EventUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event).where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(event, field, value)
    return event


@router.delete("/{event_id}", status_code=204)
async def delete_event(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event).where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    await db.delete(event)


@router.get("/{event_id}/dashboard")
async def event_dashboard(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Event).where(Event.id == event_id, Event.user_id == current_user.id)
    )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    # Outreach summary
    outreach_result = await db.execute(
        select(OutreachRequest).where(OutreachRequest.event_id == event_id)
    )
    outreach = outreach_result.scalars().all()

    # Response summary
    response_result = await db.execute(
        select(VendorResponse).where(VendorResponse.event_id == event_id)
    )
    responses = response_result.scalars().all()

    return {
        "event": EventOut.model_validate(event),
        "outreach_summary": {
            "total": len(outreach),
            "sent": sum(1 for o in outreach if o.status == "sent"),
            "responded": sum(1 for o in outreach if o.status in ("responded", "parsed")),
            "needs_review": sum(1 for o in outreach if o.status == "needs_review"),
            "no_response": sum(1 for o in outreach if o.status == "no_response"),
        },
        "responses": len(responses),
        "available_count": sum(1 for r in responses if r.is_available),
    }


@router.get("/{event_id}/vendors", response_model=list[OutreachRequestOut])
async def list_event_vendors(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(OutreachRequest).where(OutreachRequest.event_id == event_id)
    )
    return result.scalars().all()


@router.post("/{event_id}/vendors", response_model=OutreachRequestOut, status_code=201)
async def add_vendor_to_event(
    event_id: str,
    payload: AddVendorToEventRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    outreach = OutreachRequest(event_id=event_id, vendor_id=payload.vendor_id)
    db.add(outreach)
    await db.flush()
    return outreach
