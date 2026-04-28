import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { clientPortalApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Badge from '../components/shared/Badge'
import { format } from 'date-fns'

// ── Helpers ────────────────────────────────────────────────────────────────────

function Row({ label, value }) {
  return (
    <div className="flex justify-between text-sm py-1.5 border-b border-gray-50 last:border-0">
      <span className="text-gray-500">{label}</span>
      <span className="text-gray-900 font-medium text-right">{value || '—'}</span>
    </div>
  )
}

// ── My Events (read-only) ─────────────────────────────────────────────────────

function MyEvents({ events }) {
  if (!events?.length) {
    return (
      <div className="card text-center py-16">
        <p className="text-4xl mb-3">📅</p>
        <p className="text-gray-400">No events scheduled yet. Your organiser will add them.</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {events.map((event) => (
        <div key={event.id} className="card">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-gray-900">{event.name}</h3>
                <Badge status={event.status} />
              </div>
              {event.event_type && (
                <p className="text-xs text-gray-400 mt-0.5">{event.event_type}</p>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-gray-50 rounded-lg px-3 py-2 text-center">
              <p className="text-xs text-gray-400 mb-0.5">Date</p>
              <p className="text-sm font-semibold text-gray-800">
                {event.event_date
                  ? format(new Date(event.event_date), 'MMM d, yyyy')
                  : '—'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg px-3 py-2 text-center">
              <p className="text-xs text-gray-400 mb-0.5">Location</p>
              <p className="text-sm font-semibold text-gray-800">
                {[event.city, event.state].filter(Boolean).join(', ') || '—'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg px-3 py-2 text-center">
              <p className="text-xs text-gray-400 mb-0.5">Guests (approx.)</p>
              <p className="text-sm font-semibold text-gray-800">
                {event.guest_count_approx ?? '—'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg px-3 py-2 text-center">
              <p className="text-xs text-gray-400 mb-0.5">Status</p>
              <p className="text-sm font-semibold text-gray-800 capitalize">
                {event.status?.replace('_', ' ') ?? '—'}
              </p>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── My Profile (editable) ─────────────────────────────────────────────────────

function MyProfile({ client }) {
  const qc = useQueryClient()
  const [saved, setSaved] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    defaultValues: {
      chosson_name:           client.chosson_name           ?? '',
      kallah_name:            client.kallah_name            ?? '',
      chosson_family:         client.chosson_family         ?? '',
      kallah_family:          client.kallah_family          ?? '',
      primary_contact_name:   client.primary_contact_name   ?? '',
      primary_contact_phone:  client.primary_contact_phone  ?? '',
      primary_contact_email:  client.primary_contact_email  ?? '',
      total_budget:           client.total_budget           ?? '',
      community_notes:        client.community_notes        ?? '',
    },
  })

  // Keep form in sync if server data is refreshed
  useEffect(() => {
    reset({
      chosson_name:           client.chosson_name           ?? '',
      kallah_name:            client.kallah_name            ?? '',
      chosson_family:         client.chosson_family         ?? '',
      kallah_family:          client.kallah_family          ?? '',
      primary_contact_name:   client.primary_contact_name   ?? '',
      primary_contact_phone:  client.primary_contact_phone  ?? '',
      primary_contact_email:  client.primary_contact_email  ?? '',
      total_budget:           client.total_budget           ?? '',
      community_notes:        client.community_notes        ?? '',
    })
  }, [client, reset])

  const updateMutation = useMutation({
    mutationFn: (data) => clientPortalApi.updateMe(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['client-portal-me'] })
      setSaved(true)
      setTimeout(() => setSaved(false), 4000)
    },
  })

  async function onSubmit(values) {
    // Send only non-empty budget; strip empty string to null
    const payload = {
      ...values,
      total_budget: values.total_budget !== '' ? Number(values.total_budget) : null,
    }
    await updateMutation.mutateAsync(payload)
  }

  return (
    <div className="space-y-6">
      {/* Read-only fields managed by organiser */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-900">Account Details</h3>
          <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">Organiser-managed</span>
        </div>
        <div className="space-y-1">
          <Row label="Denomination"     value={client.denomination} />
          <Row label="Currency"         value={client.currency} />
          <Row label="Account status"   value={client.status} />
        </div>
        <p className="text-xs text-gray-400 mt-3">
          These fields can only be updated by your wedding organiser.
        </p>
      </div>

      {/* Editable form */}
      <div className="card">
        <h3 className="font-semibold text-gray-900 mb-4">Edit My Information</h3>

        {saved && (
          <div className="mb-4 rounded-lg bg-green-50 border border-green-200 px-4 py-2.5 text-sm text-green-800">
            ✅ Changes saved successfully.
          </div>
        )}

        {updateMutation.isError && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700">
            {updateMutation.error?.response?.data?.detail ?? 'Failed to save changes.'}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {/* Names */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">The Couple</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Chosson Name</label>
                <input
                  className="input"
                  placeholder="First name"
                  {...register('chosson_name', { required: 'Required' })}
                />
                {errors.chosson_name && <p className="text-red-500 text-xs mt-1">{errors.chosson_name.message}</p>}
              </div>
              <div>
                <label className="label">Kallah Name</label>
                <input
                  className="input"
                  placeholder="First name"
                  {...register('kallah_name', { required: 'Required' })}
                />
                {errors.kallah_name && <p className="text-red-500 text-xs mt-1">{errors.kallah_name.message}</p>}
              </div>
              <div>
                <label className="label">Chosson's Family Name</label>
                <input className="input" placeholder="Family name" {...register('chosson_family')} />
              </div>
              <div>
                <label className="label">Kallah's Family Name</label>
                <input className="input" placeholder="Family name" {...register('kallah_family')} />
              </div>
            </div>
          </div>

          {/* Contact */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Primary Contact</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Contact Name</label>
                <input className="input" placeholder="Full name" {...register('primary_contact_name')} />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input" type="tel" placeholder="+1 718 555 0100" {...register('primary_contact_phone')} />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Email</label>
                <input
                  className="input"
                  type="email"
                  placeholder="contact@example.com"
                  {...register('primary_contact_email', {
                    pattern: { value: /^\S+@\S+\.\S+$/, message: 'Invalid email address' },
                  })}
                />
                {errors.primary_contact_email && (
                  <p className="text-red-500 text-xs mt-1">{errors.primary_contact_email.message}</p>
                )}
              </div>
            </div>
          </div>

          {/* Budget & notes */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Budget & Notes</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Total Budget (USD)</label>
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="100"
                  placeholder="e.g. 75000"
                  {...register('total_budget', {
                    min: { value: 0, message: 'Must be a positive number' },
                  })}
                />
                {errors.total_budget && <p className="text-red-500 text-xs mt-1">{errors.total_budget.message}</p>}
              </div>
            </div>
            <div className="mt-4">
              <label className="label">Community / Special Notes</label>
              <textarea
                className="input"
                rows={3}
                placeholder="Any community preferences, special requirements, etc."
                {...register('community_notes')}
              />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={!isDirty || isSubmitting || updateMutation.isPending}
              className="btn-primary"
            >
              {isSubmitting || updateMutation.isPending ? 'Saving…' : 'Save Changes'}
            </button>
            {isDirty && (
              <button
                type="button"
                onClick={() => reset()}
                className="btn-secondary"
              >
                Discard
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}

// ── My Reports ────────────────────────────────────────────────────────────────

function MyReports() {
  const { data: reports, isLoading } = useQuery({
    queryKey: ['client-portal-reports'],
    queryFn: () => clientPortalApi.reports().then((r) => r.data),
  })

  if (isLoading) return <LoadingSpinner message="Loading reports…" />

  if (!reports?.length) {
    return (
      <div className="card text-center py-16">
        <p className="text-4xl mb-3">📄</p>
        <p className="text-gray-400">No reports have been generated for your events yet.</p>
        <p className="text-gray-400 text-sm mt-1">
          Your organiser will share vendor summaries here once outreach is underway.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {reports.map((report) => (
        <div key={report.report_id} className="card flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-gray-900">Vendor Summary Report</p>
            <p className="text-xs text-gray-400 mt-0.5">
              Generated {report.generated_at ? format(new Date(report.generated_at), 'MMMM d, yyyy · h:mm a') : '—'}
            </p>
          </div>
          <a
            href={report.share_url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary text-sm flex-shrink-0"
          >
            📥 View / Download
          </a>
        </div>
      ))}
    </div>
  )
}

// ── Root component ────────────────────────────────────────────────────────────

const TABS = [
  { id: 'events',  label: '📅 My Events' },
  { id: 'profile', label: '✏️ My Profile' },
  { id: 'reports', label: '📄 My Reports' },
]

export default function ClientPortal() {
  const [tab, setTab] = useState('events')

  const { data: portalData, isLoading, isError } = useQuery({
    queryKey: ['client-portal-me'],
    queryFn: () => clientPortalApi.me().then((r) => r.data),
  })

  if (isLoading) return <LoadingSpinner message="Loading your portal…" />

  if (isError) {
    return (
      <div className="card text-center py-16">
        <p className="text-4xl mb-3">⚠️</p>
        <p className="text-gray-700 font-medium">Unable to load your portal.</p>
        <p className="text-gray-400 text-sm mt-1">
          Your account may not yet be linked to a client record. Please contact your organiser.
        </p>
      </div>
    )
  }

  const client = portalData
  const events = portalData?.events ?? []

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          {client.chosson_name} &amp; {client.kallah_name}
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          {client.denomination}
          {client.primary_contact_name ? ` · ${client.primary_contact_name}` : ''}
        </p>
      </div>

      {/* Quick info strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card py-3 text-center">
          <p className="text-xs text-gray-400 mb-0.5">Events</p>
          <p className="text-xl font-bold text-gray-900">{events.length}</p>
        </div>
        <div className="card py-3 text-center">
          <p className="text-xs text-gray-400 mb-0.5">Budget</p>
          <p className="text-xl font-bold text-gray-900">
            {client.total_budget
              ? `$${Number(client.total_budget).toLocaleString()}`
              : '—'}
          </p>
        </div>
        <div className="card py-3 text-center">
          <p className="text-xs text-gray-400 mb-0.5">Chosson Family</p>
          <p className="text-sm font-semibold text-gray-800 truncate px-1">{client.chosson_family || '—'}</p>
        </div>
        <div className="card py-3 text-center">
          <p className="text-xs text-gray-400 mb-0.5">Kallah Family</p>
          <p className="text-sm font-semibold text-gray-800 truncate px-1">{client.kallah_family || '—'}</p>
        </div>
      </div>

      {/* Tabs */}
      <div>
        <div className="flex border-b border-gray-200 mb-6 gap-1">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors ${
                tab === id
                  ? 'text-primary-700 bg-white border border-b-white border-gray-200 -mb-px'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'events'  && <MyEvents events={events} />}
        {tab === 'profile' && <MyProfile client={client} />}
        {tab === 'reports' && <MyReports />}
      </div>
    </div>
  )
}
