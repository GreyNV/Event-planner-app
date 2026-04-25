import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { reportsApi } from '../api/client'

export default function ReportView() {
  const { eventId } = useParams()
  const [result, setResult] = useState(null)

  const mutation = useMutation({
    mutationFn: () => reportsApi.generate(eventId),
    onSuccess: (res) => setResult(res.data),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to={`/events/${eventId}`} className="text-gray-400 hover:text-gray-600">← Back to Event</Link>
        <h1 className="text-2xl font-bold">Client Report</h1>
      </div>

      {!result ? (
        <div className="card text-center py-16">
          <p className="text-5xl mb-4">📄</p>
          <h2 className="text-xl font-semibold mb-2">Generate a Client Report</h2>
          <p className="text-gray-500 mb-6 max-w-md mx-auto">
            Claude will compile all vendor quotes and selections into a professional summary PDF for your clients.
          </p>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="btn-primary"
          >
            {mutation.isPending ? '⏳ Generating with Claude...' : '✨ Generate Report'}
          </button>
          {mutation.error && <p className="text-red-600 text-sm mt-3">{mutation.error.message}</p>}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card bg-green-50 border-green-100 flex items-center justify-between">
            <div>
              <p className="font-semibold text-green-900">Report Generated</p>
              <p className="text-sm text-green-700 mt-1">Share this link with your clients (no login required)</p>
              <p className="text-xs font-mono text-green-800 mt-1 break-all">{result.share_url}</p>
            </div>
            <a href={result.share_url} target="_blank" rel="noopener noreferrer" className="btn-primary text-sm ml-4 whitespace-nowrap">
              Open PDF →
            </a>
          </div>

          <div className="card">
            <h2 className="font-semibold mb-3">Report Narrative</h2>
            <div className="prose prose-sm max-w-none text-gray-700 whitespace-pre-wrap">{result.narrative}</div>
          </div>

          <button
            onClick={() => { setResult(null); mutation.reset() }}
            className="btn-secondary"
          >
            Regenerate
          </button>
        </div>
      )}
    </div>
  )
}
