from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.database import get_db
from app.core.security import require_organiser, assert_owns_client
from app.models.client import Client
from app.models.event import Event
from app.models.user import User
from app.schemas.client import ClientCreate, ClientUpdate, ClientOut, ClientList
from app.schemas.event import EventOut

router = APIRouter(prefix="/clients", tags=["clients"])


@router.get("", response_model=ClientList)
async def list_clients(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    q = select(Client)
    # Admins see all clients; organisers see only their own
    if current_user.role != "admin":
        q = q.where(Client.user_id == current_user.id)
    if status:
        q = q.where(Client.status == status)

    total_result = await db.execute(select(func.count()).select_from(q.subquery()))
    total = total_result.scalar()

    q = q.offset((page - 1) * page_size).limit(page_size).order_by(Client.created_at.desc())
    result = await db.execute(q)
    items = result.scalars().all()

    return ClientList(items=items, total=total, page=page, page_size=page_size)


@router.post("", response_model=ClientOut, status_code=201)
async def create_client(
    payload: ClientCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    client = Client(**payload.model_dump(), user_id=current_user.id)
    db.add(client)
    await db.flush()
    return client


@router.get("/{client_id}", response_model=ClientOut)
async def get_client(
    client_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    return await assert_owns_client(client_id, current_user, db)


@router.put("/{client_id}", response_model=ClientOut)
async def update_client(
    client_id: str,
    payload: ClientUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    client = await assert_owns_client(client_id, current_user, db)
    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(client, field, value)
    return client


@router.delete("/{client_id}", status_code=204)
async def delete_client(
    client_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    client = await assert_owns_client(client_id, current_user, db)
    client.status = "cancelled"  # soft delete


@router.get("/{client_id}/events", response_model=list[EventOut])
async def list_client_events(
    client_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    # Ownership check on the client first, then return its events
    client = await assert_owns_client(client_id, current_user, db)
    result = await db.execute(
        select(Event).where(Event.client_id == client.id)
    )
    return result.scalars().all()
