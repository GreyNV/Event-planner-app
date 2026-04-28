/**
 * Mock API — mirrors the real api/client.js interface exactly.
 * Powered by in-memory fake data. No backend needed.
 *
 * Enable by setting VITE_MOCK=true (done automatically in .env.development).
 */
import {
  categories,
  vendors as seedVendors,
  clients as seedClients,
  events as seedEvents,
  outreachRequests as seedOutreach,
  vendorResponses as seedResponses,
} from './data'

// ── In-memory stores (mutated by create/update operations) ────────────────────
let _categories = [...categories]
let _vendors = [...seedVendors]
let _clients = [...seedClients]
let _events = [...seedEvents]
let _outreach = [...seedOutreach]
let _responses = [...seedResponses]
let _selections = []

function delay(ms = 350) {
  return new Promise((r) => setTimeout(r, ms))
}

function uuid() {
  return 'mock-' + Math.random().toString(36).slice(2, 10)
}

function now() {
  return new Date().toISOString()
}

function wrap(data) {
  return { data }
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authApi = {
  register: async (data) => {
    await delay()
    return wrap({ id: 'usr-0001', email: data.email, full_name: data.full_name, phone: data.phone })
  },
  login: async () => {
    await delay(500)
    // Return a fake JWT — includes role so AuthContext can decode it
    const payload = btoa(JSON.stringify({ sub: 'usr-0001', role: 'organiser', exp: 9999999999, type: 'access' }))
    const token = `eyJ0eXAiOiJKV1QifQ.${payload}.fakesig`
    return wrap({ access_token: token, refresh_token: 'fake-refresh', token_type: 'bearer' })
  },
}

// ── Clients ───────────────────────────────────────────────────────────────────
export const clientsApi = {
  list: async (params = {}) => {
    await delay()
    const { page = 1, page_size = 20 } = params
    const items = _clients.slice((page - 1) * page_size, page * page_size)
    return wrap({ items, total: _clients.length, page, page_size })
  },
  get: async (id) => {
    await delay()
    const c = _clients.find((x) => x.id === id)
    if (!c) throw new Error('Not found')
    return wrap(c)
  },
  create: async (data) => {
    await delay(500)
    const client = { id: uuid(), user_id: 'usr-0001', status: 'active', currency: 'USD', created_at: now(), updated_at: now(), ...data }
    _clients.unshift(client)
    return wrap(client)
  },
  update: async (id, data) => {
    await delay()
    const idx = _clients.findIndex((x) => x.id === id)
    if (idx === -1) throw new Error('Not found')
    _clients[idx] = { ..._clients[idx], ...data, updated_at: now() }
    return wrap(_clients[idx])
  },
  delete: async (id) => {
    await delay()
    const idx = _clients.findIndex((x) => x.id === id)
    if (idx !== -1) _clients[idx].status = 'cancelled'
    return wrap(null)
  },
  events: async (id) => {
    await delay()
    return wrap(_events.filter((e) => e.client_id === id))
  },
}

// ── Events ────────────────────────────────────────────────────────────────────
export const eventsApi = {
  list: async (params = {}) => {
    await delay()
    let items = [..._events]
    if (params.status) items = items.filter((e) => e.status === params.status)
    return wrap(items.sort((a, b) => a.event_date.localeCompare(b.event_date)))
  },
  get: async (id) => {
    await delay()
    const e = _events.find((x) => x.id === id)
    if (!e) throw new Error('Not found')
    return wrap(e)
  },
  dashboard: async (id) => {
    await delay()
    const event = _events.find((x) => x.id === id)
    if (!event) throw new Error('Not found')
    const outreach = _outreach.filter((o) => o.event_id === id)
    const responses = _responses.filter((r) => r.event_id === id)
    return wrap({
      event,
      outreach_summary: {
        total: outreach.length,
        sent: outreach.filter((o) => o.status === 'sent').length,
        responded: outreach.filter((o) => ['responded', 'parsed'].includes(o.status)).length,
        needs_review: outreach.filter((o) => o.status === 'needs_review').length,
        no_response: outreach.filter((o) => o.status === 'no_response').length,
      },
      responses: responses.length,
      available_count: responses.filter((r) => r.is_available).length,
    })
  },
  create: async (data) => {
    await delay(500)
    const event = { id: uuid(), user_id: 'usr-0001', status: 'planning', created_at: now(), updated_at: now(), ...data }
    _events.unshift(event)
    return wrap(event)
  },
  update: async (id, data) => {
    await delay()
    const idx = _events.findIndex((x) => x.id === id)
    if (idx === -1) throw new Error('Not found')
    _events[idx] = { ..._events[idx], ...data, updated_at: now() }
    return wrap(_events[idx])
  },
  delete: async (id) => {
    await delay()
    _events = _events.filter((x) => x.id !== id)
    return wrap(null)
  },
  vendors: async (id) => {
    await delay()
    return wrap(_outreach.filter((o) => o.event_id === id))
  },
  addVendor: async (id, data) => {
    await delay()
    const entry = { id: uuid(), event_id: id, status: 'pending', follow_up_count: 0, created_at: now(), updated_at: now(), ...data }
    _outreach.push(entry)
    return wrap(entry)
  },
}

// ── Vendors ───────────────────────────────────────────────────────────────────
export const vendorsApi = {
  list: async (params = {}) => {
    await delay()
    let items = _vendors.filter((v) => v.is_active !== false)
    if (params.category_id) items = items.filter((v) => v.category_id === params.category_id)
    if (params.city) items = items.filter((v) => v.city?.toLowerCase().includes(params.city.toLowerCase()))
    if (params.kosher_certified !== undefined) items = items.filter((v) => v.kosher_certified === params.kosher_certified)
    return wrap(items.sort((a, b) => a.business_name.localeCompare(b.business_name)))
  },
  get: async (id) => {
    await delay()
    const v = _vendors.find((x) => x.id === id)
    if (!v) throw new Error('Not found')
    return wrap(v)
  },
  create: async (data) => {
    await delay(500)
    const vendor = {
      id: uuid(), is_active: true, kashrus_verified: false,
      created_at: now(), updated_at: now(), ...data,
    }
    _vendors.push(vendor)
    return wrap(vendor)
  },
  update: async (id, data) => {
    await delay()
    const idx = _vendors.findIndex((x) => x.id === id)
    if (idx === -1) throw new Error('Not found')
    _vendors[idx] = { ..._vendors[idx], ...data, updated_at: now() }
    return wrap(_vendors[idx])
  },
  updateKashrus: async (id, data) => {
    await delay()
    const idx = _vendors.findIndex((x) => x.id === id)
    if (idx === -1) throw new Error('Not found')
    _vendors[idx] = { ..._vendors[idx], ...data, kashrus_verified_at: now(), updated_at: now() }
    return wrap(_vendors[idx])
  },
  history: async (id) => {
    await delay()
    const responses = _responses.filter((r) => r.vendor_id === id)
    return wrap({ vendor_id: id, response_count: responses.length, responses })
  },
  bulkCreate: async (vendorList) => {
    await delay(800)
    const created = vendorList.map((data) => ({
      id: uuid(), is_active: true, kashrus_verified: false,
      created_at: now(), updated_at: now(), ...data,
    }))
    _vendors.push(...created)
    return wrap({ created: created.length, vendors: created })
  },
}

// ── Categories ────────────────────────────────────────────────────────────────
export const categoriesApi = {
  list: async () => {
    await delay(100)
    return wrap(_categories)
  },
}

// ── Outreach ──────────────────────────────────────────────────────────────────
export const outreachApi = {
  compose: async ({ event_id, vendor_ids }) => {
    await delay(1200) // Simulate Claude thinking
    const event = _events.find((e) => e.id === event_id)
    const drafts = vendor_ids.map((vid) => {
      const vendor = _vendors.find((v) => v.id === vid)
      const reqId = uuid()
      const subject = `Availability & Pricing — ${event?.name || 'Wedding'}, ${event?.event_date || ''}`
      const body = `Dear ${vendor?.contact_name || vendor?.business_name},\n\nI am writing on behalf of a Jewish family planning their simcha on ${event?.event_date || 'TBD'} in ${event?.city || 'NY'}, New York.\n\nWe are expecting approximately ${event?.guest_count_approx || 'TBD'} guests${event?.gender_separation ? ' with full mechitza seating' : ''}.\n\nCould you please confirm your availability for this date and provide your pricing?\n\nThank you and best regards,\nThe Wedding Planner`
      const draft = { id: reqId, event_id, vendor_id: vid, email_subject: subject, email_body: body, status: 'pending', follow_up_count: 0, created_at: now(), updated_at: now() }
      _outreach.push(draft)
      return { outreach_request_id: reqId, subject, body }
    })
    return wrap({ drafts })
  },
  send: async ({ outreach_request_ids }) => {
    await delay(800)
    outreach_request_ids.forEach((id) => {
      const idx = _outreach.findIndex((o) => o.id === id)
      if (idx !== -1) { _outreach[idx].status = 'sent'; _outreach[idx].email_sent_at = now() }
    })
    return wrap({ sent: outreach_request_ids })
  },
  sendSingle: async (id) => {
    await delay(600)
    const idx = _outreach.findIndex((o) => o.id === id)
    if (idx !== -1) { _outreach[idx].status = 'sent'; _outreach[idx].email_sent_at = now() }
    return wrap(_outreach[idx])
  },
  followUp: async (id) => {
    await delay(600)
    const idx = _outreach.findIndex((o) => o.id === id)
    if (idx !== -1) { _outreach[idx].follow_up_count += 1; _outreach[idx].follow_up_sent_at = now() }
    return wrap({ follow_up_sent: true })
  },
  listForEvent: async (eventId) => {
    await delay()
    return wrap(_outreach.filter((o) => o.event_id === eventId))
  },
  get: async (id) => {
    await delay()
    return wrap(_outreach.find((o) => o.id === id))
  },
}

// ── Responses ─────────────────────────────────────────────────────────────────
export const responsesApi = {
  listForEvent: async (eventId) => {
    await delay()
    return wrap(_responses.filter((r) => r.event_id === eventId))
  },
  reviewQueue: async () => {
    await delay()
    return wrap(_responses.filter((r) => r.needs_human_review && !r.reviewed_at))
  },
  review: async (id, data) => {
    await delay(500)
    const idx = _responses.findIndex((r) => r.id === id)
    if (idx !== -1) {
      _responses[idx] = { ..._responses[idx], ...data, reviewed_by: 'usr-0001', reviewed_at: now() }
    }
    return wrap(_responses[idx])
  },
  get: async (id) => {
    await delay()
    return wrap(_responses.find((r) => r.id === id))
  },
}

// ── Selections ────────────────────────────────────────────────────────────────
export const selectionsApi = {
  create: async (data) => {
    await delay()
    const s = { id: uuid(), created_at: now(), updated_at: now(), ...data }
    _selections.push(s)
    return wrap(s)
  },
  update: async (id, data) => {
    await delay()
    const idx = _selections.findIndex((s) => s.id === id)
    if (idx !== -1) _selections[idx] = { ..._selections[idx], ...data, updated_at: now() }
    return wrap(_selections[idx])
  },
  listForEvent: async (eventId) => {
    await delay()
    return wrap(_selections.filter((s) => s.event_id === eventId))
  },
}

// ── Thread view ───────────────────────────────────────────────────────────────
// Extend outreachApi with the thread endpoint mock (mutating the const is fine here)
outreachApi.thread = async (id) => {
  await delay()
  const o = _outreach.find((x) => x.id === id)
  if (!o) return wrap([])
  const events = []
  if (o.email_sent_at) {
    events.push({ type: 'outreach_sent', at: o.email_sent_at, from_email: 'organiser@example.com', subject: o.email_subject, body: o.email_body })
  }
  const replies = _responses.filter((r) => r.outreach_request_id === id)
  replies.forEach((r) => {
    events.push({
      type: 'vendor_reply',
      at: r.received_at || r.created_at,
      from_email: r.from_email || 'vendor@example.com',
      body: r.raw_email_body || r.summary,
      parsed: {
        is_available: r.is_available,
        quoted_price: r.quoted_price,
        price_type: r.price_type,
        price_min: r.price_min,
        price_max: r.price_max,
        conditions: r.conditions,
        vendor_notes: r.vendor_notes,
        parse_confidence: r.parse_confidence || 'medium',
        needs_human_review: r.needs_human_review ?? false,
      },
    })
  })
  events.sort((a, b) => new Date(a.at) - new Date(b.at))
  return wrap(events)
}

// ── Admin ─────────────────────────────────────────────────────────────────────
let _users = [
  { id: 'usr-0001', email: 'organiser@example.com', full_name: 'Demo Organiser', role: 'organiser', account_status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'usr-0002', email: 'pending@example.com', full_name: 'Pending User', role: 'organiser', account_status: 'pending_approval', created_at: '2025-06-01T00:00:00Z' },
]

export const adminApi = {
  listUsers: async (params = {}) => {
    await delay()
    let items = [..._users]
    if (params.account_status) items = items.filter((u) => u.account_status === params.account_status)
    if (params.role) items = items.filter((u) => u.role === params.role)
    return wrap({ items, total: items.length })
  },
  createUser: async (data) => {
    await delay(500)
    const u = { id: uuid(), account_status: 'active', created_at: now(), ...data }
    _users.push(u)
    return wrap(u)
  },
  approveUser: async (id) => {
    await delay()
    const idx = _users.findIndex((u) => u.id === id)
    if (idx !== -1) _users[idx] = { ..._users[idx], account_status: 'active', approved_at: now() }
    return wrap(_users[idx])
  },
  deactivateUser: async (id) => {
    await delay()
    const idx = _users.findIndex((u) => u.id === id)
    if (idx !== -1) _users[idx] = { ..._users[idx], account_status: 'deactivated' }
    return wrap(_users[idx])
  },
  updateKashrus: async (id, data) => {
    await delay()
    const idx = _vendors.findIndex((v) => v.id === id)
    if (idx !== -1) _vendors[idx] = { ..._vendors[idx], ...data, kashrus_verified_at: now(), updated_at: now() }
    return wrap(_vendors[idx])
  },
}

// ── Client portal ─────────────────────────────────────────────────────────────
export const clientPortalApi = {
  me: async () => {
    await delay()
    const client = _clients[0] // mock: first client is the logged-in client
    const events = _events.filter((e) => e.client_id === client?.id)
    return wrap({ ...client, events })
  },
  updateMe: async (data) => {
    await delay()
    if (_clients.length > 0) _clients[0] = { ..._clients[0], ...data, updated_at: now() }
    const events = _events.filter((e) => e.client_id === _clients[0]?.id)
    return wrap({ ..._clients[0], events })
  },
  reports: async () => {
    await delay()
    return wrap([])
  },
}

// ── Reports ───────────────────────────────────────────────────────────────────
export const reportsApi = {
  generate: async (eventId) => {
    await delay(2000) // Simulate Claude generating
    const event = _events.find((e) => e.id === eventId)
    const responses = _responses.filter((r) => r.event_id === eventId)
    const narrative = `Wedding Vendor Report — ${event?.name || 'Event'}\n\nDear ${event?.name?.split('–')[0]?.trim() || 'Client'} family,\n\nThank you for trusting us to coordinate your simcha. Here is a summary of the vendor outreach we have completed on your behalf.\n\n--- Venue ---\nWe contacted 1 venue. Ateres Chynka (Brooklyn) confirmed availability on your date with hall rental ranging from $18,000–$24,000 depending on duration.\n\n--- Catering ---\nGourmet Glatt Catering (Kof-K, fully Chalav Yisrael) is available and quoted $95/head including wait staff and setup. Highly recommended.\n\n--- Music ---\nOutreach to Freilach Band is pending a response. We will follow up shortly.\n\n--- Photography ---\nWe are awaiting clarification from Nechama Photography regarding availability. No pricing has been provided yet — this is in our review queue.\n\n--- Next Steps ---\n1. Confirm the venue deposit with Ateres Chynka\n2. Finalize catering with Gourmet Glatt\n3. Follow up with Freilach Band and Nechama Photography\n\nBesuros Tovos,\nYour Wedding Planner`
    const token = 'share-' + Math.random().toString(36).slice(2, 12)
    return wrap({
      report_id: uuid(),
      share_token: token,
      share_url: `${window.location.origin}/api/v1/reports/share/${token}`,
      narrative,
    })
  },
  get: async (id) => { await delay(); return wrap({ id }) },
}
