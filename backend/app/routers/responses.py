from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.vendor_response import VendorResponse
from app.models.user import User
from app.schemas.response import VendorResponseOut, ReviewSubmit

router = APIRouter(prefix="/responses", tags=["responses"])


@router.get("/event/{event_id}", response_model=list[VendorResponseOut])
async def list_event_responses(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(VendorResponse)
        .where(VendorResponse.event_id == event_id)
        .order_by(VendorResponse.received_at.desc())
    )
    return result.scalars().all()


@router.get("/review-queue", response_model=list[VendorResponseOut])
async def review_queue(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(VendorResponse)
        .where(VendorResponse.needs_human_review == True, VendorResponse.reviewed_at == None)
        .order_by(VendorResponse.received_at.asc())
    )
    return result.scalars().all()


@router.patch("/{response_id}/review", response_model=VendorResponseOut)
async def submit_review(
    response_id: str,
    payload: ReviewSubmit,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(VendorResponse).where(VendorResponse.id == response_id)
    )
    response = result.scalar_one_or_none()
    if not response:
        raise HTTPException(status_code=404, detail="Response not found")

    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(response, field, value)
    response.reviewed_by = current_user.id
    response.reviewed_at = datetime.utcnow()
    return response


@router.get("/{response_id}", response_model=VendorResponseOut)
async def get_response(
    response_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(
        select(VendorResponse).where(VendorResponse.id == response_id)
    )
    response = result.scalar_one_or_none()
    if not response:
        raise HTTPException(status_code=404, detail="Not found")
    return response
