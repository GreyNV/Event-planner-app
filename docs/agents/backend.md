# Backend Reference

## Entry Point & App Setup

`backend/app/main.py` — creates the FastAPI app, registers all routers, configures CORS.
`backend/app/core/database.py` — async SQLAlchemy engine + `get_db` dependency (yields `AsyncSession`).
`backend/app/core/config.py` — `Settings` (pydantic-settings). Import as `from app.core.config import settings`.

---

## Auth Layer (`backend/app/core/security.py`)

```python
hash_password(password)            → str
verify_password(plain, hashed)     → bool
create_access_token(user_id, role) → str   # {sub, role, type:"access", exp}
create_refresh_token(user_id)      → str   # {sub, exp, type:"refresh"}
decode_token(token)                → dict
get_current_user(credentials, db)  → User  # FastAPI dependency; raises 401 on bad token,
                                           # 403 if account_status != 'active'
require_admin(user)                → User  # dependency, 403 if role != 'admin'
require_organiser(user)            → User  # dependency, 403 if role not in ['admin','organiser']
require_client(user)               → User  # dependency, 403 if role != 'client'
```

**Ownership helpers** (also in `security.py`):
```python
async def assert_owns_client(client_id, user, db) → Client
async def assert_owns_event(event_id, user, db)   → Event
# Returns the object if owned (or user is admin). Raises HTTP 404 otherwise.
# Always returns 404, never 403 — don't confirm record exists to wrong user.
```

---

## Router Map

All routers mount under `/api/v1` prefix.

### `routers/auth.py` — prefix `/auth`
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| POST | `/auth/register` | public | Creates organiser; sets `account_status=pending_approval` |
| POST | `/auth/login` | public | Checks account_status; returns `{access_token, refresh_token}` |
| POST | `/auth/refresh` | public | Accepts `{refresh_token}`, re-checks status, returns new token pair |
| GET | `/auth/me` | get_current_user | Returns `UserOut` (id, email, role, account_status) |

### `routers/clients.py` — prefix `/clients`
| Method | Path | Guard | Scope |
|--------|------|-------|-------|
| GET | `/clients` | require_organiser | filters `user_id=current` (admin sees all) |
| POST | `/clients` | require_organiser | sets `user_id=current` |
| GET | `/clients/{id}` | require_organiser | assert_owns_client |
| PUT | `/clients/{id}` | require_organiser | assert_owns_client |
| DELETE | `/clients/{id}` | require_organiser | assert_owns_client; soft-delete (status→cancelled) |
| GET | `/clients/{id}/events` | require_organiser | assert_owns_client |

### `routers/events.py` — prefix `/events`
| Method | Path | Guard | Scope |
|--------|------|-------|-------|
| GET | `/events` | require_organiser | filters `user_id=current` (admin sees all) |
| POST | `/events` | require_organiser | sets `user_id=current` |
| GET | `/events/{id}` | require_organiser | assert_owns_event |
| PUT | `/events/{id}` | require_organiser | assert_owns_event |
| DELETE | `/events/{id}` | require_organiser | assert_owns_event |
| GET | `/events/{id}/dashboard` | require_organiser | assert_owns_event; counts outreach/responses |
| GET | `/events/{id}/vendors` | require_organiser | assert_owns_event |
| POST | `/events/{id}/vendors` | require_organiser | assert_owns_event |

### `routers/vendors.py` — prefix `/vendors`
Vendor directory is **shared** — no organiser scoping on reads.
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| GET | `/vendors` | require_organiser | filters: category, city, kosher_certified, mechitza_available, is_active |
| POST | `/vendors` | require_organiser | single create |
| GET | `/vendors/{id}` | require_organiser | |
| PUT | `/vendors/{id}` | require_organiser | |
| POST | `/vendors/bulk` | require_organiser | CSV bulk import, max 500 |
| GET | `/vendors/{id}/history` | require_organiser | vendor_responses for this vendor |
| PATCH | `/vendors/{id}/kashrus` | **require_admin** | moved from vendor router in Phase 3 |

### `routers/outreach.py` — prefix `/outreach`
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| POST | `/outreach/compose` | require_organiser | calls claude_service.compose_outreach_email |
| POST | `/outreach/send` | require_organiser | sends list via SendGrid |
| POST | `/outreach/send/{id}` | require_organiser | sends single |
| POST | `/outreach/follow-up/{id}` | require_organiser | sends follow-up; appends `{sent_at, subject, body}` to `follow_up_bodies` JSONB |
| GET | `/outreach/event/{eventId}` | require_organiser | assert_owns_event |
| GET | `/outreach/{id}` | require_organiser | assert_owns_event (via outreach→event) |
| GET | `/outreach/{id}/thread` | require_organiser | chronological thread (outreach_sent + follow_ups + vendor_replies) |

