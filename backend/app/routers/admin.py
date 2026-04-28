"""Admin router — all endpoints require role='admin'.

Endpoints:
  GET    /admin/users                — list all users, filter by role/status
  POST   /admin/users                — create any user (active immediately, no approval flow)
  PATCH  /admin/users/{id}/approve   — pending_approval → active
  PATCH  /admin/users/{id}/deactivate — any status → deactivated
  PATCH  /admin/vendors/{id}/kashrus  — update kashrus verification fields (admin-only)
"""
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import require_admin, hash_password
from app.models.user import User
from app.models.vendor import Vendor
from app.schemas.auth import UserOut
from app.schemas.vendor import KashrusUpdate, VendorOut

router = APIRouter(prefix="/admin", tags=["admin"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class AdminCreateUser(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone: str | None = None
    role: str = "organiser"   # 'admin' | 'organiser' | 'client'


class UserListOut(BaseModel):
    items: list[UserOut]
    total: int


# ── User management ───────────────────────────────────────────────────────────

@router.get("/users", response_model=UserListOut)
async def list_users(
    role: str | None = None,
    account_status: str | None = None,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """List all users across the platform. Filterable by role and account_status."""
    q = select(User).order_by(User.created_at.desc())
    if role:
        q = q.where(User.role == role)
    if account_status:
        q = q.where(User.account_status == account_status)

    result = await db.execute(q)
    users = result.scalars().all()
    return UserListOut(items=users, total=len(users))


@router.post("/users", response_model=UserOut, status_code=201)
async def create_user(
    payload: AdminCreateUser,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Admin-created accounts are active immediately — no approval flow.
    Use this to create organiser, client, or additional admin accounts.
    """
    if payload.role not in ("admin", "organiser", "client"):
        raise HTTPException(status_code=400, detail="role must be admin, organiser, or client")

    existing = await db.execute(select(User).where(User.email == payload.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        phone=payload.phone,
        role=payload.role,
        account_status="active",  # admin-created accounts skip approval
    )
    db.add(user)
    await db.flush()
    return user


@router.patch("/users/{user_id}/approve", response_model=UserOut)
async def approve_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    """Approve a pending organiser account. Sets status → active and records who approved."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.account_status == "active":
        # Idempotent — already active, nothing to do
        return user

    if user.account_status == "deactivated":
        raise HTTPException(
            status_code=400,
            detail="Cannot approve a deactivated account. Reactivate it first.",
        )

    user.account_status = "active"
    user.approved_by = current_admin.id
    user.approved_at = datetime.utcnow()
    return user


@router.patch("/users/{user_id}/deactivate", response_model=UserOut)
async def deactivate_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    """Deactivate any account. Active sessions will be rejected on next request
    because get_current_user checks account_status from the DB on every call.
    """
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if str(user.id) == str(current_admin.id):
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account")

    user.account_status = "deactivated"
    return user


# ── Kashrus verification (admin-only) ─────────────────────────────────────────

@router.patch("/vendors/{vendor_id}/kashrus", response_model=VendorOut)
async def update_kashrus(
    vendor_id: str,
    payload: KashrusUpdate,
    db: AsyncSession = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    """Update kashrus verification fields. Restricted to admins — these fields
    represent manual verification and must never be overwritten by scrapers or
    general vendor edits.
    """
    result = await db.execute(select(Vendor).where(Vendor.id == vendor_id))
    vendor = result.scalar_one_or_none()
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")

    update_data = payload.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(vendor, field, value)

    # Record who verified and when, if marking as verified
    if update_data.get("kashrus_verified") is True and not vendor.kashrus_verified_by:
        vendor.kashrus_verified_by = current_admin.full_name
        vendor.kashrus_verified_at = datetime.utcnow()

    return vendor
