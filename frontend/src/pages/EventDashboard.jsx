import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { eventsApi, responsesApi, reportsApi, outreachApi, vendorsApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Badge from '../components/shared/Badge'
import ThreadView from '../components/ThreadView'
import { format } from 'date-fns'

// ── Status labels & sort order for outreach rows ──────────────────────────────

const STATUS_ORDER = { pending: 0, sent: 1, no_response: 2, responded: 3, parsed: 4 }

function outreachSort(a, b) {
  return (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)
}

// ── Main component ────────────────────────────────────────────────────────────

export default function EventDashboard() {
  const { id } = useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()

  // Thread slide-over state
  const [activeThread, setActiveThread] = useState(null)
  // { outreachId, vendorName, subject, status }

  // ── Queries ──
  const { data: dashboard, isLoading } = useQuery({
    queryKey: ['event-dashboard', id],
    queryFn: () => eventsApi.dashboard(id).then(r => r.data),
    refetchInterval: 15000,
  })

  const { data: responses } = useQuery({
    queryKey: ['event-responses', id],
    queryFn: () => responsesApi.listForEvent(id).then(r => r.data),
  })

  const { data: outreachList, refetch: refetchOutreach } = useQuery({
    queryKey: ['outreach-list', id],
    queryFn: () => outreachApi.listForEvent(id).then(r => r.data),
  })

  // Vendor list — used to resolve vendor_id → business_name
  const { data: vendors } = useQuery({
    queryKey: ['vendors-all'],
    queryFn: () => vendorsApi.list({}).then(r => r.data),
  })

  const vendorMap = Object.fromEntries((vendors ?? []).map(v => [v.id, v]))

  const reportMutation = useMutation({
    mutationFn: () => reportsApi.generate(id),
    onSuccess: (res) => {
      window.open(res.data.share_url, '_blank')
    },
  })

  if (isLoading) return <LoadingSpinner />

  const { event, outreach_summary } = dashboard

  const flags = [
    event.gender_separation    && 'Mechitza Required',
    event.during_sefirah       && 'During Sefirah',
    event.during_three_weeks   && 'During Three Weeks',
    event.is_motzei_shabbat    && 'Motzei Shabbat',
    event.havdalah_buffer      && 'Havdalah Buffer Needed',
  ].filter(Boolean)

  const sortedOutreach = [...(outreachList ?? [])].sort(outreachSort)

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <Link to="/events" className="text-gray-400 hover:text-gray-600 text-sm">← Events</Link>
            <h1 className="text-2xl font-bold mt-1">{event.name}</h1>
            <p className="text-gray-500 text-sm">
              {format(new Date(event.event_date), 'EEEE, MMMM d yyyy')}
              {event.start_time && ` at ${event.start_time}`}
              {event.city && ` · ${event.city}, ${event.state}`}
              {event.guest_count_approx && ` · ~${event.guest_count_approx} guests`}
            </p>
            {flags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {flags.map(f => (
                  <span key={f} className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full">
                    ⚠️ {f}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Link to={`/events/${id}/outreach`} className="btn-primary text-sm">📧 Manage Outreach</Link>
            <button
              onClick={() => reportMutation.mutate()}
              disabled={reportMutation.isPending}
              className="btn-secondary text-sm"
            >
              {reportMutation.isPending ? 'Generating…' : '📄 Generate Report'}
            </button>
          </div>
        </div>

        {/* Outreach stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Outreach', value: outreach_summary.total,        color: 'gray' },
            { label: 'Sent',           value: outreach_summary.sent,         color: 'blue' },
            { label: 'Responded',      value: outreach_summary.responded,    color: 'green' },
            { label: 'Needs Review',   value: outreach_summary.needs_review, color: 'yellow' },
            { label: 'No Response',    value: outreach_summary.no_response,  color: 'gray' },
          ].map(({ label, value, color }) => (
            <div key={label} className="card text-center py-4">
              <p className="text-2xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-500 mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Outreach threads ─────────────────────────────────────────────── */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Outreach Threads</h2>
            <Link to={`/events/${id}/outreach`} className="text-sm text-primary-600 hover:underline">
              + Add vendors →
            </Link>
          </div>

          {sortedOutreach.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-gray-400 text-sm">No outreach sent yet.</p>
              <Link to={`/events/${id}/outreach`} className="btn-primary text-sm mt-4 inline-block">
                📧 Start Outreach
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Vendor</th>
                    <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                    <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Sent</th>
                    <th className="text-left px-3 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wide">Follow-ups</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {sortedOutreach.map((o) => {
                    const vendor = vendorMap[o.vendor_id]
                    const vendorName = vendor?.business_name ?? `Vendor …${String(o.vendor_id).slice(-6)}`
                    return (
                      <tr key={o.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-3 py-3">
                          <p className="font-medium text-gray-900 text-sm">{vendorName}</p>
                          {o.email_subject && (
                            <p className="text-xs text-gray-400 truncate max-w-xs mt-0.5">{o.email_subject}</p>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <Badge status={o.status} />
                        </td>
                        <td className="px-3 py-3 text-xs text-gray-500">
                          {o.email_sent_at
                            ? format(new Date(o.email_sent_at), 'MMM d, yyyy')
                            : <span className="text-gray-300">Not sent</span>}
                        </td>
                        <td className="px-3 py-3 text-xs text-gray-500 text-center">
                          {o.follow_up_count > 0 ? (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-semibold">
                              {o.follow_up_count}
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            onClick={() => setActiveThread({
                              outreachId: o.id,
                              vendorName,
                              subject: o.email_subject,
                              status: o.status,
                            })}
                            className="btn-secondary text-xs py-1 px-2.5"
                          >
                            💬 View Thread
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Vendor quotes received ───────────────────────────────────────── */}
        <div className="card">
          <h2 className="font-semibold text-gray-900 mb-4">Vendor Quotes Received</h2>
          {!responses?.length ? (
            <p className="text-gray-400 text-sm">No responses yet. Send outreach to get started.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    {['Vendor', 'Available', 'Price', 'Type', 'Confidence', 'Status'].map(h => (
                      <th key={h} className="text-left px-3 py-2 font-medium text-gray-600">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {responses.map(r => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 font-medium text-gray-800 text-sm">
                        {vendorMap[r.vendor_id]?.business_name ?? `…${String(r.vendor_id).slice(-6)}`}
                      </td>
                      <td className="px-3 py-2">
                        {r.is_available === null || r.is_available === undefined
                          ? '—'
                          : r.is_available ? '✅ Yes' : '❌ No'}
                      </td>
                      <td className="px-3 py-2">
                        {r.quoted_price
                          ? `$${Number(r.quoted_price).toLocaleString()}`
                          : r.price_min && r.price_max
                            ? `$${Number(r.price_min).toLocaleString()} – $${Number(r.price_max).toLocaleString()}`
                            : '—'}
                      </td>
                      <td className="px-3 py-2 text-gray-500">{r.price_type || '—'}</td>
                      <td className="px-3 py-2">
                        <Badge status={r.parse_confidence || 'gray'} label={r.parse_confidence || '—'} />
                      </td>
                      <td className="px-3 py-2">
                        {r.needs_human_review
                          ? <Link to="/review-queue" className="text-yellow-600 hover:underline text-xs">Review needed</Link>
                          : <Badge label="Parsed" variant="green" />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Thread slide-over — rendered outside the scrolling content */}
      {activeThread && (
        <ThreadView
          outreachId={activeThread.outreachId}
          vendorName={activeThread.vendorName}
          subject={activeThread.subject}
          status={activeThread.status}
          onClose={() => setActiveThread(null)}
          onFollowUp={() => {
            refetchOutreach()
            qc.invalidateQueries({ queryKey: ['event-dashboard', id] })
          }}
        />
      )}
    </>
  )
}
