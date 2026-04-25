"""
Claude API service — handles email composition, response parsing, and report generation.
"""
import json
import anthropic
from app.core.config import settings

client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
MODEL = "claude-opus-4-6"


# ── Outreach email composition ────────────────────────────────────────────────

COMPOSE_SYSTEM = """You are an assistant for a professional Jewish wedding organiser in the NY/NJ area \
(Brooklyn, Lakewood). Compose warm, professional outreach emails to wedding vendors.

Always include:
- The couple's names (chosson and kallah) and event date
- Approximate guest count
- Specific halachic / compliance requirements (kosher standard, mechitza, etc.)
- A clear request for availability confirmation and pricing
- A polite, professional tone that reflects the community's values

Return JSON with two fields:
- "subject": the email subject line (max 100 chars)
- "body": the full plain-text email body
"""


def compose_outreach_email(event: dict, client_data: dict, vendor: dict, organiser_email: str) -> dict:
    """
    Returns {"subject": str, "body": str}
    """
    user_prompt = json.dumps({
        "event": event,
        "client": client_data,
        "vendor": vendor,
        "organiser_email": organiser_email,
    }, default=str)

    message = client.messages.create(
        model=MODEL,
        max_tokens=1024,
        system=COMPOSE_SYSTEM,
        messages=[{"role": "user", "content": user_prompt}],
    )

    text = message.content[0].text.strip()
    # Strip markdown code fences if present
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    return json.loads(text)


# ── Response parsing ──────────────────────────────────────────────────────────

PARSE_SYSTEM = """Extract structured data from a vendor email response to a Jewish wedding outreach.
Return ONLY valid JSON with these exact fields:
{
  "is_available": true | false | null,
  "quoted_price": number | null,
  "price_type": "per_head" | "flat" | "hourly" | "range" | null,
  "price_min": number | null,
  "price_max": number | null,
  "conditions": "string describing any conditions or minimums" | null,
  "vendor_notes": "any other relevant info from the email" | null,
  "confidence": "high" | "medium" | "low",
  "needs_review": true | false,
  "review_reason": "explanation if needs_review is true" | null
}
Be conservative: if anything is ambiguous, set needs_review to true and explain why."""


def parse_vendor_response(email_body: str) -> dict:
    """
    Returns the parsed dict extracted from vendor's email.
    """
    message = client.messages.create(
        model=MODEL,
        max_tokens=512,
        system=PARSE_SYSTEM,
        messages=[{"role": "user", "content": email_body}],
    )

    text = message.content[0].text.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    return json.loads(text)


# ── Report narrative generation ───────────────────────────────────────────────

REPORT_SYSTEM = """You are generating a professional vendor quote summary report for a Jewish wedding client.
Write a clean, warm, professional summary narrative. Use second-person ("your wedding", "you").
Structure: event overview, then a section per vendor category covering vendors contacted, quotes received, and recommendations.
End with clear next steps. Keep it concise — maximum 600 words."""


def generate_report_narrative(report_data: dict) -> str:
    """
    Returns a narrative string for the PDF report.
    """
    message = client.messages.create(
        model=MODEL,
        max_tokens=1024,
        system=REPORT_SYSTEM,
        messages=[{"role": "user", "content": json.dumps(report_data, default=str)}],
    )
    return message.content[0].text.strip()
