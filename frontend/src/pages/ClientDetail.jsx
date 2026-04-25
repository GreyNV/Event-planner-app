import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { clientsApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Badge from '../components/shared/Badge'
import { format } from 'date-fns'

export default function ClientDetail() {
  const { id } = useParams()

  const { data: client, isLoading } = useQuery({
    queryKey: ['client', id],
    queryFn: () => clientsApi.get(id).then(r => r.data),
  })

  const { data: events } = useQuery({
    queryKey: ['client-events', id],
    queryFn: () => clientsApi.events(id).then(r => r.data),
    enabled: !!id,
  })

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/clients" className="text-gray-400 hover:text-gray-600">← Back</Link>
        <div>
          <h1 className="text-2xl font-bold">{client.chosson_name} & {client.kallah_name}</h1>
          <p className="text-gray-500 text-sm">{client.denomination} · {client.community_notes}</p>
        </div>
        <Badge status={client.status} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card space-y-3">
          <h2 className="font-semibold text-gray-900 mb-3">Couple Details</h2>
          <Row label="Chosson" value={client.chosson_name} />
          <Row label="Kallah" value={client.kallah_name} />
          <Row label="Chosson Family" value={client.chosson_family} />
          <Row label="Kallah Family" value={client.kallah_family} />
        </div>
        <div className="card space-y-3">
          <h2 className="font-semibold text-gray-900 mb-3">Contact</h2>
          <Row label="Name" value={client.primary_contact_name} />
          <Row label="Phone" value={client.primary_contact_phone} />
          <Row label="Email" value={client.primary_contact_email} />
        </div>
        <div className="card space-y-3">
          <h2 className="font-semibold text-gray-900 mb-3">Budget</h2>
          <Row label="Total Budget" value={client.total_budget ? `$${Number(client.total_budget).toLocaleString()}` : '—'} />
          <Row label="Currency" value={client.currency} />
          <Row label="Community Notes" value={client.community_notes} />
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-900">Events</h2>
          <Link to="/events" className="btn-primary text-sm">+ Add Event</Link>
        </div>
        {!events?.length ? (
          <p className="text-gray-400 text-sm">No events yet.</p>
        ) : (
          <div className="space-y-3">
            {events.map(event => (
              <Link
                key={event.id}
                to={`/events/${event.id}`}
                className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 border border-gray-100"
              >
                <div>
                  <p className="font-medium text-sm">{event.name}</p>
                  <p className="text-xs text-gray-500">
                    {format(new Date(event.event_date), 'MMMM d, yyyy')} · {event.city}, {event.state}
                  </p>
                </div>
                <Badge status={event.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="text-gray-900 font-medium">{value || '—'}</span>
    </div>
  )
}
