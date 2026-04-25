import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { vendorsApi, outreachApi, eventsApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'

export default function OutreachCompose() {
  const { id: eventId } = useParams()
  const [step, setStep] = useState('select') // 'select' | 'review' | 'sent'
  const [selectedVendors, setSelectedVendors] = useState([])
  const [drafts, setDrafts] = useState([])
  const [editedDrafts, setEditedDrafts] = useState({})

  const { data: event } = useQuery({
    queryKey: ['event', eventId],
    queryFn: () => eventsApi.get(eventId).then(r => r.data),
  })

  const { data: vendors, isLoading } = useQuery({
    queryKey: ['vendors-all'],
    queryFn: () => vendorsApi.list({ is_active: true }).then(r => r.data),
  })

  const composeMutation = useMutation({
    mutationFn: (vendor_ids) => outreachApi.compose({ event_id: eventId, vendor_ids }),
    onSuccess: (res) => {
      setDrafts(res.data.drafts)
      const initial = {}
      res.data.drafts.forEach(d => { initial[d.outreach_request_id] = { subject: d.subject, body: d.body } })
      setEditedDrafts(initial)
      setStep('review')
    },
  })

  const sendMutation = useMutation({
    mutationFn: (ids) => outreachApi.send({ outreach_request_ids: ids }),
    onSuccess: () => setStep('sent'),
  })

  function toggleVendor(id) {
    setSelectedVendors(prev => prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id])
  }

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to={`/events/${eventId}`} className="text-gray-400 hover:text-gray-600">← Back to Event</Link>
        <h1 className="text-2xl font-bold">Outreach Composer</h1>
      </div>

      {step === 'select' && (
        <div className="space-y-4">
          <div className="card">
            <h2 className="font-semibold mb-1">Event: {event?.name}</h2>
            <p className="text-sm text-gray-500">Select vendors to contact for this event. Claude will compose personalised emails for each.</p>
          </div>

          <div className="card p-0 overflow-hidden">
            <div className="p-4 border-b bg-gray-50 flex items-center justify-between">
              <p className="text-sm font-medium">{selectedVendors.length} vendors selected</p>
              <button
                onClick={() => composeMutation.mutate(selectedVendors)}
                disabled={selectedVendors.length === 0 || composeMutation.isPending}
                className="btn-primary text-sm"
              >
                {composeMutation.isPending ? '⏳ Composing with Claude...' : '✨ Compose Emails'}
              </button>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="w-10 px-4 py-2"></th>
                  {['Vendor', 'Category', 'City', 'Kosher', 'Mechitza'].map(h => (
                    <th key={h} className="text-left px-4 py-2 font-medium text-gray-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {vendors?.map(v => (
                  <tr key={v.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => toggleVendor(v.id)}>
                    <td className="px-4 py-2">
                      <input type="checkbox" checked={selectedVendors.includes(v.id)} readOnly className="rounded" />
                    </td>
                    <td className="px-4 py-2 font-medium">{v.business_name}</td>
                    <td className="px-4 py-2 text-gray-500 text-xs">{v.category_id || '—'}</td>
                    <td className="px-4 py-2 text-gray-500">{v.city || '—'}</td>
                    <td className="px-4 py-2">{v.kosher_certified ? '✅' : '—'}</td>
                    <td className="px-4 py-2">{v.mechitza_available ? '✅' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {step === 'review' && (
        <div className="space-y-4">
          <div className="card bg-blue-50 border-blue-100">
            <p className="text-sm text-blue-800">
              ✨ Claude has composed {drafts.length} email{drafts.length !== 1 ? 's' : ''}. Review and edit before sending.
            </p>
          </div>
          {drafts.map(draft => (
            <div key={draft.outreach_request_id} className="card space-y-3">
              <div>
                <label className="label">Subject</label>
                <input
                  className="input"
                  value={editedDrafts[draft.outreach_request_id]?.subject || ''}
                  onChange={e => setEditedDrafts(prev => ({
                    ...prev,
                    [draft.outreach_request_id]: { ...prev[draft.outreach_request_id], subject: e.target.value }
                  }))}
                />
              </div>
              <div>
                <label className="label">Body</label>
                <textarea
                  className="input font-mono text-xs"
                  rows={10}
                  value={editedDrafts[draft.outreach_request_id]?.body || ''}
                  onChange={e => setEditedDrafts(prev => ({
                    ...prev,
                    [draft.outreach_request_id]: { ...prev[draft.outreach_request_id], body: e.target.value }
                  }))}
                />
              </div>
            </div>
          ))}
          <div className="flex gap-3">
            <button onClick={() => setStep('select')} className="btn-secondary">← Re-select</button>
            <button
              onClick={() => sendMutation.mutate(drafts.map(d => d.outreach_request_id))}
              disabled={sendMutation.isPending}
              className="btn-primary"
            >
              {sendMutation.isPending ? 'Sending...' : `📤 Send ${drafts.length} Email${drafts.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </div>
      )}

      {step === 'sent' && (
        <div className="card text-center py-16">
          <div className="text-5xl mb-4">✅</div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Emails Sent!</h2>
          <p className="text-gray-500 mb-6">Vendor responses will appear in the event dashboard as they arrive.</p>
          <Link to={`/events/${eventId}`} className="btn-primary">← Back to Event Dashboard</Link>
        </div>
      )}
    </div>
  )
}
