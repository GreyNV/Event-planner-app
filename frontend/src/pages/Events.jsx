import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { eventsApi, clientsApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Badge from '../components/shared/Badge'
import { format } from 'date-fns'

function NewEventModal({ onClose }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    client_id: '', name: '', event_type: 'chuppah', event_date: '',
    start_time: '', guest_count_approx: '', city: '', state: '',
    gender_separation: true, is_motzei_shabbat: false,
    during_sefirah: false, during_three_weeks: false, notes: '',
  })

  const { data: clients } = useQuery({
    queryKey: ['clients-all'],
    queryFn: () => clientsApi.list({ page: 1, page_size: 100 }).then(r => r.data.items),
  })

  const mutation = useMutation({
    mutationFn: (data) => eventsApi.create(data),
    onSuccess: () => { qc.invalidateQueries(['events']); onClose() },
  })

  function handleSubmit(e) {
    e.preventDefault()
    const data = {
      ...form,
      guest_count_approx: form.guest_count_approx ? Number(form.guest_count_approx) : null,
      start_time: form.start_time || null,
    }
    mutation.mutate(data)
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b flex justify-between items-center">
          <h2 className="font-semibold text-lg">New Event</h2>
          <button onClick={onClose} className="text-gray-400 text-xl">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="label">Client (Couple)</label>
            <select className="input" value={form.client_id} onChange={e => setForm({...form, client_id: e.target.value})} required>
              <option value="">Select couple...</option>
              {clients?.map(c => (
                <option key={c.id} value={c.id}>{c.chosson_name} & {c.kallah_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Event Name</label>
            <input className="input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. Chuppah & Reception" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Event Type</label>
              <select className="input" value={form.event_type} onChange={e => setForm({...form, event_type: e.target.value})}>
                {['chuppah', 'tish', 'reception', 'sheva_brachot', 'other'].map(t => (
                  <option key={t} value={t}>{t.replace('_', ' ')}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Date</label>
              <input className="input" type="date" value={form.event_date} onChange={e => setForm({...form, event_date: e.target.value})} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Start Time</label>
              <input className="input" type="time" value={form.start_time} onChange={e => setForm({...form, start_time: e.target.value})} />
            </div>
            <div>
              <label className="label">Guest Count (approx)</label>
              <input className="input" type="number" value={form.guest_count_approx} onChange={e => setForm({...form, guest_count_approx: e.target.value})} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">City</label>
              <input className="input" value={form.city} onChange={e => setForm({...form, city: e.target.value})} />
            </div>
            <div>
              <label className="label">State</label>
              <input className="input" value={form.state} onChange={e => setForm({...form, state: e.target.value})} placeholder="NY" />
            </div>
          </div>
          <div className="space-y-2">
            {[
              ['gender_separation', 'Mechitza / Gender Separation Required'],
              ['is_motzei_shabbat', 'Motzei Shabbat event'],
              ['during_sefirah', 'During Sefirah'],
              ['during_three_weeks', 'During Three Weeks'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form[key]} onChange={e => setForm({...form, [key]: e.target.checked})} className="rounded" />
                {label}
              </label>
            ))}
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea className="input" rows={2} value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} />
          </div>
          {mutation.error && <p className="text-red-600 text-sm">{mutation.error.message}</p>}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
              {mutation.isPending ? 'Creating...' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Events() {
  const [showModal, setShowModal] = useState(false)
  const { data: events, isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => eventsApi.list().then(r => r.data),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Events</h1>
          <p className="text-gray-500 text-sm mt-1">{events?.length ?? 0} events</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary">+ New Event</button>
      </div>

      {isLoading ? <LoadingSpinner /> : (
        <div className="space-y-3">
          {events?.map(event => (
            <Link
              key={event.id}
              to={`/events/${event.id}`}
              className="card flex items-center justify-between hover:border-primary-200 transition-colors block"
            >
              <div>
                <p className="font-semibold text-gray-900">{event.name}</p>
                <p className="text-sm text-gray-500">
                  {format(new Date(event.event_date), 'EEEE, MMMM d yyyy')}
                  {event.city && ` · ${event.city}, ${event.state}`}
                  {event.guest_count_approx && ` · ~${event.guest_count_approx} guests`}
                </p>
                <div className="flex gap-2 mt-2">
                  {event.gender_separation && <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">Mechitza</span>}
                  {event.during_sefirah && <span className="text-xs bg-yellow-50 text-yellow-700 px-2 py-0.5 rounded-full">Sefirah</span>}
                  {event.is_motzei_shabbat && <span className="text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full">Motzei Shabbat</span>}
                </div>
              </div>
              <Badge status={event.status} />
            </Link>
          ))}
          {events?.length === 0 && <p className="text-gray-400 text-sm text-center py-10">No events yet. Create your first event.</p>}
        </div>
      )}

      {showModal && <NewEventModal onClose={() => setShowModal(false)} />}
    </div>
  )
}
