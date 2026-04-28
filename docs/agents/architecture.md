# Data Architecture

## Table Overview

| Table | Purpose | Owner FK |
|-------|---------|----------|
| `users` | All user accounts (admin/organiser/client) | — |
| `clients` | Wedding couple records | `user_id → users.id` (organiser who owns them) |
| `events` | Individual wedding events | `user_id → users.id`, `client_id → clients.id` |
| `vendor_categories` | Taxonomy (venue, catering, etc.) | — (shared, no owner) |
| `vendors` | Vendor directory | — (shared, no owner) |
| `outreach_requests` | Per-vendor email outreach for an event | `event_id → events.id` |
| `vendor_responses` | Inbound vendor email + Claude parse | `outreach_request_id`, `event_id`, `vendor_id` |
| `event_vendor_selections` | Shortlist/selection tracking | `event_id → events.id` |
| `client_reports` | Generated PDF reports | `event_id`, `user_id → users.id` |

---

## Ownership Chain

The entire data hierarchy hangs off `users.id`:

```
users
 └─ clients          (clients.user_id)
     └─ events       (events.client_id + events.user_id)
         └─ outreach_requests   (outreach_requests.event_id)
             └─ vendor_responses (vendor_responses.outreach_request_id + event_id)
         └─ event_vendor_selections (event_id)
         └─ client_reports          (event_id + user_id)
```

**Scoping rule:** to check ownership of any nested resource, walk up this chain until you reach `user_id` and compare to `current_user.id`. Admins skip this check entirely.

---

## Column Reference

### `users`
```
id              UUID PK
email           VARCHAR(255) UNIQUE NOT NULL
password_hash   TEXT NOT NULL
full_name       VARCHAR(255) NOT NULL
phone           VARCHAR(50)
-- Added in migration 002:
role            ENUM('admin','organiser','client') NOT NULL DEFAULT 'organiser'
account_status  ENUM('pending_approval','active','deactivated') NOT NULL DEFAULT 'active'
approved_by     UUID FK→users (nullable)
approved_at     TIMESTAMP (nullable)
created_at      TIMESTAMP
updated_at      TIMESTAMP
```

### `clients`
```
id                    UUID PK
user_id               UUID FK→users ON DELETE CASCADE  ← organiser owner
chosson_name          VARCHAR(255) NOT NULL
kallah_name           VARCHAR(255) NOT NULL
chosson_family        VARCHAR(255)
kallah_family         VARCHAR(255)
primary_contact_name  VARCHAR(255)
primary_contact_phone VARCHAR(50)
primary_contact_email VARCHAR(255)
denomination          VARCHAR(100) DEFAULT 'Ashkenazi Orthodox'
community_notes       TEXT
total_budget          NUMERIC(12,2)
currency              VARCHAR(10) DEFAULT 'USD'
status                VARCHAR(50) DEFAULT 'active'
-- Added in migration 002:
portal_user_id        UUID FK→users SET NULL (nullable) ← client-role user login link
created_at / updated_at
```

### `events`
```
id                  UUID PK
client_id           UUID FK→clients ON DELETE CASCADE
user_id             UUID FK→users
name                VARCHAR(255) NOT NULL
event_type          VARCHAR(100)   -- chuppah | tish | reception | sheva_brachot
event_date          DATE NOT NULL
start_time          TIME
end_time            TIME
is_motzei_shabbat   BOOLEAN DEFAULT false
havdalah_buffer     BOOLEAN DEFAULT false
during_sefirah      BOOLEAN DEFAULT false
during_three_weeks  BOOLEAN DEFAULT false
shabbat_blackout    BOOLEAN DEFAULT false
city                VARCHAR(100)
state               VARCHAR(50)
guest_count_approx  INTEGER
gender_separation   BOOLEAN DEFAULT true
notes               TEXT
status              VARCHAR(50) DEFAULT 'planning'
created_at / updated_at
```

### `vendor_categories` (seeded, do not modify via app)
```
id            UUID PK
name          VARCHAR(100) NOT NULL
slug          VARCHAR(100) UNIQUE NOT NULL
requires_kosher     BOOLEAN DEFAULT false
requires_mechitza   BOOLEAN DEFAULT false
sort_order    INTEGER DEFAULT 0
```
Seeded slugs: `venue`, `catering`, `music`, `photography`, `videography`, `decoration`, `flowers`, `transportation`, `officiant`, `stationery`

