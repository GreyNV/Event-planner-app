# Frontend Reference

## Stack
React 18 + Vite | React Router v6 (HashRouter) | TanStack React Query v5 | React Hook Form v7 | Axios | Tailwind CSS 3

---

## File Map

```
frontend/src/
├── App.jsx                     ← route declarations, AuthProvider wrapper
├── api/
│   └── client.js               ← axios instance + all api modules (dual mock/real)
├── context/
│   └── AuthContext.jsx         ← auth state, login/logout, token decode
├── components/
│   ├── ProtectedRoute.jsx      ← auth gate; update in Phase 7 to accept roles prop
│   ├── Layout.jsx              ← nav + sidebar + <Outlet />
│   ├── Badge.jsx               ← status badge UI
│   └── LoadingSpinner.jsx
└── pages/
    ├── Login.jsx               ← login + register toggle
    ├── Dashboard.jsx           ← organiser home: active clients, upcoming events, review queue link
    ├── Clients.jsx             ← paginated client list
    ├── ClientDetail.jsx        ← single client profile
    ├── Events.jsx              ← event list
    ├── EventDashboard.jsx      ← event detail + outreach summary counts
    ├── OutreachCompose.jsx     ← 3-step: select vendors → review drafts → send
    ├── Vendors.jsx             ← vendor list with filters
    ├── VendorDetail.jsx        ← single vendor detail
    ├── VendorImport.jsx        ← CSV bulk import
    ├── ReviewQueue.jsx         ← responses needing human review
    ├── ReportView.jsx          ← generated report + share link
    ── [NEW Phase 8] Admin.jsx          ← admin dashboard: user management
    ── [NEW Phase 9] ClientPortal.jsx   ← client read-only event summary + profile edit
```

---

## Routing (`App.jsx`)

Currently uses `HashRouter` — all routes are hash-based (`/#/dashboard`). Do not change to `BrowserRouter`.

### Current route tree
```
/login                         → <Login />          (public)
/ (ProtectedRoute)
  / (Layout)
    /                          → redirect /dashboard
    /dashboard                 → <Dashboard />
    /clients                   → <Clients />
    /clients/:id               → <ClientDetail />
    /events                    → <Events />
    /events/:id                → <EventDashboard />
    /events/:id/outreach       → <OutreachCompose />
    /vendors                   → <Vendors />
    /vendors/:id               → <VendorDetail />
    /vendors/import            → <VendorImport />
    /review-queue              → <ReviewQueue />
    /reports/:eventId          → <ReportView />
*                              → redirect /
```

### After Phase 7 — routes gain role guards
```
/login                         → public
/                              → redirect by role after login
(require_organiser + require_admin)
  /dashboard, /clients/**, /events/**, /vendors/**, /review-queue, /reports/**
(require_admin only)
  /admin
(require_client only)
  /client-portal
```

**Post-login redirect logic** (in `AuthContext.login` or `Login.jsx`):
```
role === 'admin'     → navigate('/admin')
role === 'organiser' → navigate('/dashboard')
role === 'client'    → navigate('/client-portal')
```

---

## AuthContext (`context/AuthContext.jsx`)

### Current API
```js
const { user, login, register, logout, isAuthenticated } = useAuth()
// user = { id: uuid, email: string }  (decoded from JWT payload)
// login(email, password)  → stores access_token, refresh_token, user in localStorage
// register(formData)      → POST /auth/register (does not auto-login)
// logout()                → clears localStorage, sets user null
```

### After Phase 7 additions
```js
// user = { id: uuid, email: string, role: 'admin'|'organiser'|'client' }
// New booleans exposed on context:
isAdmin      // user?.role === 'admin'
isOrganiser  // user?.role === 'organiser'
isClient     // user?.role === 'client'
```

`role` is decoded from JWT payload: `JSON.parse(atob(token.split('.')[1])).role`
JWT payload shape (post-Phase 2): `{ sub: uuid, role: string, type: "access", exp: number }`

---

## ProtectedRoute (`components/ProtectedRoute.jsx`)

### Current behaviour
Wraps routes. If `!isAuthenticated` → redirect to `/login`.

### After Phase 7
```jsx
<ProtectedRoute roles={['admin', 'organiser']} />
// If authenticated but wrong role → redirect to role's home (not /login)
// If not authenticated → redirect to /login
// roles prop omitted → any authenticated user passes (backward-compatible)
```

