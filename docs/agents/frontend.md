# Frontend Reference

## Stack
React 18 + Vite | React Router v6 (HashRouter) | TanStack React Query v5 | React Hook Form v7 | Axios | Tailwind CSS 3

---

## File Map

```
frontend/src/
├── App.jsx                          ← route declarations, AuthProvider wrapper
├── api/
│   └── client.js                   ← axios instance + all api modules (dual mock/real)
├── context/
│   └── AuthContext.jsx             ← auth state, login/logout, role decode
├── components/
│   ├── ProtectedRoute.jsx          ← auth + role gate; accepts optional roles prop
│   ├── Layout.jsx                  ← role-conditional sidebar nav + <Outlet />
│   ├── ThreadView.jsx              ← slide-over email thread panel
│   └── shared/
│       ├── Badge.jsx               ← status/role badge (variants: green/yellow/red/blue/purple/gray)
│       └── LoadingSpinner.jsx
├── mocks/
│   └── mockApi.js                  ← in-memory mock matching client.js interface exactly
└── pages/
    ├── Login.jsx                   ← sign-in + register toggle; handles pending_approval 403
    ├── Dashboard.jsx               ← organiser home: active clients, upcoming events, review queue link
    ├── Clients.jsx                 ← paginated client list
    ├── ClientDetail.jsx            ← single client profile
    ├── Events.jsx                  ← event list
    ├── EventDashboard.jsx          ← event detail + outreach threads table + vendor quotes
    ├── OutreachCompose.jsx         ← 3-step: select vendors → review drafts → send
    ├── Vendors.jsx                 ← vendor list with filters
    ├── VendorDetail.jsx            ← single vendor detail
    ├── VendorImport.jsx            ← CSV bulk import
    ├── ReviewQueue.jsx             ← responses needing human review
    ├── ReportView.jsx              ← generated report + share link
    ├── Admin.jsx                   ← admin dashboard: pending approvals, all users, create user
    └── ClientPortal.jsx            ← client self-service: events, editable profile, reports
```

---

## Routing (`App.jsx`)

Uses `HashRouter` — all routes are hash-based (`/#/dashboard`). Do not change to `BrowserRouter`.

```
/login                               → <Login />               (public)

ProtectedRoute roles=['organiser','admin']
  Layout
    /dashboard                       → <Dashboard />
    /clients                         → <Clients />
    /clients/:id                     → <ClientDetail />
    /events                          → <Events />
    /events/:id                      → <EventDashboard />
    /events/:id/outreach             → <OutreachCompose />
    /vendors                         → <Vendors />
    /vendors/:id                     → <VendorDetail />
    /vendors/import                  → <VendorImport />
    /review-queue                    → <ReviewQueue />
    /reports/:eventId                → <ReportView />

ProtectedRoute roles=['admin']
  Layout
    /admin                           → <Admin />

ProtectedRoute roles=['client']
  Layout
    /client-portal                   → <ClientPortal />

ProtectedRoute (any authenticated)
    /                                → redirect /dashboard

*                                    → redirect /
```

**Post-login redirect** (decoded from JWT payload in `Login.jsx`):
```
role === 'admin'     → navigate('/admin')
role === 'organiser' → navigate('/dashboard')
role === 'client'    → navigate('/client-portal')
```

**Wrong-role redirect** (in `ProtectedRoute`): authenticated user hitting a route they don't have access to → redirected to their own home, not to `/login`.

---

## AuthContext (`context/AuthContext.jsx`)

```js
const { user, login, register, logout, isAuthenticated, isAdmin, isOrganiser, isClient } = useAuth()

// user = { id: uuid, email: string, role: 'admin'|'organiser'|'client' }
//   decoded from JWT payload on login; persisted to localStorage

// login(email, password)  → stores tokens + user; returns raw API response data (for role-based redirect)
// register(formData)      → POST /auth/register only; does NOT auto-login (account is pending_approval)
// logout()                → clears localStorage, sets user null
// isAdmin/isOrganiser/isClient → derived booleans, always consistent with user.role
```

JWT payload shape: `{ sub: uuid, role: string, type: "access", exp: number }`
Role is decoded via: `JSON.parse(atob(token.split('.')[1])).role`

---

## ProtectedRoute (`components/ProtectedRoute.jsx`)

```jsx
// No roles prop → any authenticated user passes
<ProtectedRoute />

// With roles prop → must be authenticated AND role must be in the list
<ProtectedRoute roles={['organiser', 'admin']} />

// Behaviour:
//   Not authenticated          → <Navigate to="/login" />
//   Wrong role (authenticated) → <Navigate to={ROLE_HOME[user.role]} />
//   Passes                     → <Outlet />
```

---

## Layout (`components/Layout.jsx`)

Shows role-appropriate sidebar nav — reads `isAdmin`, `isClient` from `useAuth()`:
- **Organiser**: Dashboard, Clients, Events, Vendors, Import Vendors, Review Queue
- **Admin**: Admin Panel, Vendors, Import Vendors, Review Queue
- **Client**: My Portal

Displays role label + email in sidebar footer.

---

## ThreadView (`components/ThreadView.jsx`)

Slide-over panel. **Not a route** — rendered inline within `EventDashboard`.

