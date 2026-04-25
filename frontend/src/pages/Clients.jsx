import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { clientsApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Badge from '../components/shared/Badge'

function NewClientModal({ onClose }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    chosson_name: '', kallah_name: '', chosson_family: '', kallah_family: '',
    primary_contact_name: '', primary_contact_phone: '', primary_contact_email: '',
    denomination: 'Ashkenazi Orthodox', community_notes: '', total_budget: '',
  })
  const mutation = useMutation({
    mutationFn: (data) => clientsApi.create(data),
    onSuccess: () => { qc.invalidateQueries(['clients']); onClose() },
  })

  function handleSubmit(e) {
    e.preventDefault()
    const data = { ...form, total_budget: form.total_budget ? Number(form.total_budget) : null }
    mutation.mutate(data)
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b flex justify-between items-center">
          <h2 className="font-semibold text-lg">New Client</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Chosson (Groom)</label>
              <input className="input" value={form.chosson_name} onChange={e => setForm({...form, chosson_name: e.target.value})} required />
            </div>
            <div>
              <label className="label">Kallah (Bride)</label>
              <input className="input" value={form.kallah_name} onChange={e => setForm({...form, kallah_name: e.target.value})} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Chosson Family</label>
              <input className="input" value={form.chosson_family} onChange={e => setForm({...form, chosson_family: e.target.value})} />
            </div>
            <div>
              <label className="label">Kallah Family</label>
              <input className="input" value={form.kallah_family} onChange={e => setForm({...form, kallah_family: e.target.value})} />
            </div>
          </div>
          <div>
            <label className="label">Contact Name</label>
            <input className="input" value={form.primary_contact_name} onChange={e => setForm({...form, primary_contact_name: e.target.value})} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Contact Phone</label>
              <input className="input" type="tel" value={form.primary_contact_phone} onChange={e => setForm({...form, primary_contact_phone: e.target.value})} />
            </div>
            <div>
              <label className="label">Contact Email</label>
              <input className="input" type="email" value={form.primary_contact_email} onChange={e => setForm({...form, primary_contact_email: e.target.value})} />
            </div>
          </div>
          <div>
            <label className="label">Community / Denomination</label>
            <input className="input" value={form.denomination} onChange={e => setForm({...form, denomination: e.target.value})} />
          </div>
          <div>
            <label className="label">Community Notes</label>
            <textarea className="input" rows={2} placeholder="e.g. Boro Park, Satmar" value={form.community_notes} onChange={e => setForm({...form, community_notes: e.target.value})} />
          </div>
          <div>
            <label className="label">Total Budget (USD)</label>
            <input className="input" type="number" step="100" value={form.total_budget} onChange={e => setForm({...form, total_budget: e.target.value})} />
          </div>
          {mutation.error && <p className="text-red-600 text-sm">{mutation.error.message}</p>}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
              {mutation.isPending ? 'Creating...' : 'Create Client'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Clients() {
  const [showModal, setShowModal] = useState(false)
  const { data, isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => clientsApi.list({ page: 1, page_size: 50 }).then(r => r.data),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Clients</h1>
          <p className="text-gray-500 text-sm mt-1">{data?.total ?? 0} couples</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary">+ New Client</button>
      </div>

      {isLoading ? <LoadingSpinner /> : (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                {['Couple', 'Community', 'Budget', 'Status', ''].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-medium text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {data?.items?.map(client => (
                <tr key={client.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium">{client.chosson_name} & {client.kallah_name}</p>
                    <p className="text-xs text-gray-500">{client.primary_contact_name}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{client.denomination}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {client.total_budget ? `$${Number(client.total_budget).toLocaleString()}` : '—'}
                  </td>
                  <td className="px-4 py-3"><Badge status={client.status} /></td>
                  <td className="px-4 py-3">
                    <Link to={`/clients/${client.id}`} className="text-primary-600 hover:underline text-xs">View →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && <NewClientModal onClose={() => setShowModal(false)} />}
    </div>
  )
}