### `routers/responses.py` — prefix `/responses`
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| GET | `/responses/event/{eventId}` | require_organiser | assert_owns_event |
| GET | `/responses/review-queue` | require_organiser | needs_human_review=true, unreviewed |
| PATCH | `/responses/{id}/review` | require_organiser | marks reviewed_by/at |
| GET | `/responses/{id}` | require_organiser | ownership via response→event |

### `routers/selections.py` — prefix `/selections`
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| POST | `/selections` | require_organiser | |
| PUT | `/selections/{id}` | require_organiser | |
| GET | `/selections/event/{eventId}` | require_organiser | assert_owns_event |

### `routers/reports.py` — prefix `/reports`
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| POST | `/reports/generate/{eventId}` | require_organiser | calls claude_service.generate_report_narrative + WeasyPrint |
| GET | `/reports/{id}` | require_organiser | ownership via report.user_id |
| GET | `/reports/share/{token}` | **public** | no auth — share link for client |

### `routers/categories.py` — prefix `/categories`
| Method | Path | Guard |
|--------|------|-------|
| GET | `/categories` | require_organiser |

### `routers/webhook.py` — prefix `/webhook`
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| POST | `/webhook/inbound-email` | **public** | SendGrid Inbound Parse; calls claude_service.parse_vendor_response |

### `routers/admin.py` — prefix `/admin`
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| GET | `/admin/users` | require_admin | all users, filterable by role + account_status |
| POST | `/admin/users` | require_admin | create any role, status=active immediately |
| PATCH | `/admin/users/{id}/approve` | require_admin | pending_approval → active; sets approved_by/at |
| PATCH | `/admin/users/{id}/deactivate` | require_admin | any status → deactivated |
| PATCH | `/admin/vendors/{id}/kashrus` | require_admin | sets kashrus_verified_by/at automatically |

### `routers/client_portal.py` — prefix `/client-portal`
| Method | Path | Guard | Notes |
|--------|------|-------|-------|
| GET | `/client-portal/me` | require_client | finds clients record via portal_user_id |
| PATCH | `/client-portal/me` | require_client | editable fields only (names, contact, budget, community_notes) |
| GET | `/client-portal/report` | require_client | returns share_token for their event report |

---

## Service Layer

### `services/claude_service.py`
All functions are **synchronous** (Anthropic SDK sync client). Model: `claude-opus-4-6`.

```python
compose_outreach_email(event: dict, client_data: dict, vendor: dict, organiser_email: str) -> dict
# Returns: {"subject": str, "body": str}
# Used by: POST /outreach/compose

parse_vendor_response(email_body: str) -> dict
# Returns: {is_available, quoted_price, price_type, price_min, price_max,
#           conditions, vendor_notes, confidence, needs_review, review_reason}
# Used by: POST /webhook/inbound-email

generate_report_narrative(report_data: dict) -> str
# Returns: plain text narrative (~500 words)
# Used by: POST /reports/generate/{eventId}
```

Prompts are embedded as module-level string constants (`COMPOSE_SYSTEM`, etc.) — not in separate files.

### `services/sendgrid_service.py`
```python
send_outreach_email(to_email, to_name, subject, body, outreach_request_id) -> message_id
# Reply-to: outreach+{outreach_request_id}@{INBOUND_EMAIL_DOMAIN}
# This routes vendor replies back through the webhook.

send_follow_up_email(to_email, to_name, original_subject, original_body, outreach_request_id) -> message_id
```

---

## Thread Endpoint Response Shape (Phase 6)

`GET /outreach/{id}/thread` returns:
```json
[
  {
    "type": "outreach_sent",
    "at": "2026-04-01T10:00:00Z",
    "from_email": "organiser@domain.com",
    "subject": "Availability enquiry — Cohen/Levy Wedding",
    "body": "Dear Riverside Hall..."
  },
  {
    "type": "follow_up",
    "at": "2026-04-08T10:00:00Z",
    "from_email": null,
    "subject": "Following up — Cohen/Levy Wedding",
    "body": "Just checking in..."
  },
  {
    "type": "vendor_reply",
    "at": "2026-04-09T14:22:00Z",
    "from_email": "info@riversidehall.com",
    "body": "Thank you for reaching out...",
    "parsed": {
      "is_available": true,
      "quoted_price": 4500.00,
      "price_type": "flat",
      "conditions": "Requires 50% deposit",
      "parse_confidence": "high"
    }
  }
]
```
Sorted ascending by `at`. Sources: `outreach_requests.email_body/sent_at`, `outreach_requests.follow_up_bodies[]`, `vendor_responses.raw_email_body/received_at`.

---

## SQLAlchemy Patterns

```python
# Async query pattern (used everywhere)
result = await db.execute(select(Model).where(Model.id == some_id))
obj = result.scalar_one_or_none()

# Eager load relationships
result = await db.execute(
    select(OutreachRequest).options(selectinload(OutreachRequest.vendor)).where(...)
)

# Flush (get ID before commit, within same transaction)
db.add(obj)
await db.flush()

# Transactions committed by database middleware on request end
# No explicit db.commit() in routers — handled by get_db dependency context manager
```
