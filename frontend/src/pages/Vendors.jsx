import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { vendorsApi, categoriesApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'

function NewVendorModal({ categories, onClose }) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    business_name: '', contact_name: '', email: '', phone: '', website: '',
    city: '', state: '', category_id: '',
    kosher_certified: false, mechitza_available: false, jewish_repertoire: false,
    notes: '',
  })
  const mutation = useMutation({
    mutationFn: (data) => vendorsApi.create(data),
    onSuccess: () => { qc.invalidateQueries(['vendors']); onClose() },
  })

  function handleSubmit(e) {
    e.preventDefault()
    mutation.mutate({ ...form, category_id: form.category_id || null })
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b flex justify-between items-center">
          <h2 className="font-semibold text-lg">Add Vendor</h2>
          <button onClick={onClose} className="text-gray-400 text-xl">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="label">Business Name</label>
            <input className="input" value={form.business_name} onChange={e => setForm({...form, business_name: e.target.value})} required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category_id} onChange={e => setForm({...form, category_id: e.target.value})}>
                <option value="">Select...</option>
                {categories?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Contact Name</label>
              <input className="input" value={form.contact_name} onChange={e => setForm({...form, contact_name: e.target.value})} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Email</label>
              <input className="input" type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
            </div>
            <div>
              <label className="label">Phone</label>
              <input className="input" type="tel" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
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
              ['kosher_certified', 'Kosher Certified'],
              ['mechitza_available', 'Mechitza Available'],
              ['jewish_repertoire', 'Jewish Repertoire (Music)'],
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
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
              {mutation.isPending ? 'Adding...' : 'Add Vendor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function Vendors() {
  const [showModal, setShowModal] = useState(false)
  const [filters, setFilters] = useState({ category_id: '', city: '' })

  const { data: vendors, isLoading } = useQuery({
    queryKey: ['vendors', filters],
    queryFn: () => vendorsApi.list(filters).then(r => r.data),
  })

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list().then(r => r.data),
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vendors</h1>
          <p className="text-gray-500 text-sm">{vendors?.length ?? 0} vendors</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary">+ Add Vendor</button>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <select className="input max-w-48" value={filters.category_id} onChange={e => setFilters({...filters, category_id: e.target.value})}>
          <option value="">All categories</option>
          {categories?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input className="input max-w-48" placeholder="Filter by city..." value={filters.city} onChange={e => setFilters({...filters, city: e.target.value})} />
      </div>

      {isLoading ? <LoadingSpinner /> : (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                {['Vendor', 'City', 'Kosher', 'Mechitza', 'Verified', ''].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-medium text-gray-600">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {vendors?.map(v => (
                <tr key={v.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium">{v.business_name}</p>
                    <p className="text-xs text-gray-500">{v.contact_name}</p>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{v.city || '—'}</td>
                  <td className="px-4 py-3">{v.kosher_certified === true ? '✅' : v.kosher_certified === false ? '❌' : '—'}</td>
                  <td className="px-4 py-3">{v.mechitza_available === true ? '✅' : '—'}</td>
                  <td className="px-4 py-3">{v.kashrus_verified ? '✅ Verified' : <span className="text-gray-400">—</span>}</td>
                  <td className="px-4 py-3">
                    <Link to={`/vendors/${v.id}`} className="text-primary-600 hover:underline text-xs">View →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && <NewVendorModal categories={categories} onClose={() => setShowModal(false)} />}
    </div>
  )
}
