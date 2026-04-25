import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { vendorsApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'

function Row({ label, value }) {
  return (
    <div className="flex justify-between text-sm py-2 border-b border-gray-50">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium">{value === null || value === undefined ? '—' : value === true ? '✅ Yes' : value === false ? '❌ No' : value}</span>
    </div>
  )
}

export default function VendorDetail() {
  const { id } = useParams()
  const qc = useQueryClient()

  const { data: vendor, isLoading } = useQuery({
    queryKey: ['vendor', id],
    queryFn: () => vendorsApi.get(id).then(r => r.data),
  })

  const kashrusMutation = useMutation({
    mutationFn: (data) => vendorsApi.updateKashrus(id, data),
    onSuccess: () => qc.invalidateQueries(['vendor', id]),
  })

  if (isLoading) return <LoadingSpinner />

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/vendors" className="text-gray-400 hover:text-gray-600">← Back</Link>
        <h1 className="text-2xl font-bold">{vendor.business_name}</h1>
        {!vendor.is_active && <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">Inactive</span>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <h2 className="font-semibold mb-3">Contact</h2>
          <Row label="Contact" value={vendor.contact_name} />
          <Row label="Email" value={vendor.email} />
          <Row label="Phone" value={vendor.phone} />
          <Row label="Website" value={vendor.website} />
          <Row label="City" value={vendor.city} />
          <Row label="State" value={vendor.state} />
        </div>

        <div className="card">
          <h2 className="font-semibold mb-3">Compliance</h2>
          <Row label="Kosher Certified" value={vendor.kosher_certified} />
          <Row label="Kashrus Authority" value={vendor.kashrus_authority} />
          <Row label="Chalav Yisrael" value={vendor.chalav_yisrael} />
          <Row label="Pas Yisrael" value={vendor.pas_yisrael} />
          <Row label="Glatt" value={vendor.glatt} />
          <Row label="Mechitza Available" value={vendor.mechitza_available} />
          <Row label="Mechitza Type" value={vendor.mechitza_type} />
          <Row label="Jewish Repertoire" value={vendor.jewish_repertoire} />
          <Row label="Shomer Shabbat" value={vendor.shomer_shabbat} />
        </div>

        <div className="card">
          <h2 className="font-semibold mb-3">Kashrus Verification</h2>
          <Row label="Verified" value={vendor.kashrus_verified} />
          <Row label="Status" value={vendor.kashrus_verification_status} />
          <div className="mt-4 space-y-2">
            <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Quick Actions</p>
            <button
              onClick={() => kashrusMutation.mutate({
                kashrus_verified: true,
                kashrus_verification_status: 'verified',
                kashrus_verified_by: 'Manual',
              })}
              disabled={kashrusMutation.isPending || vendor.kashrus_verified}
              className="btn-primary w-full text-sm"
            >
              ✅ Mark as Verified
            </button>
            <button
              onClick={() => kashrusMutation.mutate({
                kashrus_verified: false,
                kashrus_verification_status: 'rejected',
              })}
              disabled={kashrusMutation.isPending}
              className="btn-secondary w-full text-sm"
            >
              ❌ Mark as Rejected
            </button>
          </div>
        </div>
      </div>

      {vendor.notes && (
        <div className="card">
          <h2 className="font-semibold mb-2">Notes</h2>
          <p className="text-sm text-gray-700">{vendor.notes}</p>
        </div>
      )}
    </div>
  )
}
