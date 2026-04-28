# Roles, Permissions & Ownership Scoping

## Role Overview

| Role | Created by | Account status on creation | Home route |
|------|-----------|---------------------------|------------|
| `admin` | Migration seed or another admin | `active` immediately | `/admin` |
| `organiser` | Self-register via `POST /auth/register` | `pending_approval` until admin approves | `/dashboard` |
| `client` | Admin or organiser via `POST /admin/users` | `active` immediately | `/client-portal` |

---

## What Each Role Can Do

### admin
- Full visibility across all organisers, clients, events, vendors
- Approve and deactivate organiser accounts
- Create accounts of any role directly (no approval flow)
- Update kashrus verification fields on vendors (`PATCH /vendors/{id}/kashrus`)
- Everything an organiser can do

### organiser
- Self-register — account is `pending_approval` until admin approves
- Cannot log in while `pending_approval` or `deactivated`
- Create and manage their own clients and events
- Add vendors to directory, run outreach workflows
- **Only** sees their own clients and events (enforced by `user_id` scoping)
- Cannot access other organisers' clients, events, outreach, or threads
- Cannot update kashrus verification fields

### client
- Account created by admin/organiser only (no self-register)
- Linked to a `clients` record via `clients.portal_user_id = users.id`
- Can view their own event summary (no vendor quotes, no outreach details)
- Can edit: `chosson_name`, `kallah_name`, `chosson_family`, `kallah_family`, `primary_contact_*`, `total_budget`, `community_notes`
- Can download their report via share token
- Cannot see any other client's data

---

## Account Status Lifecycle

```
[self-register]
      ↓
pending_approval ──(admin approves)──→ active ──(admin deactivates)──→ deactivated
                 ←─(admin rejects = deactivate)
```

- `get_current_user` checks `account_status == 'active'` after verifying JWT. Non-active accounts get HTTP 403: `"Account pending approval or deactivated"`.
- A valid JWT for a deactivated account is still rejected at the dependency level.

---

## JWT Payload

```json
{
  "sub": "<user_uuid>",
  "role": "admin | organiser | client",
  "type": "access",
  "exp": 1234567890
}
```

- Role is written into the token at login time from the DB `users.role` field.
- **Always verify role from DB user object** in `get_current_user` — do not trust the token's role claim alone, since tokens can be long-lived. The DB is the source of truth.
- `create_access_token(user_id, role)` — role added as parameter in Phase 2.

---

## Ownership Scoping Rule

**Every endpoint that accepts a resource ID must enforce ownership.**

### The rule in one line
> If `user.role == 'admin'` → no filter. Otherwise → `WHERE user_id = current_user.id` (or chain to it).

### Implementation pattern (`security.py`)

```python
async def assert_owns_client(client_id: str, user: User, db: AsyncSession) -> Client:
    if user.role == 'admin':
        result = await db.execute(select(Client).where(Client.id == client_id))
    else:
        result = await db.execute(
            select(Client).where(Client.id == client_id, Client.user_id == user.id)
        )
    client = result.scalar_one_or_none()
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")  # always 404
    return client

async def assert_owns_event(event_id: str, user: User, db: AsyncSession) -> Event:
    if user.role == 'admin':
        result = await db.execute(select(Event).where(Event.id == event_id))
    else:
        result = await db.execute(
            select(Event).where(Event.id == event_id, Event.user_id == user.id)
        )
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event
```

### Nested resource ownership (outreach, responses, selections, reports)
These do not have a direct `user_id` column. Ownership is checked by joining through the event:

```python
# Example: assert ownership of an outreach request
result = await db.execute(
    select(OutreachRequest)
    .join(Event, OutreachRequest.event_id == Event.id)
    .where(
        OutreachRequest.id == outreach_id,
        (Event.user_id == user.id) if user.role != 'admin' else True
    )
)
```

### List endpoint pattern
```python
# Organiser sees only their own; admin sees all
q = select(Client)
if current_user.role != 'admin':
    q = q.where(Client.user_id == current_user.id)
```

### Why 404 not 403?
Returning 403 ("Forbidden") on a direct-ID endpoint confirms the record exists. Returning 404 gives nothing away — the requesting user cannot distinguish "record doesn't exist" from "record exists but isn't yours." This is the correct pattern for multi-tenant APIs.

---

## Route Guards — FastAPI Dependency Usage

```python
# Apply to a router (all routes in file)
router = APIRouter(dependencies=[Depends(require_organiser)])

# Apply to a single endpoint
@router.get("/{id}")
async def get_thing(id: str, user: User = Depends(require_organiser), db=Depends(get_db)):
    ...

# Admin-only
@router.patch("/{id}/kashrus")
async def update_kashrus(id: str, user: User = Depends(require_admin), db=Depends(get_db)):
    ...

# Client portal
@router.get("/me")
async def get_my_profile(user: User = Depends(require_client), db=Depends(get_db)):
    ...
```

---

## Client Portal Linking

When an organiser (or admin) wants to give a couple portal access:
1. Create a user via `POST /admin/users` with `role=client`, `email=<couple email>`, `password=<temp>`
   — this returns `{ id, email, ... }` with the new user's `id`
2. **Manually** set `clients.portal_user_id = new_user.id` via `PUT /clients/{client_id}` (organiser) or direct DB update
   — **`POST /admin/users` does NOT auto-link to a clients record**
3. Client logs in → JWT role = `client` → redirected to `/client-portal`
4. `GET /client-portal/me` finds `clients` record where `portal_user_id = current_user.id`

If `clients.portal_user_id` is null, `GET /client-portal/me` returns 404: `"No client record linked to this account."` — the client sees a prompt to contact their organiser.

---

## Permission Matrix

| Action | admin | organiser | client |
|--------|:-----:|:---------:|:------:|
| Log in while pending_approval | ✗ | ✗ | — |
| Approve/deactivate organiser accounts | ✓ | ✗ | ✗ |
| View all organisers' clients/events | ✓ | ✗ | ✗ |
| Create/manage own clients + events | ✓ | ✓ | ✗ |
| Run outreach workflows | ✓ | ✓ | ✗ |
| View email threads | ✓ | ✓ | ✗ |
| Update kashrus verification fields | ✓ | ✗ | ✗ |
| View own event summary | ✓ | — | ✓ |
| Edit own names/contact/budget | ✓ | — | ✓ |
| Download own report | ✓ | ✓ | ✓ |
| Self-register | — | ✓ | ✗ |
