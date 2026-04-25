"""
SendGrid service — outreach send and follow-up.
"""
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail, To, ReplyTo
from app.core.config import settings

sg = SendGridAPIClient(api_key=settings.SENDGRID_API_KEY)


def _reply_to_address(outreach_request_id: str) -> str:
    """
    Unique reply-to address used to route inbound responses back to the right outreach request.
    e.g. outreach+<uuid>@yourdomain.com
    """
    return f"outreach+{outreach_request_id}@{settings.INBOUND_EMAIL_DOMAIN}"


def send_outreach_email(
    to_email: str,
    to_name: str,
    subject: str,
    body: str,
    outreach_request_id: str,
) -> str | None:
    """
    Send a single outreach email. Returns SendGrid message ID or None on failure.
    """
    message = Mail(
        from_email=(settings.SENDGRID_FROM_EMAIL, settings.SENDGRID_FROM_NAME),
        to_emails=To(to_email, to_name),
        subject=subject,
        plain_text_content=body,
    )
    message.reply_to = ReplyTo(
        _reply_to_address(outreach_request_id),
        settings.SENDGRID_FROM_NAME,
    )

    response = sg.send(message)
    if response.status_code in (200, 202):
        # SendGrid returns message ID in X-Message-Id header
        return response.headers.get("X-Message-Id")
    return None


def send_follow_up_email(
    to_email: str,
    to_name: str,
    original_subject: str,
    original_body: str,
    outreach_request_id: str,
) -> str | None:
    subject = f"Following up: {original_subject}"
    follow_up_intro = (
        "I wanted to follow up on my previous enquiry below. "
        "Please let me know if you have any availability.\n\n"
        "---\n\n"
    )
    return send_outreach_email(
        to_email=to_email,
        to_name=to_name,
        subject=subject,
        body=follow_up_intro + original_body,
        outreach_request_id=outreach_request_id,
    )
