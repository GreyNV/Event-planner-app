"""Initial schema — all tables + seed vendor categories

Revision ID: 001
Revises:
Create Date: 2026-04-25
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, ARRAY

revision = "001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── users ─────────────────────────────────────────────────────────────────
    op.create_table(
        "users",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("password_hash", sa.Text, nullable=False),
        sa.Column("full_name", sa.String(255), nullable=False),
        sa.Column("phone", sa.String(50)),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime, server_default=sa.text("NOW()")),
    )

    # ── clients ───────────────────────────────────────────────────────────────
    op.create_table(
        "clients",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("chosson_name", sa.String(255), nullable=False),
        sa.Column("kallah_name", sa.String(255), nullable=False),
        sa.Column("chosson_family", sa.String(255)),
        sa.Column("kallah_family", sa.String(255)),
        sa.Column("primary_contact_name", sa.String(255)),
        sa.Column("primary_contact_phone", sa.String(50)),
        sa.Column("primary_contact_email", sa.String(255)),
        sa.Column("denomination", sa.String(100), server_default="Ashkenazi Orthodox"),
        sa.Column("community_notes", sa.Text),
        sa.Column("total_budget", sa.Numeric(12, 2)),
        sa.Column("currency", sa.String(10), server_default="USD"),
        sa.Column("status", sa.String(50), server_default="active"),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime, server_default=sa.text("NOW()")),
    )

    # ── vendor_categories ─────────────────────────────────────────────────────
    op.create_table(
        "vendor_categories",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("slug", sa.String(100), nullable=False, unique=True),
        sa.Column("requires_kosher", sa.Boolean, server_default="false"),
        sa.Column("requires_mechitza", sa.Boolean, server_default="false"),
        sa.Column("sort_order", sa.Integer, server_default="0"),
    )

    # Seed vendor categories
    op.execute("""
        INSERT INTO vendor_categories (name, slug, requires_kosher, requires_mechitza, sort_order) VALUES
        ('Venue',          'venue',          false, true,  1),
        ('Catering',       'catering',       true,  false, 2),
        ('Music / Band',   'music',          false, false, 3),
        ('Photography',    'photography',    false, false, 4),
        ('Videography',    'videography',    false, false, 5),
        ('Decoration',     'decoration',     false, false, 6),
        ('Flowers',        'flowers',        false, false, 7),
        ('Transportation', 'transportation', false, false, 8),
        ('Officiant',      'officiant',      false, false, 9),
        ('Stationery',     'stationery',     false, false, 10)
    """)

    # ── vendors ───────────────────────────────────────────────────────────────
    op.create_table(
        "vendors",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("category_id", UUID(as_uuid=True), sa.ForeignKey("vendor_categories.id")),
        sa.Column("business_name", sa.String(255), nullable=False),
        sa.Column("contact_name", sa.String(255)),
        sa.Column("email", sa.String(255)),
        sa.Column("phone", sa.String(50)),
        sa.Column("website", sa.String(255)),
        sa.Column("address", sa.Text),
        sa.Column("city", sa.String(100)),
        sa.Column("state", sa.String(50)),
        sa.Column("serves_regions", ARRAY(sa.String)),
        sa.Column("kosher_certified", sa.Boolean),
        sa.Column("kashrus_authority", sa.String(100)),
        sa.Column("kashrus_certificate_url", sa.Text),
        sa.Column("chalav_yisrael", sa.Boolean),
        sa.Column("pas_yisrael", sa.Boolean),
        sa.Column("glatt", sa.Boolean),
        sa.Column("mechitza_available", sa.Boolean),
        sa.Column("mechitza_type", sa.String(50)),
        sa.Column("separate_entrances", sa.Boolean),
        sa.Column("shabbat_elevator", sa.Boolean),
        sa.Column("eruv_coverage", sa.Boolean),
        sa.Column("jewish_repertoire", sa.Boolean),
        sa.Column("shomer_shabbat", sa.Boolean),
        sa.Column("female_photographer_available", sa.Boolean),
        sa.Column("kashrus_verified", sa.Boolean, server_default="false"),
        sa.Column("kashrus_verified_by", sa.String(100)),
        sa.Column("kashrus_verified_at", sa.DateTime),
        sa.Column("kashrus_verification_status", sa.String(50)),
        sa.Column("notes", sa.Text),
        sa.Column("is_active", sa.Boolean, server_default="true"),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime, server_default=sa.text("NOW()")),
    )

    # ── events ────────────────────────────────────────────────────────────────
    op.create_table(
        "events",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("client_id", UUID(as_uuid=True), sa.ForeignKey("clients.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("event_type", sa.String(100)),
        sa.Column("event_date", sa.Date, nullable=False),
        sa.Column("start_time", sa.Time),
        sa.Column("end_time", sa.Time),
        sa.Column("is_motzei_shabbat", sa.Boolean, server_default="false"),
        sa.Column("havdalah_buffer", sa.Boolean, server_default="false"),
        sa.Column("during_sefirah", sa.Boolean, server_default="false"),
        sa.Column("during_three_weeks", sa.Boolean, server_default="false"),
        sa.Column("shabbat_blackout", sa.Boolean, server_default="false"),
        sa.Column("city", sa.String(100)),
        sa.Column("state", sa.String(50)),
        sa.Column("guest_count_approx", sa.Integer),
        sa.Column("gender_separation", sa.Boolean, server_default="true"),
        sa.Column("notes", sa.Text),
        sa.Column("status", sa.String(50), server_default="planning"),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime, server_default=sa.text("NOW()")),
    )

    # ── outreach_requests ─────────────────────────────────────────────────────
    op.create_table(
        "outreach_requests",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("event_id", UUID(as_uuid=True), sa.ForeignKey("events.id", ondelete="CASCADE"), nullable=False),
        sa.Column("vendor_id", UUID(as_uuid=True), sa.ForeignKey("vendors.id"), nullable=False),
        sa.Column("email_sent_at", sa.DateTime),
        sa.Column("email_message_id", sa.String(255)),
        sa.Column("email_subject", sa.String(500)),
        sa.Column("email_body", sa.Text),
        sa.Column("status", sa.String(50), server_default="pending"),
        sa.Column("follow_up_sent_at", sa.DateTime),
        sa.Column("follow_up_count", sa.Integer, server_default="0"),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime, server_default=sa.text("NOW()")),
    )

    # ── vendor_responses ──────────────────────────────────────────────────────
    op.create_table(
        "vendor_responses",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("outreach_request_id", UUID(as_uuid=True), sa.ForeignKey("outreach_requests.id"), nullable=False),
        sa.Column("vendor_id", UUID(as_uuid=True), sa.ForeignKey("vendors.id"), nullable=False),
        sa.Column("event_id", UUID(as_uuid=True), sa.ForeignKey("events.id"), nullable=False),
        sa.Column("raw_email_body", sa.Text, nullable=False),
        sa.Column("received_at", sa.DateTime, nullable=False),
        sa.Column("from_email", sa.String(255)),
        sa.Column("is_available", sa.Boolean),
        sa.Column("quoted_price", sa.Numeric(12, 2)),
        sa.Column("price_type", sa.String(50)),
        sa.Column("price_min", sa.Numeric(12, 2)),
        sa.Column("price_max", sa.Numeric(12, 2)),
        sa.Column("conditions", sa.Text),
        sa.Column("vendor_notes", sa.Text),
        sa.Column("parsed_at", sa.DateTime),
        sa.Column("parse_confidence", sa.String(20)),
        sa.Column("needs_human_review", sa.Boolean, server_default="false"),
        sa.Column("review_reason", sa.Text),
        sa.Column("reviewed_by", UUID(as_uuid=True), sa.ForeignKey("users.id")),
        sa.Column("reviewed_at", sa.DateTime),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("NOW()")),
    )

    # ── event_vendor_selections ───────────────────────────────────────────────
    op.create_table(
        "event_vendor_selections",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("event_id", UUID(as_uuid=True), sa.ForeignKey("events.id"), nullable=False),
        sa.Column("vendor_id", UUID(as_uuid=True), sa.ForeignKey("vendors.id"), nullable=False),
        sa.Column("category_id", UUID(as_uuid=True), sa.ForeignKey("vendor_categories.id"), nullable=False),
        sa.Column("vendor_response_id", UUID(as_uuid=True), sa.ForeignKey("vendor_responses.id")),
        sa.Column("status", sa.String(50), server_default="shortlisted"),
        sa.Column("organiser_notes", sa.Text),
        sa.Column("created_at", sa.DateTime, server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime, server_default=sa.text("NOW()")),
    )

    # ── client_reports ────────────────────────────────────────────────────────
    op.create_table(
        "client_reports",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("event_id", UUID(as_uuid=True), sa.ForeignKey("events.id"), nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("share_token", sa.String(100), unique=True),
        sa.Column("pdf_url", sa.Text),
        sa.Column("generated_at", sa.DateTime, server_default=sa.text("NOW()")),
        sa.Column("last_viewed_at", sa.DateTime),
        sa.Column("is_active", sa.Boolean, server_default="true"),
    )


def downgrade() -> None:
    op.drop_table("client_reports")
    op.drop_table("event_vendor_selections")
    op.drop_table("vendor_responses")
    op.drop_table("outreach_requests")
    op.drop_table("events")
    op.drop_table("vendors")
    op.drop_table("vendor_categories")
    op.drop_table("clients")
    op.drop_table("users")