```jsx
<ThreadView
  outreachId="uuid"          // required — fetches GET /outreach/{id}/thread
  vendorName="Ateres Chynka" // shown in panel header
  subject="Availability..."  // shown in panel header
  status="sent"              // controls footer actions (pending→Send, sent→Follow-up)
  onClose={() => {}}         // called to close the panel
  onFollowUp={() => {}}      // called after send/follow-up succeeds (triggers upstream refetch)
/>
```

React Query cache key: `['outreach-thread', outreachId]`

Renders three event types from the thread array:
- `outreach_sent` — blue-tinted pre block with subject + body
- `follow_up` — indigo-tinted, labeled "Follow-up sent"
- `vendor_reply` — raw email pre block + amber **Claude extracted** card (availability, price, conditions, confidence badge)

Footer shows **📤 Send Email** when `status==='pending'`, **🔁 Send Follow-up** when `status==='sent'|'no_response'`.

---

## API Client (`api/client.js`)

Single axios instance at `baseURL: '/api/v1'`. Auto-attaches Bearer token. On 401 → attempts token refresh → on failure clears localStorage and redirects to `/#/login`.

Toggle: `VITE_MOCK=true` (`.env.development`) → uses `src/mocks/mockApi.js` in-memory mock.

### Exported modules (both real + mock)

```js
authApi
  .login(data)                        POST /auth/login
  .register(data)                     POST /auth/register

clientsApi
  .list(params)  .get(id)  .create(data)  .update(id,data)  .delete(id)  .events(id)

eventsApi
  .list(params)  .get(id)  .dashboard(id)  .create(data)  .update(id,data)
  .delete(id)  .vendors(id)  .addVendor(id,data)

vendorsApi
  .list(params)  .get(id)  .create(data)  .update(id,data)
  .history(id)  .bulkCreate(data)
  .updateKashrus(id,data)             ← frontend still calls this; routes to admin router on backend

categoriesApi
  .list()

outreachApi
  .compose(data)  .send(data)  .sendSingle(id)  .followUp(id)
  .listForEvent(eventId)  .get(id)
  .thread(id)                         GET /outreach/{id}/thread

responsesApi
  .listForEvent(eventId)  .reviewQueue()  .review(id,data)  .get(id)

selectionsApi
  .create(data)  .update(id,data)  .listForEvent(eventId)

reportsApi
  .generate(eventId)  .get(id)

adminApi
  .listUsers(params)                  GET  /admin/users
  .createUser(data)                   POST /admin/users
  .approveUser(id)                    PATCH /admin/users/{id}/approve
  .deactivateUser(id)                 PATCH /admin/users/{id}/deactivate
  .updateKashrus(id, data)            PATCH /admin/vendors/{id}/kashrus

clientPortalApi
  .me()                               GET   /client-portal/me
  .updateMe(data)                     PATCH /client-portal/me
  .reports()                          GET   /client-portal/report
```

**Rule:** any new api module must be exported from both `_real` and `mockModule` objects. Add minimal stubs to `mockApi.js` so `VITE_MOCK=true` never crashes.

---

## React Query Patterns

```jsx
// Query
const { data, isLoading } = useQuery({
  queryKey: ['clients'],
  queryFn: () => clientsApi.list().then(r => r.data),
})

// Mutation with cache invalidation
const mutation = useMutation({
  mutationFn: (data) => clientsApi.create(data),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clients'] }),
})
```

Cache key conventions:
- Lists: `['resource']` or `['resource', parentId]`
- Single items: `['resource', id]`
- Thread: `['outreach-thread', outreachId]`
- Admin users: `['admin-users', filterKey]`
- Client portal: `['client-portal-me']`, `['client-portal-reports']`

---

## Pages — Implemented Summary

### `pages/Admin.jsx`
Three tabs: **Pending Approvals** | **All Users** | **Create User**
- Pending: approve / reject (deactivate) buttons inline; badge count on tab label
- All users: table filterable by status + role; Approve / Deactivate / Re-activate inline
- Create user: React Hook Form — full_name, email, password (min 8), phone, role dropdown; created accounts are `active` immediately
- Data via `adminApi.*`; all mutations invalidate `['admin-users']`

### `pages/ClientPortal.jsx`
Three tabs: **My Events** | **My Profile** | **My Reports**
- Events: read-only cards (date, city, guest count, status) — no vendor/outreach data
- Profile: React Hook Form for permitted fields (names, families, contact, budget, community_notes); read-only block for organiser-managed fields (denomination, currency, status)
- Reports: list with generated timestamp + **View / Download** link opening the share URL
- Data via `clientPortalApi.*`; shows 404-like message if `portal_user_id` not linked yet

### `pages/EventDashboard.jsx`
Added **Outreach Threads** section (above existing Vendor Quotes table):
- Table rows: vendor name (resolved from vendor map), status badge, sent date, follow-up count badge
- **💬 View Thread** button → opens `<ThreadView>` slide-over
- After send/follow-up in thread panel, dashboard stats and outreach list both invalidate and refetch

---

## Tailwind Conventions
- Status badges: use `Badge` from `components/shared/Badge.jsx` — pass `status` (maps to colour) or `variant` (direct colour name: green/yellow/red/blue/purple/gray)
- Loading states: use `LoadingSpinner` from `components/shared/LoadingSpinner.jsx`
- Forms: React Hook Form + Tailwind classes; do not introduce a new form library
- No UI component library (no shadcn, no MUI) — plain Tailwind only
- CSS utility classes in use: `card` (white rounded shadow box), `btn-primary`, `btn-secondary`, `input`, `label`
