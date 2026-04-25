from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.vendor_category import VendorCategory
from app.models.user import User
from app.schemas.vendor import VendorCategoryOut

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[VendorCategoryOut])
async def list_categories(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(VendorCategory).order_by(VendorCategory.sort_order))
    return result.scalars().all()
