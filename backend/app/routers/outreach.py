from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.core.database import get_db
from app.core.security import require_organiser, assert_owns_event
from app.models.event import Event
from app.models.client import Client
from app.models.vendor import Vendor
from app.models.outreach import OutreachRequest
from app.models.user import User
from app.models.vendor_response import VendorResponse
from app.schemas.outreach import (
    OutreachComposeRequest,
    OutreachSendRequest,
    OutreachRequestOut,
    ThreadEvent,
    ParsedSummary,
)
from app.services.claude_service import compose_outreach_email
from app.services.sendgrid_service import send_outreach_email, send_follow_up_email

router = APIRouter(prefix="/outreach", tags=["outreach"])


# ── Helper ────────────────────────────────────────────────────────────────────

async def _load_owned_outreach(outreach_id: str, user: User, db: AsyncSession) -> OutreachRequest:
    """Load an OutreachRequest and verify the requesting user owns its event.
    Raises 404 if not found or not owned (never 403 — don't leak record existence).
    """
    result = await db.execute(
        select(OutreachRequest)
        .options(selectinload(OutreachRequest.vendor))
        .where(OutreachRequest.id == outreach_id)
    )
    outreach = result.scalar_one_or_none()
    if not outreach:
        raise HTTPException(status_code=404, detail="Outreach request not found")

    # Walk up to event to enforce ownership
    await assert_owns_event(str(outreach.event_id), user, db)
    return outreach


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("/compose")
async def compose_outreach(
    payload: OutreachComposeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    """Step 1: compose draft emails via Claude for the selected vendors."""
    event = await assert_owns_event(str(payload.event_id), current_user, db)

    client_result = await db.execute(select(Client).where(Client.id == event.client_id))
    client = client_result.scalar_one_or_none()

    drafts = []
    for vendor_id in payload.vendor_ids:
        vendor_result = await db.execute(select(Vendor).where(Vendor.id == vendor_id))
        vendor = vendor_result.scalar_one_or_none()
        if not vendor:
            continue

        composed = compose_outreach_email(
            event={
                "name": event.name,
                "event_type": event.event_type,
                "event_date": str(event.event_date),
                "start_time": str(event.start_time) if event.start_time else None,
                "guest_count_approx": event.guest_count_approx,
                "gender_separation": event.gender_separation,
                "city": event.city,
                "state": event.state,
                "notes": event.notes,
                "during_sefirah": event.during_sefirah,
                "during_three_weeks": event.during_three_weeks,
                "is_motzei_shabbat": event.is_motzei_shabbat,
            },
            client_data={
                "chosson_name": client.chosson_name,
                "kallah_name": client.kallah_name,
                "denomination": client.denomination,
                "community_notes": client.community_notes,
            },
            vendor={
                "business_name": vendor.business_name,
                "contact_name": vendor.contact_name,
                "category": vendor.category.name if vendor.category else None,
                "kosher_certified": vendor.kosher_certified,
                "mechitza_available": vendor.mechitza_available,
            },
            organiser_email=current_user.email,
        )

        outreach = OutreachRequest(
            event_id=payload.event_id,
            vendor_id=vendor_id,
            email_subject=composed["subject"],
            email_body=composed["body"],
            status="pending",
        )
        db.add(outreach)
        await db.flush()
        drafts.append({"outreach_request_id": str(outreach.id), **composed})

    return {"drafts": drafts}


@router.post("/send")
async def send_outreach(
    payload: OutreachSendRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    """Send approved outreach emails via SendGrid (batch)."""
    sent = []
    for req_id in payload.outreach_request_ids:
        outreach = await _load_owned_outreach(req_id, current_user, db)
        if outreach.status != "pending":
            continue

        msg_id = send_outreach_email(
            to_email=outreach.vendor.email,
            to_name=outreach.vendor.business_name,
            subject=outreach.email_subject,
            body=outreach.email_body,
            outreach_request_id=str(outreach.id),
        )
        outreach.email_sent_at = datetime.now(timezone.utc)
        outreach.email_message_id = msg_id
        outreach.status = "sent"
        sent.append(str(outreach.id))

    return {"sent": sent}


@router.post("/send/{outreach_id}")
async def send_single_outreach(
    outreach_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    outreach = await _load_owned_outreach(outreach_id, current_user, db)

    msg_id = send_outreach_email(
        to_email=outreach.vendor.email,
        to_name=outreach.vendor.business_name,
        subject=outreach.email_subject,
        body=outreach.email_body,
        outreach_request_id=str(outreach.id),
    )
    outreach.email_sent_at = datetime.now(timezone.utc)
    outreach.email_message_id = msg_id
    outreach.status = "sent"
    return OutreachRequestOut.model_validate(outreach)


@router.post("/follow-up/{outreach_id}")
async def send_follow_up(
    outreach_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    outreach = await _load_owned_outreach(outreach_id, current_user, db)

    follow_up_subject = f"Following up — {outreach.email_subject}"
    msg_id = send_follow_up_email(
        to_email=outreach.vendor.email,
        to_name=outreach.vendor.business_name,
        original_subject=outreach.email_subject,
        original_body=outreach.email_body,
        outreach_request_id=str(outreach.id),
    )

    now = datetime.now(timezone.utc)
    outreach.follow_up_sent_at = now
    outreach.follow_up_count += 1
    outreach.status = "sent"

    # Append to thread history (Phase 6 thread view reads this)
    bodies = list(outreach.follow_up_bodies or [])
    bodies.append({
        "sent_at": now.isoformat(),
        "subject": follow_up_subject,
        "body": outreach.email_body,  # follow-up re-uses original body
    })
    outreach.follow_up_bodies = bodies

    return {"follow_up_sent": True, "message_id": msg_id}


@router.get("/event/{event_id}", response_model=list[OutreachRequestOut])
async def list_event_outreach(
    event_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    await assert_owns_event(event_id, current_user, db)
    result = await db.execute(
        select(OutreachRequest).where(OutreachRequest.event_id == event_id)
    )
    return result.scalars().all()


@router.get("/{outreach_id}", response_model=OutreachRequestOut)
async def get_outreach(
    outreach_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    return await _load_owned_outreach(outreach_id, current_user, db)


@router.get("/{outreach_id}/thread", response_model=list[ThreadEvent])
async def get_thread(
    outreach_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_organiser),
):
    """Return the full email thread for a single outreach request in
    chronological order.

    Sources combined into the timeline:
      - outreach_requests.email_body / email_sent_at  → 'outreach_sent'
      - outreach_requests.follow_up_bodies[]           → 'follow_up'
      - vendor_responses (all for this outreach)       → 'vendor_reply'

    Each event carries only the fields relevant to its type; see ThreadEvent
    for the full field map. Events are sorted ascending by 'at'.
    """
    outreach = await _load_owned_outreach(outreach_id, current_user, db)

    events: list[ThreadEvent] = []

    # ── 1. Initial outreach email ─────────────────────────────────────────────
    if outreach.email_sent_at:
        events.append(ThreadEvent(
            type="outreach_sent",
            at=outreach.email_sent_at,
            from_email=current_user.email,
            subject=outreach.email_subject,
            body=outreach.email_body,
        ))

    # ── 2. Follow-up emails (stored as JSONB array) ───────────────────────────
    for fu in outreach.follow_up_bodies or []:
        try:
            sent_at = datetime.fromisoformat(fu["sent_at"])
        except (KeyError, ValueError):
            continue  # skip malformed entries rather than crash
        events.append(ThreadEvent(
            type="follow_up",
            at=sent_at,
            subject=fu.get("subject"),
            body=fu.get("body"),
        ))

    # ── 3. Vendor replies ─────────────────────────────────────────────────────
    responses_result = await db.execute(
        select(VendorResponse)
        .where(VendorResponse.outreach_request_id == outreach.id)
        .order_by(VendorResponse.received_at.asc())
    )
    for resp in responses_result.scalars().all():
        parsed = ParsedSummary(
            is_available=resp.is_available,
            quoted_price=resp.quoted_price,
            price_type=resp.price_type,
            price_min=resp.price_min,
            price_max=resp.price_max,
            conditions=resp.conditions,
            vendor_notes=resp.vendor_notes,
            parse_confidence=resp.parse_confidence,
            needs_human_review=resp.needs_human_review,
        )
        events.append(ThreadEvent(
            type="vendor_reply",
            at=resp.received_at,
            from_email=resp.from_email,
            body=resp.raw_email_body,
            parsed=parsed,
        ))

    # ── Sort all events chronologically ──────────────────────────────────────
    events.sort(key=lambda e: e.at)

    return events