---

## API Client (`api/client.js`)

Single axios instance at `baseURL: '/api/v1'`. Auto-attaches Bearer token. On 401 → attempts refresh → on failure clears storage and redirects to `/#/login`.

Toggle: `VITE_MOCK=true` (.env.development) → uses `src/mocks/mockApi.js` in-memory mock.

### Exported modules
```js
authApi        .login(data)  .register(data)
clientsApi     .list(params)  .get(id)  .create(data)  .update(id,data)  .delete(id)  .events(id)
eventsApi      .list(params)  .get(id)  .dashboard(id)  .create(data)  .update(id,data)
               .delete(id)  .vendors(id)  .addVendor(id,data)
vendorsApi     .list(params)  .get(id)  .create(data)  .update(id,data)
               .updateKashrus(id,data)  .history(id)  .bulkCreate(data)
categoriesApi  .list()
outreachApi    .compose(data)  .send(data)  .sendSingle(id)  .followUp(id)
               .listForEvent(eventId)  .get(id)
               [NEW Phase 6] .thread(id)  → GET /outreach/{id}/thread
responsesApi   .listForEvent(eventId)  .reviewQueue()  .review(id,data)  .get(id)
selectionsApi  .create(data)  .update(id,data)  .listForEvent(eventId)
reportsApi     .generate(eventId)  .get(id)
[NEW Phase 3]  adminApi  .listUsers(params)  .createUser(data)  .approveUser(id)  .deactivateUser(id)
[NEW Phase 5]  clientPortalApi  .getMe()  .updateMe(data)  .getReport()
```

**Rule:** any new api module must be exported from both `_real` and `mockModule` objects. Stub the mock as `() => Promise.resolve({ data: {} })` if not needed.

---

## React Query Pattern

```jsx
// Query
const { data, isLoading } = useQuery({
  queryKey: ['clients'],
  queryFn: () => clientsApi.list().then(r => r.data),
})

// Mutation
const mutation = useMutation({
  mutationFn: (data) => clientsApi.create(data),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ['clients'] }),
})
```

Cache keys follow the pattern: `['resource']` for lists, `['resource', id]` for single items.

---

## New Pages — Spec Summary

### `pages/Admin.jsx` (Phase 8)
- Tabs or sections: Pending Approvals | All Users | Create User
- **Pending approvals**: list of users with `account_status=pending_approval`; Approve / Reject buttons
- **All users**: table with name, email, role badge, status badge, Deactivate button; filter by role/status
- **Create user**: form with email, full_name, phone, role dropdown, password; `POST /admin/users`
- Data via `adminApi.listUsers()`, `adminApi.approveUser(id)`, `adminApi.deactivateUser(id)`, `adminApi.createUser(data)`

### `pages/ClientPortal.jsx` (Phase 9)
- **Read-only summary**: couple names, event date, venue city, guest count, event status badge
- **Editable section** (React Hook Form): chosson_name, kallah_name, chosson_family, kallah_family, primary_contact_*, total_budget, community_notes; `PATCH /client-portal/me`
- **Report download**: if report exists, show button that opens `/#/reports/share/{token}` or direct PDF URL
- No vendor quotes, outreach details, or other clients visible
- Data via `clientPortalApi.getMe()`, `clientPortalApi.updateMe(data)`, `clientPortalApi.getReport()`

### `components/ThreadView.jsx` (Phase 10)
- Props: `outreachId: string`
- Fetches `outreachApi.thread(outreachId)` via React Query (`['thread', outreachId]`)
- Renders messages sorted by `at` timestamp:
  - `outreach_sent` / `follow_up` — right-aligned bubble, labelled "You", light grey bg
  - `vendor_reply` — left-aligned bubble, vendor name as header, white bg
  - Each `vendor_reply` has a collapsible "Parsed summary" section (availability badge, price, conditions)
- Mounted as a slide-over or modal triggered by "View thread" button on each outreach row in `EventDashboard.jsx`
- No new route — accessed inline within event detail

---

## Tailwind Conventions in This Project
- Status badges: use `Badge.jsx` component — pass `status` string, component maps to colour
- Loading states: use `LoadingSpinner.jsx`
- Forms: React Hook Form + Tailwind input classes; do not introduce a new form library
- No UI component library (no shadcn, no MUI) — plain Tailwind only
