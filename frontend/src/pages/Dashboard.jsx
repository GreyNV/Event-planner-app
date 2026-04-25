import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { clientsApi, eventsApi, responsesApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Badge from '../components/shared/Badge'
import { format } from 'date-fns'

function StatCard({ label, value, icon, color = 'blue' }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-700',
    green: 'bg-green-50 text-green-700',
    yellow: 'bg-yellow-50 text-yellow-700',
    purple: 'bg-purple-50 text-purple-700',
  }
  return (
    <div className="card flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl ${colors[color]}`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value ?? '—'}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { data: clients, isLoading: loadingClients } = useQuery({
    queryKey: ['clients'],
    queryFn: () => clientsApi.list({ page: 1, page_size: 5 }).then((r) => r.data),
  })

  const { data: events, isLoading: loadingEvents } = useQuery({
    queryKey: ['events'],
    queryFn: () => eventsApi.list().then((r) => r.data),
  })

  const { data: reviewQueue } = useQuery({
    queryKey: ['review-queue'],
    queryFn: () => responsesApi.reviewQueue().then((r) => r.data),
  })

  const upcomingEvents = events?.filter(
    (e) => new Date(e.event_date) >= new Date() && e.status !== 'completed'
  ).slice(0, 5) || []

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">Overview of your active weddings</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Clients" value={clients?.total} icon="👰" color="purple" />
        <StatCard label="Upcoming Events" value={upcomingEvents.length} icon="📅" color="blue" />
        <StatCard label="Needs Review" value={reviewQueue?.length} icon="🔍" color="yellow" />
        <StatCard label="Total Events" value={events?.length} icon="✅" color="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming events */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Upcoming Events</h2>
            <Link to="/events" className="text-sm text-primary-600 hover:underline">View all →</Link>
          </div>
          {loadingEvents ? <LoadingSpinner message="Loading events..." /> : (
            <div className="space-y-3">
              {upcomingEvents.length === 0 && (
                <p className="text-sm text-gray-400">No upcoming events.</p>
              )}
              {upcomingEvents.map((event) => (
                <Link
                  key={event.id}
                  to={`/events/${event.id}`}
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">{event.name}</p>
                    <p className="text-xs text-gray-500">
                      {format(new Date(event.event_date), 'MMMM d, yyyy')} · {event.city}
                    </p>
                  </div>
                  <Badge status={event.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Review queue */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Review Queue</h2>
            <Link to="/review-queue" className="text-sm text-primary-600 hover:underline">View all →</Link>
          </div>
          {reviewQueue?.length === 0 && (
            <p className="text-sm text-gray-400">All responses reviewed.</p>
          )}
          <div className="space-y-3">
            {reviewQueue?.slice(0, 5).map((r) => (
              <Link
                key={r.id}
                to="/review-queue"
                className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p className="text-xs text-gray-500 font-mono truncate max-w-xs">{r.review_reason}</p>
                </div>
                <Badge label="Review" status="needs_review" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
