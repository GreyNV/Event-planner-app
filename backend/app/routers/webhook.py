"""
SendGrid Inbound Parse webhook — receives vendor email replies, parses them with Claude.
"""
import re
import json
from datetime import datetime
from fastapi import APIRouter, Request, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import Depends
from app.core.database import get_db
from app.models.outreach import OutreachRequest
from app.models.vendor_response import VendorResponse
from app.services.claude_service import parse_vendor_response

router = APIRouter(prefix="/webhook", tags=["webhook"])

OUTREACH_ID_PATTERN = re.compile(r"outreach\+([a-f0-9\-]{36})@")


@router.post("/inbound-email")
async def inbound_email(request: Request, db: AsyncSession = Depends(get_db)):
    """
    SendGrid Inbound Parse sends a multipart/form-data POST.
    We extract the outreach_request_id from the reply-to address,
    store the raw email, then run it through Claude for parsing.
    """
    form = await request.form()

    to_address = form.get("to", "")
    from_email = form.get("from", "")
    email_body = form.get("text") or form.get("html") or ""

    # Extract outreach_request_id from reply-to address
    match = OUTREACH_ID_PATTERN.search(to_address)
    if not match:
        # Try envelope field
        envelope_str = form.get("envelope", "{}")
        try:
            envelope = json.loads(envelope_str)
            to_list = envelope.get("to", [])
            for addr in to_list:
                match = OUTREACH_ID_PATTERN.search(addr)
                if match:
                    break
        except Exception:
            pass

    if not match:
        # Can't route — store for manual review
        return {"status": "unrouted", "reason": "Could not extract outreach_request_id from addresses"}

    outreach_request_id = match.group(1)

    # Look up the outreach request
    result = await db.execute(
        select(OutreachRequest).where(OutreachRequest.id == outreach_request_id)
    )
    outreach = result.scalar_one_or_none()
    if not outreach:
        return {"status": "error", "reason": "Outreach request not found"}

    # Store raw response
    vendor_response = VendorResponse(
        outreach_request_id=outreach_request_id,
        vendor_id=outreach.vendor_id,
        event_id=outreach.event_id,
        raw_email_body=email_body,
        received_at=datetime.utcnow(),
        from_email=from_email,
    )
    db.add(vendor_response)
    outreach.status = "responded"

    # Parse with Claude
    try:
        parsed = parse_vendor_response(email_body)
        vendor_response.is_available = parsed.get("is_available")
        vendor_response.quoted_price = parsed.get("quoted_price")
        vendor_response.price_type = parsed.get("price_type")
        vendor_response.price_min = parsed.get("price_min")
        vendor_response.price_max = parsed.get("price_max")
        vendor_response.conditions = parsed.get("conditions")
        vendor_response.vendor_notes = parsed.get("vendor_notes")
        vendor_response.parse_confidence = parsed.get("confidence")
        vendor_response.needs_human_review = parsed.get("needs_review", False)
        vendor_response.review_reason = parsed.get("review_reason")
        vendor_response.parsed_at = datetime.utcnow()

        outreach.status = "needs_review" if vendor_response.needs_human_review else "parsed"
    except Exception as e:
        vendor_response.needs_human_review = True
        vendor_response.review_reason = f"Parse error: {str(e)}"
        outreach.status = "needs_review"

    await db.flush()
    return {"status": "ok", "response_id": str(vendor_response.id)}
