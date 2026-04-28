/**
 * API gateway — when VITE_MOCK=true (set in .env.development) every call
 * goes to the in-memory mock; otherwise it hits the real FastAPI backend.
 *
 * Both implementations export the same named objects so pages never need to change.
 */

// ── Mock path ─────────────────────────────────────────────────────────────────
import * as mockModule from '../mocks/mockApi.js'

// ── Real path ─────────────────────────────────────────────────────────────────
import axios from 'axios'

const _axios = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
})

_axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

_axios.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true
      const refresh = localStorage.getItem('refresh_token')
      if (refresh) {
        try {
          const { data } = await axios.post('/api/v1/auth/refresh', { refresh_token: refresh })
          localStorage.setItem('access_token', data.access_token)
          localStorage.setItem('refresh_token', data.refresh_token)
          original.headers.Authorization = `Bearer ${data.access_token}`
          return _axios(original)
        } catch {
          localStorage.clear()
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(err)
  }
)

const _real = {
  authApi: {
    register: (data) => _axios.post('/auth/register', data),
    login: (data) => _axios.post('/auth/login', data),
  },
  clientsApi: {
    list:   (params) => _axios.get('/clients', { params }),
    get:    (id) => _axios.get(`/clients/${id}`),
    create: (data) => _axios.post('/clients', data),
    update: (id, data) => _axios.put(`/clients/${id}`, data),
    delete: (id) => _axios.delete(`/clients/${id}`),
    events: (id) => _axios.get(`/clients/${id}/events`),
  },
  eventsApi: {
    list:      (params) => _axios.get('/events', { params }),
    get:       (id) => _axios.get(`/events/${id}`),
    dashboard: (id) => _axios.get(`/events/${id}/dashboard`),
    create:    (data) => _axios.post('/events', data),
    update:    (id, data) => _axios.put(`/events/${id}`, data),
    delete:    (id) => _axios.delete(`/events/${id}`),
    vendors:   (id) => _axios.get(`/events/${id}/vendors`),
    addVendor: (id, data) => _axios.post(`/events/${id}/vendors`, data),
  },
  vendorsApi: {
    list:         (params) => _axios.get('/vendors', { params }),
    get:          (id) => _axios.get(`/vendors/${id}`),
    create:       (data) => _axios.post('/vendors', data),
    update:       (id, data) => _axios.put(`/vendors/${id}`, data),
    updateKashrus:(id, data) => _axios.patch(`/vendors/${id}/kashrus`, data),
    history:      (id) => _axios.get(`/vendors/${id}/history`),
    bulkCreate:   (data) => _axios.post('/vendors/bulk', data),
  },
  categoriesApi: {
    list: () => _axios.get('/categories'),
  },
  outreachApi: {
    compose:     (data) => _axios.post('/outreach/compose', data),
    send:        (data) => _axios.post('/outreach/send', data),
    sendSingle:  (id) => _axios.post(`/outreach/send/${id}`),
    followUp:    (id) => _axios.post(`/outreach/follow-up/${id}`),
    listForEvent:(eventId) => _axios.get(`/outreach/event/${eventId}`),
    get:         (id) => _axios.get(`/outreach/${id}`),
    thread:      (id) => _axios.get(`/outreach/${id}/thread`),
  },
  responsesApi: {
    listForEvent:(eventId) => _axios.get(`/responses/event/${eventId}`),
    reviewQueue: () => _axios.get('/responses/review-queue'),
    review:      (id, data) => _axios.patch(`/responses/${id}/review`, data),
    get:         (id) => _axios.get(`/responses/${id}`),
  },
  selectionsApi: {
    create:       (data) => _axios.post('/selections', data),
    update:       (id, data) => _axios.put(`/selections/${id}`, data),
    listForEvent: (eventId) => _axios.get(`/selections/event/${eventId}`),
  },
  reportsApi: {
    generate: (eventId) => _axios.post(`/reports/generate/${eventId}`),
    get:      (id) => _axios.get(`/reports/${id}`),
  },
  adminApi: {
    listUsers:     (params) => _axios.get('/admin/users', { params }),
    createUser:    (data)   => _axios.post('/admin/users', data),
    approveUser:   (id)     => _axios.patch(`/admin/users/${id}/approve`),
    deactivateUser:(id)     => _axios.patch(`/admin/users/${id}/deactivate`),
    updateKashrus: (id, data) => _axios.patch(`/admin/vendors/${id}/kashrus`, data),
  },
  clientPortalApi: {
    me:       ()     => _axios.get('/client-portal/me'),
    updateMe: (data) => _axios.patch('/client-portal/me', data),
    reports:  ()     => _axios.get('/client-portal/report'),
  },
}

// ── Select implementation ─────────────────────────────────────────────────────
const IS_MOCK = import.meta.env.VITE_MOCK === 'true'
const _impl = IS_MOCK ? mockModule : _real

export const authApi          = _impl.authApi
export const clientsApi       = _impl.clientsApi
export const eventsApi        = _impl.eventsApi
export const vendorsApi       = _impl.vendorsApi
export const categoriesApi    = _impl.categoriesApi
export const outreachApi      = _impl.outreachApi
export const responsesApi     = _impl.responsesApi
export const selectionsApi    = _impl.selectionsApi
export const reportsApi       = _impl.reportsApi
export const adminApi         = _impl.adminApi
export const clientPortalApi  = _impl.clientPortalApi

export default _axios
