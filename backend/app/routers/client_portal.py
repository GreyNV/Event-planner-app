"""Client portal router — all endpoints require role='client'.

A client-role user is linked to exactly one clients record via
clients.portal_user_id. They can view their own event summary and
edit a restricted set of personal fields. They cannot see vendor
outreach details, quotes, or any other client's data.

Endpoints:
  GET   /client-portal/me      — own client record + event summaries
  PATCH /client-portal/me      — edit permitted fields only
  GET   /client-portal/report  — share tokens for their active reports
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import require_client
from app.core.config import settings
from app.models.client import Client
from app.models.event import Event
from app.models.client_report import ClientReport
from app.models.user import User
from app.schemas.client import ClientPortalOut, ClientPortalUpdate, ClientPortalReportOut, EventSummaryForClient

router = APIRouter(prefix="/client-portal", tags=["client-portal"])


# ── Helper ────────────────────────────────────────────────────────────────────

async def _get_portal_client(user: User, db: AsyncSession) -> Client:
    """Return the clients record linked to this client-role user.
    Raises 404 if the account has not been linked to a client record yet.
    """
    result = await db.execute(
        select(Client).where(Client.portal_user_id == user.id)
    )
    client = result.scalar_one_or_none()
    if not client:
        raise HTTPException(
            status_code=404,
            detail="No client record linked to this account. Contact your organiser.",
        )
    return client


# ── Routes ────────────────────────────────────────────────────────────────────

@router.get("/me", response_model=ClientPortalOut)
async def get_my_profile(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_client),
):
    """Return the authenticated client's own record together with a summary
    of their events. Vendor outreach, quotes, and organiser notes are excluded.
    """
    client = await _get_portal_client(current_user, db)

    # Load events — summary only, no outreach/vendor data
    events_result = await db.execute(
        select(Event).where(Event.client_id == client.id).order_by(Event.event_date)
    )
    events = events_result.scalars().all()

    # Build response manually so we control exactly what is exposed
    return ClientPortalOut(
        id=client.id,
        chosson_name=client.chosson_name,
        kallah_name=client.kallah_name,
        chosson_family=client.chosson_family,
        kallah_family=client.kallah_family,
        primary_contact_name=client.primary_contact_name,
        primary_contact_phone=client.primary_contact_phone,
        primary_contact_email=client.primary_contact_email,
        denomination=client.denomination,
        community_notes=client.community_notes,
        total_budget=client.total_budget,
        currency=client.currency,
        status=client.status,
        events=[EventSummaryForClient.model_validate(e) for e in events],
    )


@router.patch("/me", response_model=ClientPortalOut)
async def update_my_profile(
    payload: ClientPortalUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_client),
):
    """Update the permitted subset of personal fields.
    Fields not in ClientPortalUpdate (status, denomination, currency, etc.)
    are silently ignored — they can only be changed by the organiser.
    """
    client = await _get_portal_client(current_user, db)

    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(client, field, value)

    # Reload events for the response
    events_result = await db.execute(
        select(Event).where(Event.client_id == client.id).order_by(Event.event_date)
    )
    events = events_result.scalars().all()

    return ClientPortalOut(
        id=client.id,
        chosson_name=client.chosson_name,
        kallah_name=client.kallah_name,
        chosson_family=client.chosson_family,
        kallah_family=client.kallah_family,
        primary_contact_name=client.primary_contact_name,
        primary_contact_phone=client.primary_contact_phone,
        primary_contact_email=client.primary_contact_email,
        denomination=client.denomination,
        community_notes=client.community_notes,
        total_budget=client.total_budget,
        currency=client.currency,
        status=client.status,
        events=[EventSummaryForClient.model_validate(e) for e in events],
    )


@router.get("/report", response_model=list[ClientPortalReportOut])
async def get_my_reports(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_client),
):
    """Return share tokens for all active reports across the client's events.
    The frontend uses the share_url to open or download the PDF — no auth
    is required to access the share URL itself.
    """
    client = await _get_portal_client(current_user, db)

    # Get all event IDs for this client
    events_result = await db.execute(
        select(Event.id).where(Event.client_id == client.id)
    )
    event_ids = [row[0] for row in events_result.all()]

    if not event_ids:
        return []

    # Fetch active reports for those events
    reports_result = await db.execute(
        select(ClientReport)
        .where(
            ClientReport.event_id.in_(event_ids),
            ClientReport.is_active == True,
        )
        .order_by(ClientReport.generated_at.desc())
    )
    reports = reports_result.scalars().all()

    return [
        ClientPortalReportOut(
            report_id=r.id,
            share_token=r.share_token,
            share_url=f"{settings.REPORT_BASE_URL}/api/v1/reports/share/{r.share_token}",
            generated_at=r.generated_at,
        )
        for r in reports
        if r.share_token  # skip records where PDF generation failed
    ]
