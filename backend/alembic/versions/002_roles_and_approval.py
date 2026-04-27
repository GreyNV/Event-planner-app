"""Roles, approval flow, portal link, thread bodies, scraper metadata

Revision ID: 002
Revises: 001
Create Date: 2026-04-27

Changes:
  users            — role, account_status, approved_by, approved_at
  clients          — portal_user_id (FK → users, for client-portal login)
  outreach_requests — follow_up_bodies JSONB (email thread history)
  vendors          — source, scrape_date + UNIQUE(business_name, address)
  seed             — first admin user from ADMIN_EMAIL / ADMIN_PASSWORD env vars
"""
import os
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = "002"
down_revision = "001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ── 1.1  Role system on users ─────────────────────────────────────────────
    op.add_column("users", sa.Column(
        "role",
        sa.String(20),
        nullable=False,
        server_default="organiser",
    ))
    op.add_column("users", sa.Column(
        "account_status",
        sa.String(30),
        nullable=False,
        server_default="active",
    ))
    op.add_column("users", sa.Column(
        "approved_by",
        UUID(as_uuid=True),
        nullable=True,
    ))
    op.add_column("users", sa.Column(
        "approved_at",
        sa.DateTime,
        nullable=True,
    ))

    # Self-referencing FK: approved_by → users.id
    op.create_foreign_key(
        "fk_users_approved_by",
        "users", "users",
        ["approved_by"], ["id"],
        ondelete="SET NULL",
    )

    # CHECK constraints to enforce the allowed values
    op.create_check_constraint(
        "ck_users_role",
        "users",
        "role IN ('admin', 'organiser', 'client')",
    )
    op.create_check_constraint(
        "ck_users_account_status",
        "users",
        "account_status IN ('pending_approval', 'active', 'deactivated')",
    )

    # ── 1.2  Client portal link ───────────────────────────────────────────────
    # Allows a client-role user account to be linked to a clients record
    op.add_column("clients", sa.Column(
        "portal_user_id",
        UUID(as_uuid=True),
        nullable=True,
    ))
    op.create_foreign_key(
        "fk_clients_portal_user",
        "clients", "users",
        ["portal_user_id"], ["id"],
        ondelete="SET NULL",
    )

    # ── 1.3  Follow-up email bodies on outreach_requests ─────────────────────
    # Stores [{sent_at, subject, body}, ...] so the thread view can render them
    op.add_column("outreach_requests", sa.Column(
        "follow_up_bodies",
        JSONB,
        nullable=False,
        server_default=sa.text("'[]'::jsonb"),
    ))

    # ── 1.4  Scraper metadata on vendors ──────────────────────────────────────
    op.add_column("vendors", sa.Column("source", sa.String(50), nullable=True))
    op.add_column("vendors", sa.Column("scrape_date", sa.DateTime, nullable=True))

    # ── 1.5  Unique constraint — required for idempotent scraper upsert ───────
    # NULL address values are excluded from uniqueness checks by PostgreSQL,
    # so vendors without an address won't conflict with each other.
    op.create_unique_constraint(
        "uq_vendors_name_address",
        "vendors",
        ["business_name", "address"],
    )

    # ── 1.6  Seed first admin user ────────────────────────────────────────────
    # Only runs if ADMIN_EMAIL and ADMIN_PASSWORD are set in the environment.
    # Safe to re-run — ON CONFLICT DO NOTHING skips if email already exists.
    admin_email = os.getenv("ADMIN_EMAIL")
    admin_password = os.getenv("ADMIN_PASSWORD")

    if admin_email and admin_password:
        from passlib.context import CryptContext
        pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
        password_hash = pwd_context.hash(admin_password)

        conn = op.get_bind()
        conn.execute(
            sa.text("""
                INSERT INTO users (email, password_hash, full_name, role, account_status)
                VALUES (:email, :password_hash, 'Platform Admin', 'admin', 'active')
                ON CONFLICT (email) DO NOTHING
            """),
            {"email": admin_email, "password_hash": password_hash},
        )
    else:
        print(
            "\n[migration 002] ADMIN_EMAIL / ADMIN_PASSWORD not set — "
            "skipping admin seed. Create an admin manually via the API or "
            "re-run with those env vars present.\n"
        )


def downgrade() -> None:
    # Reverse in the opposite order of creation
    op.drop_constraint("uq_vendors_name_address", "vendors", type_="unique")
    op.drop_column("vendors", "scrape_date")
    op.drop_column("vendors", "source")

    op.drop_column("outreach_requests", "follow_up_bodies")

    op.drop_constraint("fk_clients_portal_user", "clients", type_="foreignkey")
    op.drop_column("clients", "portal_user_id")

    op.drop_constraint("ck_users_account_status", "users", type_="check")
    op.drop_constraint("ck_users_role", "users", type_="check")
    op.drop_constraint("fk_users_approved_by", "users", type_="foreignkey")
    op.drop_column("users", "approved_at")
    op.drop_column("users", "approved_by")
    op.drop_column("users", "account_status")
    op.drop_column("users", "role")
