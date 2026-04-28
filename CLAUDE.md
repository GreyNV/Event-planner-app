# Wedding Vendor Coordination Platform — Agent Index

Orthodox Jewish wedding organiser platform for NY/NJ communities (Brooklyn, Lakewood, Five Towns, Monsey, Queens).

## Quick orientation — read this file, then the specific doc for your task

| Task | Read next |
|------|-----------|
| Data model, table columns, FK chains | `docs/agents/architecture.md` |
| API routes, guards, service layer | `docs/agents/backend.md` |
| Frontend pages, routing, auth context | `docs/agents/frontend.md` |
| Roles, permissions, ownership scoping | `docs/agents/roles.md` |
| Standalone vendor scraper script | `docs/agents/scraper.md` |

---

## Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI (async), SQLAlchemy 2.0 (async), Alembic, PostgreSQL |
| Auth | JWT (HS256, python-jose), bcrypt (passlib), HTTPBearer |
| AI | Anthropic SDK — `anthropic.Anthropic`, model `claude-opus-4-6` |
| Email | SendGrid (send + Inbound Parse webhook) |
| Frontend | React 18, Vite, React Router v6 (HashRouter), TanStack React Query v5, React Hook Form v7, Axios, Tailwind CSS 3 |
| PDF | WeasyPrint + Jinja2 HTML templates |

---

## Folder Map

```
/
├── CLAUDE.md                        ← you are here
├── docs/agents/                     ← agent knowledge files
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py            ← Settings (pydantic-settings, reads .env)
│   │   │   ├── database.py          ← async engine + get_db dependency
│   │   │   └── security.py          ← JWT create/decode, get_current_user, role guards
│   │   ├── models/                  ← SQLAlchemy ORM models (one file per table)
│   │   ├── routers/                 ← FastAPI routers (one file per domain)
│   │   ├── schemas/                 ← Pydantic request/response schemas
│   │   └── services/
│   │       ├── claude_service.py    ← compose_outreach_email, parse_vendor_response, generate_report_narrative
│   │       └── sendgrid_service.py  ← send_outreach_email, send_follow_up_email
│   ├── alembic/
│   │   └── versions/
│   │       ├── 001_initial_schema.py   ← all tables + category seed (done)
│   │       └── 002_roles_and_approval.py  ← roles, approval, threads, scraper cols
│   └── main.py                      ← FastAPI app, router registration, CORS
├── frontend/
│   └── src/
│       ├── api/client.js            ← axios instance + all api modules (dual mock/real)
│       ├── context/AuthContext.jsx  ← auth state, login/logout, token storage
│       ├── components/
│       │   ├── ProtectedRoute.jsx   ← auth gate (update to accept roles prop)
│       │   └── Layout.jsx           ← nav + sidebar wrapper
│       ├── pages/                   ← one file per route
│       └── App.jsx                  ← route declarations (HashRouter)
└── scripts/
    └── vendor_scraper/              ← standalone scraper (see docs/agents/scraper.md)
```

---

## Environment Variables (backend `.env`)

```
DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/jewish_weddings
SECRET_KEY=<long random string>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
REFRESH_TOKEN_EXPIRE_DAYS=30
ANTHROPIC_API_KEY=sk-ant-...
SENDGRID_API_KEY=SG....
SENDGRID_FROM_EMAIL=weddings@yourdomain.com
SENDGRID_FROM_NAME=Jewish Wedding Planner
INBOUND_EMAIL_DOMAIN=yourdomain.com
APP_ENV=development
FRONTEND_URL=http://localhost:5173
REPORT_BASE_URL=http://localhost:8000
ADMIN_EMAIL=admin@yourdomain.com        ← seeded by migration 002
ADMIN_PASSWORD=<secure password>        ← seeded by migration 002
```

Frontend `.env.development`: `VITE_MOCK=true` (in-memory mock, no backend needed)
Frontend `.env.production`: `VITE_MOCK=false` (real backend)

---

## How to Run Locally

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate   # or venv\Scripts\activate on Windows
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload

# Frontend
cd frontend
npm install
npm run dev       # uses VITE_MOCK=true by default
```

---

## Implementation Status

| Feature | Status |
|---------|--------|
| Database schema (8 tables) | Done — migration 001 |
| JWT auth (register/login/refresh) | Done |
| Clients, Events, Vendors CRUD | Done |
| Outreach compose + send (Claude + SendGrid) | Done |
| Inbound email parse (webhook + Claude) | Done |
| Human review queue | Done |
| Report generation (Claude narrative + PDF) | Done |
| All frontend pages | Done |
| User roles (admin/organiser/client) | Done — migrations 002, security.py, routers |
| Ownership scoping enforcement | Done — assert_owns_client/event, 404 pattern |
| Email thread view | Done — GET /outreach/{id}/thread + ThreadView.jsx |
| Admin panel (user management) | Done — /admin router + Admin.jsx |
| Client portal | Done — /client-portal router + ClientPortal.jsx |
| Agent knowledge files | Done — docs/agents/ |
| **Vendor scraper** | **TODO — Phase 11** |

---

## Golden Rules for Any Agent Working on This Codebase

1. **Never overwrite kashrus verification fields** from automated processes. Fields `kashrus_verified`, `kashrus_verified_by`, `kashrus_verified_at`, `kashrus_verification_status` are admin-only and must be preserved during scraper upserts and bulk imports.

2. **Ownership scoping pattern** — organisers see only their own data. Every direct-ID endpoint must include `AND user_id = current_user.id` (or chain through the FK to reach `user_id`). Admins bypass this filter. Return 404 (not 403) when a record is not found for the user — do not confirm the record exists to other users.

3. **No scraping logic in main app** — the vendor scraper lives entirely in `scripts/vendor_scraper/`. It connects to the same DB but is never imported by the FastAPI app.

4. **Alembic only for schema changes** — never alter tables with raw SQL outside of migrations. Add a new `00N_description.py` file in `alembic/versions/`.

5. **Dual mock/real API** — any new API module added to `client.js` must be exported in both `_real` and the mock. Keep mock stubs minimal but present so `VITE_MOCK=true` doesn't crash.

6. **Role claims in JWT** — after Phase 2, access tokens carry `{"sub": user_id, "role": "admin|organiser|client", "type": "access", "exp": ...}`. Always source role from DB user object in `get_current_user`, not from token alone.

7. **Community context** — this platform serves Orthodox Jewish families. Halachic fields (mechitza, chalav yisrael, pas yisrael, gender separation, sefirah/three-weeks restrictions) are first-class data, not cosmetic. Treat them with the same care as financial fields.