### `vendors`
```
id                        UUID PK
category_id               UUID FK→vendor_categories
business_name             VARCHAR(255) NOT NULL
contact_name              VARCHAR(255)
email                     VARCHAR(255)
phone                     VARCHAR(50)
website                   VARCHAR(255)
address                   TEXT
city                      VARCHAR(100)
state                     VARCHAR(50)
serves_regions            ARRAY(VARCHAR)
-- Kosher compliance:
kosher_certified          BOOLEAN
kashrus_authority         VARCHAR(100)
kashrus_certificate_url   TEXT
chalav_yisrael            BOOLEAN
pas_yisrael               BOOLEAN
glatt                     BOOLEAN
-- Venue compliance:
mechitza_available        BOOLEAN
mechitza_type             VARCHAR(50)
separate_entrances        BOOLEAN
shabbat_elevator          BOOLEAN
eruv_coverage             BOOLEAN
-- Specialty:
jewish_repertoire         BOOLEAN   -- music
shomer_shabbat            BOOLEAN   -- music
female_photographer_available BOOLEAN
-- Admin-only verification (NEVER overwrite from scraper/import):
kashrus_verified          BOOLEAN DEFAULT false
kashrus_verified_by       VARCHAR(100)
kashrus_verified_at       TIMESTAMP
kashrus_verification_status VARCHAR(50)
notes                     TEXT
is_active                 BOOLEAN DEFAULT true
-- Added in migration 002:
source                    VARCHAR(50)   -- google_places|yelp|theknot|weddingwire|manual
scrape_date               TIMESTAMP
-- Added in migration 002 (constraint):
UNIQUE (business_name, address)
created_at / updated_at
```

### `outreach_requests`
```
id                UUID PK
event_id          UUID FK→events ON DELETE CASCADE
vendor_id         UUID FK→vendors
email_sent_at     TIMESTAMP
email_message_id  VARCHAR(255)
email_subject     VARCHAR(500)
email_body        TEXT
status            VARCHAR(50) DEFAULT 'pending'
                  -- pending|sent|responded|parsed|needs_review|unavailable|no_response
follow_up_sent_at TIMESTAMP
follow_up_count   INTEGER DEFAULT 0
-- Added in migration 002:
follow_up_bodies  JSONB DEFAULT '[]'
                  -- array of {sent_at: ISO8601, subject: str, body: str}
created_at / updated_at
```

### `vendor_responses`
```
id                    UUID PK
outreach_request_id   UUID FK→outreach_requests
vendor_id             UUID FK→vendors
event_id              UUID FK→events
-- Raw inbound:
raw_email_body        TEXT NOT NULL
received_at           TIMESTAMP NOT NULL
from_email            VARCHAR(255)
-- Claude-parsed fields:
is_available          BOOLEAN
quoted_price          NUMERIC(12,2)
price_type            VARCHAR(50)   -- per_head|flat|hourly|range
price_min             NUMERIC(12,2)
price_max             NUMERIC(12,2)
conditions            TEXT
vendor_notes          TEXT
-- Parse metadata:
parsed_at             TIMESTAMP
parse_confidence      VARCHAR(20)   -- high|medium|low
needs_human_review    BOOLEAN DEFAULT false
review_reason         TEXT
reviewed_by           UUID FK→users
reviewed_at           TIMESTAMP
created_at
```

### `event_vendor_selections`
```
id                UUID PK
event_id          UUID FK→events
vendor_id         UUID FK→vendors
category_id       UUID FK→vendor_categories
vendor_response_id UUID FK→vendor_responses (nullable)
status            VARCHAR(50)   -- shortlisted|selected|rejected
organiser_notes   TEXT
created_at / updated_at
```

### `client_reports`
```
id            UUID PK
event_id      UUID FK→events
user_id       UUID FK→users
share_token   VARCHAR UNIQUE    ← public download token, no auth required
pdf_url       TEXT
generated_at  TIMESTAMP
last_viewed_at TIMESTAMP
is_active     BOOLEAN DEFAULT true
```

---

## Alembic Conventions

- Files in `backend/alembic/versions/` named `00N_description.py`
- `revision`, `down_revision`, `branch_labels`, `depends_on` headers required
- Run: `alembic upgrade head` from `backend/`
- Current head: `002_roles_and_approval` (after Phase 1 is applied)
- Never alter tables outside of migration files
