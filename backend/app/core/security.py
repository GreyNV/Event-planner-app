from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.config import settings
from app.core.database import get_db

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer()


# ── Password helpers ──────────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


# ── Token creation ────────────────────────────────────────────────────────────

def create_access_token(user_id: str, role: str) -> str:
    """JWT payload: {sub, role, type:'access', exp}
    Role is embedded so the frontend can decode it without an extra round-trip.
    Always verify role from the DB user object in get_current_user — the DB
    is the source of truth, not the token claim.
    """
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    return jwt.encode(
        {"sub": user_id, "role": role, "exp": expire, "type": "access"},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )


def create_refresh_token(user_id: str) -> str:
    """Refresh tokens carry no role — role is re-read from DB on refresh."""
    expire = datetime.now(timezone.utc) + timedelta(
        days=settings.REFRESH_TOKEN_EXPIRE_DAYS
    )
    return jwt.encode(
        {"sub": user_id, "exp": expire, "type": "refresh"},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ── Base auth dependency ──────────────────────────────────────────────────────

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
):
    """Decode the Bearer token, load the user from DB, enforce account_status.

    Returns the User ORM object. Raises:
      401 — missing/invalid/expired token, or user deleted
      403 — account is pending_approval or deactivated
    """
    from app.models.user import User

    payload = decode_token(credentials.credentials)
    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Invalid token type")

    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    # Account status is always sourced from DB — a valid JWT for a deactivated
    # or pending account is still rejected here.
    if user.account_status != "active":
        raise HTTPException(
            status_code=403,
            detail="Account pending approval or deactivated",
        )

    return user


# ── Role guard dependencies ───────────────────────────────────────────────────
# Use these as FastAPI dependencies on individual routes or entire routers.
#
# Examples:
#   @router.get("/", dependencies=[Depends(require_organiser)])
#   async def list_items(user: User = Depends(require_organiser)): ...

async def require_admin(user=Depends(get_current_user)):
    """Passes only for role='admin'."""
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


async def require_organiser(user=Depends(get_current_user)):
    """Passes for role='admin' or role='organiser'.
    Admins inherit all organiser capabilities.
    """
    if user.role not in ("admin", "organiser"):
        raise HTTPException(status_code=403, detail="Organiser access required")
    return user


async def require_client(user=Depends(get_current_user)):
    """Passes only for role='client' (client-portal accounts)."""
    if user.role != "client":
        raise HTTPException(status_code=403, detail="Client portal access required")
    return user


# ── Ownership scoping helpers ─────────────────────────────────────────────────
# Always raise 404, never 403, when ownership fails.
# Returning 403 would confirm the record exists to an unauthorised user.
# Admins bypass ownership checks entirely.

async def assert_owns_client(client_id: str, user, db: AsyncSession):
    """Return the Client ORM object if the user owns it (or is admin).
    Raises HTTP 404 otherwise.
    """
    from app.models.client import Client

    q = select(Client).where(Client.id == client_id)
    if user.role != "admin":
        q = q.where(Client.user_id == user.id)

    result = await db.execute(q)
    client = result.scalar_one_or_none()
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    return client


async def assert_owns_event(event_id: str, user, db: AsyncSession):
    """Return the Event ORM object if the user owns it (or is admin).
    Raises HTTP 404 otherwise.
    """
    from app.models.event import Event

    q = select(Event).where(Event.id == event_id)
    if user.role != "admin":
        q = q.where(Event.user_id == user.id)

    result = await db.execute(q)
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event
