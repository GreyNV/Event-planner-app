/**
 * ThreadView — slide-over panel showing the full email thread for one outreach request.
 *
 * Sources combined into one timeline (from the backend GET /outreach/:id/thread):
 *   outreach_sent  — initial email composed by Claude and sent by the organiser
 *   follow_up      — follow-up emails sent by the organiser
 *   vendor_reply   — inbound replies from the vendor, with Claude-parsed summary
 *
 * Props:
 *   outreachId   string        ID of the OutreachRequest to show
 *   vendorName   string|null   Display name for the panel header
 *   subject      string|null   Email subject for the panel header
 *   status       string|null   Current outreach status (controls which actions show)
 *   onClose      () => void    Close the panel
 *   onFollowUp   () => void    Called after a follow-up is sent (triggers refetch upstream)
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { outreachApi } from '../api/client'
import LoadingSpinner from './shared/LoadingSpinner'
import Badge from './shared/Badge'
import { format } from 'date-fns'

// ── Formatting helpers ────────────────────────────────────────────────────────

function fmtDate(at) {
  if (!at) return '—'
  try { return format(new Date(at), 'MMM d, yyyy · h:mm a') } catch { return at }
}

function fmtPrice(parsed) {
  if (!parsed) return null
  if (parsed.quoted_price) return `$${Number(parsed.quoted_price).toLocaleString()} (${parsed.price_type ?? 'flat'})`
  if (parsed.price_min && parsed.price_max) {
    return `$${Number(parsed.price_min).toLocaleString()} – $${Number(parsed.price_max).toLocaleString()} (${parsed.price_type ?? 'range'})`
  }
  return null
}

// ── Per-event-type renderers ──────────────────────────────────────────────────

function OutreachSentEvent({ event }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-xs text-primary-700 font-semibold">
        <span>📧 Outreach sent</span>
        <span className="font-normal text-gray-400">{fmtDate(event.at)}</span>
      </div>
      {event.from_email && (
        <p className="text-xs text-gray-400">From: {event.from_email}</p>
      )}
      {event.subject && (
        <p className="text-sm font-medium text-gray-800 mt-1">{event.subject}</p>
      )}
      <pre className="mt-2 text-xs text-gray-700 bg-primary-50 border border-primary-100 rounded-lg p-3 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
        {event.body}
      </pre>
    </div>
  )
}

function FollowUpEvent({ event }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-xs text-indigo-700 font-semibold">
        <span>🔁 Follow-up sent</span>
        <span className="font-normal text-gray-400">{fmtDate(event.at)}</span>
      </div>
      {event.subject && (
        <p className="text-sm font-medium text-gray-800 mt-1">{event.subject}</p>
      )}
      <pre className="mt-2 text-xs text-gray-700 bg-indigo-50 border border-indigo-100 rounded-lg p-3 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
        {event.body}
      </pre>
    </div>
  )
}

function VendorReplyEvent({ event }) {
  const p = event.parsed
  const price = fmtPrice(p)

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-xs text-gray-600 font-semibold">
        <span>💬 Vendor reply</span>
        <span className="font-normal text-gray-400">{fmtDate(event.at)}</span>
      </div>
      {event.from_email && (
        <p className="text-xs text-gray-400">From: {event.from_email}</p>
      )}

      {/* Raw email */}
      <pre className="mt-2 text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-lg p-3 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
        {event.body || '(No email body)'}
      </pre>

      {/* Claude-parsed summary */}
      {p && (
        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 space-y-2">
          <p className="text-xs font-semibold text-amber-800 uppercase tracking-wide">
            ✨ Claude extracted
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <div>
              <span className="text-gray-500">Available: </span>
              <span className="font-medium text-gray-800">
                {p.is_available === null || p.is_available === undefined
                  ? '—'
                  : p.is_available ? '✅ Yes' : '❌ No'}
              </span>
            </div>
            <div>
              <span className="text-gray-500">Price: </span>
              <span className="font-medium text-gray-800">{price ?? '—'}</span>
            </div>
            {p.conditions && (
              <div className="col-span-2">
                <span className="text-gray-500">Conditions: </span>
                <span className="font-medium text-gray-800">{p.conditions}</span>
              </div>
            )}
            {p.vendor_notes && (
              <div className="col-span-2">
                <span className="text-gray-500">Notes: </span>
                <span className="font-medium text-gray-800">{p.vendor_notes}</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 pt-1">
            {p.parse_confidence && (
              <Badge label={`${p.parse_confidence} confidence`} variant={
                p.parse_confidence === 'high' ? 'green' : p.parse_confidence === 'medium' ? 'yellow' : 'red'
              } />
            )}
            {p.needs_human_review && (
              <Badge label="Needs review" variant="yellow" />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function ThreadView({ outreachId, vendorName, subject, status, onClose, onFollowUp }) {
  const qc = useQueryClient()

  const { data: thread, isLoading, isError } = useQuery({
    queryKey: ['outreach-thread', outreachId],
    queryFn: () => outreachApi.thread(outreachId).then((r) => r.data),
    enabled: !!outreachId,
  })

  const followUpMutation = useMutation({
    mutationFn: () => outreachApi.followUp(outreachId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['outreach-thread', outreachId] })
      qc.invalidateQueries({ queryKey: ['outreach-list'] })
      onFollowUp?.()
    },
  })

  const sendMutation = useMutation({
    mutationFn: () => outreachApi.sendSingle(outreachId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['outreach-thread', outreachId] })
      qc.invalidateQueries({ queryKey: ['outreach-list'] })
      onFollowUp?.()
    },
  })

  const canSend     = status === 'pending'
  const canFollowUp = status === 'sent' || status === 'no_response'

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 z-40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-xl flex flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-gray-200 bg-gray-50 flex-shrink-0">
          <div className="min-w-0 pr-4">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-0.5">Email thread</p>
            <h2 className="text-base font-semibold text-gray-900 truncate">
              {vendorName ?? 'Vendor'}
            </h2>
            {subject && (
              <p className="text-xs text-gray-500 mt-0.5 truncate">{subject}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none flex-shrink-0 mt-0.5"
            aria-label="Close thread"
          >
            ×
          </button>
        </div>

        {/* Thread body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {isLoading && <LoadingSpinner message="Loading thread…" />}

          {isError && (
            <div className="text-center py-12">
              <p className="text-gray-400">Failed to load thread. Please try again.</p>
            </div>
          )}

          {!isLoading && !isError && (!thread || thread.length === 0) && (
            <div className="text-center py-16">
              <p className="text-4xl mb-3">📭</p>
              <p className="text-gray-400 text-sm">
                {status === 'pending'
                  ? 'This email hasn\'t been sent yet.'
                  : 'No messages in this thread yet.'}
              </p>
            </div>
          )}

          {thread?.map((event, i) => (
            <div key={i} className={`rounded-xl border p-4 ${
              event.type === 'vendor_reply'
                ? 'border-gray-200 bg-white'
                : 'border-primary-100 bg-white'
            }`}>
              {event.type === 'outreach_sent' && <OutreachSentEvent event={event} />}
              {event.type === 'follow_up'     && <FollowUpEvent event={event} />}
              {event.type === 'vendor_reply'  && <VendorReplyEvent event={event} />}
            </div>
          ))}
        </div>

        {/* Footer actions */}
        {(canSend || canFollowUp) && (
          <div className="flex items-center gap-3 px-5 py-4 border-t border-gray-200 bg-gray-50 flex-shrink-0">
            {canSend && (
              <button
                onClick={() => sendMutation.mutate()}
                disabled={sendMutation.isPending}
                className="btn-primary text-sm"
              >
                {sendMutation.isPending ? 'Sending…' : '📤 Send Email'}
              </button>
            )}
            {canFollowUp && (
              <button
                onClick={() => {
                  if (window.confirm('Send a follow-up email to this vendor?')) {
                    followUpMutation.mutate()
                  }
                }}
                disabled={followUpMutation.isPending}
                className="btn-secondary text-sm"
              >
                {followUpMutation.isPending ? 'Sending…' : '🔁 Send Follow-up'}
              </button>
            )}
            <p className="text-xs text-gray-400 ml-auto">
              {thread?.length ?? 0} message{(thread?.length ?? 0) !== 1 ? 's' : ''} in thread
            </p>
          </div>
        )}
      </div>
    </>
  )
}
