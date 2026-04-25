import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { responsesApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'

export default function ReviewQueue() {
  const qc = useQueryClient()
  const [expanded, setExpanded] = useState(null)
  const [edits, setEdits] = useState({})

  const { data: queue, isLoading } = useQuery({
    queryKey: ['review-queue'],
    queryFn: () => responsesApi.reviewQueue().then(r => r.data),
    refetchInterval: 30000,
  })

  const reviewMutation = useMutation({
    mutationFn: ({ id, data }) => responsesApi.review(id, data),
    onSuccess: () => qc.invalidateQueries(['review-queue']),
  })

  function startEdit(r) {
    setExpanded(r.id)
    setEdits(prev => ({
      ...prev,
      [r.id]: {
        is_available: r.is_available ?? '',
        quoted_price: r.quoted_price ?? '',
        price_type: r.price_type ?? '',
        conditions: r.conditions ?? '',
        vendor_notes: r.vendor_notes ?? '',
        needs_human_review: false,
      }
    }))
  }

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Review Queue</h1>
        <p className="text-gray-500 text-sm mt-1">
          {queue?.length ?? 0} response{queue?.length !== 1 ? 's' : ''} need human review
        </p>
      </div>

      {queue?.length === 0 && (
        <div className="card text-center py-16">
          <p className="text-4xl mb-3">✅</p>
          <p className="text-gray-500">All caught up — no responses need review.</p>
        </div>
      )}

      <div className="space-y-4">
        {queue?.map(r => (
          <div key={r.id} className="card border-l-4 border-yellow-400">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <p className="text-sm font-medium text-yellow-800">⚠️ {r.review_reason}</p>
                <p className="text-xs text-gray-500 mt-1">
                  From: {r.from_email} · Received: {new Date(r.received_at).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => expanded === r.id ? setExpanded(null) : startEdit(r)}
                className="btn-secondary text-sm ml-4"
              >
                {expanded === r.id ? 'Collapse' : 'Review'}
              </button>
            </div>

            {expanded === r.id && (
              <div className="mt-4 space-y-4">
                {/* Raw email */}
                <div>
                  <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">Raw Email</p>
                  <pre className="text-xs bg-gray-50 rounded-lg p-3 overflow-auto max-h-40 whitespace-pre-wrap text-gray-700">
                    {r.raw_email_body}
                  </pre>
                </div>

                {/* Edit parsed fields */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Available?</label>
                    <select className="input" value={edits[r.id]?.is_available ?? ''} onChange={e => setEdits(p => ({...p, [r.id]: {...p[r.id], is_available: e.target.value === '' ? null : e.target.value === 'true'}}))}>
                      <option value="">Unknown</option>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Quoted Price</label>
                    <input className="input" type="number" value={edits[r.id]?.quoted_price} onChange={e => setEdits(p => ({...p, [r.id]: {...p[r.id], quoted_price: e.target.value}}))} />
                  </div>
                  <div>
                    <label className="label">Price Type</label>
                    <select className="input" value={edits[r.id]?.price_type} onChange={e => setEdits(p => ({...p, [r.id]: {...p[r.id], price_type: e.target.value}}))}>
                      <option value="">—</option>
                      {['per_head', 'flat', 'hourly', 'range'].map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="label">Conditions</label>
                  <textarea className="input" rows={2} value={edits[r.id]?.conditions} onChange={e => setEdits(p => ({...p, [r.id]: {...p[r.id], conditions: e.target.value}}))} />
                </div>
                <div>
                  <label className="label">Vendor Notes</label>
                  <textarea className="input" rows={2} value={edits[r.id]?.vendor_notes} onChange={e => setEdits(p => ({...p, [r.id]: {...p[r.id], vendor_notes: e.target.value}}))} />
                </div>

                <button
                  onClick={() => reviewMutation.mutate({ id: r.id, data: edits[r.id] })}
                  disabled={reviewMutation.isPending}
                  className="btn-primary"
                >
                  {reviewMutation.isPending ? 'Saving...' : '✅ Mark as Reviewed'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
