import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { adminApi } from '../api/client'
import LoadingSpinner from '../components/shared/LoadingSpinner'
import Badge from '../components/shared/Badge'
import { format } from 'date-fns'

// ── Status badge helpers ───────────────────────────────────────────────────────

const STATUS_VARIANT = {
  active:           'green',
  pending_approval: 'yellow',
  deactivated:      'red',
}

const ROLE_VARIANT = {
  admin:     'red',
  organiser: 'blue',
  client:    'purple',
}

function StatusBadge({ status }) {
  return <Badge label={status.replace('_', ' ')} variant={STATUS_VARIANT[status] ?? 'gray'} />
}

function RoleBadge({ role }) {
  return <Badge label={role} variant={ROLE_VARIANT[role] ?? 'gray'} />
}

// ── Pending Approvals panel ───────────────────────────────────────────────────

function PendingApprovals() {
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', 'pending_approval'],
    queryFn: () => adminApi.listUsers({ account_status: 'pending_approval' }).then((r) => r.data),
  })

  const approveMutation = useMutation({
    mutationFn: (id) => adminApi.approveUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] })
    },
  })

  const deactivateMutation = useMutation({
    mutationFn: (id) => adminApi.deactivateUser(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] })
    },
  })

  if (isLoading) return <LoadingSpinner message="Loading pending approvals…" />

  const pending = data?.items ?? []

  if (pending.length === 0) {
    return (
      <div className="card text-center py-16">
        <p className="text-4xl mb-3">✅</p>
        <p className="text-gray-500">No accounts pending approval.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {pending.map((user) => (
        <div key={user.id} className="card border-l-4 border-yellow-400 flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-semibold text-gray-900">{user.full_name || '—'}</p>
              <RoleBadge role={user.role} />
            </div>
            <p className="text-xs text-gray-500 mt-0.5">{user.email}</p>
            <p className="text-xs text-gray-400 mt-0.5">
              Registered {user.created_at ? format(new Date(user.created_at), 'MMM d, yyyy') : '—'}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => approveMutation.mutate(user.id)}
              disabled={approveMutation.isPending || deactivateMutation.isPending}
              className="btn-primary text-sm py-1.5 px-3"
            >
              ✅ Approve
            </button>
            <button
              onClick={() => {
                if (window.confirm(`Reject and deactivate ${user.email}?`)) {
                  deactivateMutation.mutate(user.id)
                }
              }}
              disabled={approveMutation.isPending || deactivateMutation.isPending}
              className="btn-secondary text-sm py-1.5 px-3 text-red-600 border-red-200 hover:bg-red-50"
            >
              ✗ Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── All Users table ───────────────────────────────────────────────────────────

function AllUsers() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState('all') // 'all' | 'active' | 'pending_approval' | 'deactivated'
  const [roleFilter, setRoleFilter] = useState('all')

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', 'all', filter, roleFilter],
    queryFn: () => {
      const params = {}
      if (filter !== 'all') params.account_status = filter
      if (roleFilter !== 'all') params.role = roleFilter
      return adminApi.listUsers(params).then((r) => r.data)
    },
  })

  const deactivateMutation = useMutation({
    mutationFn: (id) => adminApi.deactivateUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })

  const approveMutation = useMutation({
    mutationFn: (id) => adminApi.approveUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users'] }),
  })

  const users = data?.items ?? []

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div>
          <label className="label mb-1">Status</label>
          <select
            className="input py-1.5 text-sm"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="pending_approval">Pending approval</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </div>
        <div>
          <label className="label mb-1">Role</label>
          <select
            className="input py-1.5 text-sm"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All roles</option>
            <option value="admin">Admin</option>
            <option value="organiser">Organiser</option>
            <option value="client">Client</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <LoadingSpinner message="Loading users…" />
      ) : users.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-gray-400">No users match the selected filters.</p>
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">User</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Role</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Registered</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{user.full_name || '—'}</p>
                    <p className="text-xs text-gray-400">{user.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <RoleBadge role={user.role} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={user.account_status} />
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">
                    {user.created_at ? format(new Date(user.created_at), 'MMM d, yyyy') : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {user.account_status === 'pending_approval' && (
                        <button
                          onClick={() => approveMutation.mutate(user.id)}
                          disabled={approveMutation.isPending}
                          className="text-xs text-green-700 hover:text-green-900 font-medium"
                        >
                          Approve
                        </button>
                      )}
                      {user.account_status !== 'deactivated' && (
                        <button
                          onClick={() => {
                            if (window.confirm(`Deactivate ${user.email}? They will no longer be able to log in.`)) {
                              deactivateMutation.mutate(user.id)
                            }
                          }}
                          disabled={deactivateMutation.isPending}
                          className="text-xs text-red-600 hover:text-red-800 font-medium"
                        >
                          Deactivate
                        </button>
                      )}
                      {user.account_status === 'deactivated' && (
                        <button
                          onClick={() => approveMutation.mutate(user.id)}
                          disabled={approveMutation.isPending}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Re-activate
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 text-xs text-gray-400">
            {data?.total ?? users.length} user{(data?.total ?? users.length) !== 1 ? 's' : ''} total
          </div>
        </div>
      )}
    </div>
  )
}

// ── Create User form ──────────────────────────────────────────────────────────

function CreateUser() {
  const qc = useQueryClient()
  const [success, setSuccess] = useState(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { full_name: '', email: '', password: '', phone: '', role: 'organiser' },
  })

  const createMutation = useMutation({
    mutationFn: (data) => adminApi.createUser(data),
    onSuccess: (res) => {
      setSuccess(`Account created for ${res.data.email}.`)
      reset()
      qc.invalidateQueries({ queryKey: ['admin-users'] })
      setTimeout(() => setSuccess(null), 5000)
    },
  })

  async function onSubmit(values) {
    setSuccess(null)
    await createMutation.mutateAsync(values)
  }

  return (
    <div className="max-w-lg">
      <div className="card space-y-5">
        <div>
          <h2 className="font-semibold text-gray-900">Create a new user account</h2>
          <p className="text-sm text-gray-500 mt-1">
            Accounts created here are immediately active — no approval required.
          </p>
        </div>

        {success && (
          <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800">
            {success}
          </div>
        )}

        {createMutation.isError && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {createMutation.error?.response?.data?.detail ?? 'Failed to create user.'}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Full Name *</label>
              <input
                className="input"
                placeholder="Moshe Goldberg"
                {...register('full_name', { required: 'Full name is required' })}
              />
              {errors.full_name && <p className="text-red-500 text-xs mt-1">{errors.full_name.message}</p>}
            </div>
            <div>
              <label className="label">Phone</label>
              <input
                className="input"
                type="tel"
                placeholder="+1 718 555 0100"
                {...register('phone')}
              />
            </div>
          </div>

          <div>
            <label className="label">Email *</label>
            <input
              className="input"
              type="email"
              placeholder="user@example.com"
              {...register('email', { required: 'Email is required' })}
            />
            {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="label">Password *</label>
            <input
              className="input"
              type="password"
              placeholder="Min. 8 characters"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 8, message: 'Password must be at least 8 characters' },
              })}
            />
            {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
          </div>

          <div>
            <label className="label">Role *</label>
            <select className="input" {...register('role', { required: true })}>
              <option value="organiser">Organiser</option>
              <option value="admin">Admin</option>
              <option value="client">Client</option>
            </select>
            <p className="text-xs text-gray-400 mt-1">
              Organiser — manages weddings. Admin — full platform access. Client — read-only portal.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || createMutation.isPending}
              className="btn-primary w-full"
            >
              {isSubmitting || createMutation.isPending ? 'Creating…' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Stat card ─────────────────────────────────────────────────────────────────

function StatCard({ label, value, icon, color = 'blue' }) {
  const colors = {
    blue:   'bg-blue-50 text-blue-700',
    green:  'bg-green-50 text-green-700',
    yellow: 'bg-yellow-50 text-yellow-700',
    red:    'bg-red-50 text-red-700',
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

// ── Root component ────────────────────────────────────────────────────────────

const TABS = [
  { id: 'pending',    label: '⏳ Pending Approvals' },
  { id: 'all',        label: '👥 All Users' },
  { id: 'create',     label: '➕ Create User' },
]

export default function Admin() {
  const [tab, setTab] = useState('pending')

  const { data: allData } = useQuery({
    queryKey: ['admin-users', 'stats'],
    queryFn: () => adminApi.listUsers({}).then((r) => r.data),
  })

  const users = allData?.items ?? []
  const pendingCount  = users.filter((u) => u.account_status === 'pending_approval').length
  const activeCount   = users.filter((u) => u.account_status === 'active').length
  const deactivatedCount = users.filter((u) => u.account_status === 'deactivated').length

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
        <p className="text-gray-500 text-sm mt-1">User management and platform administration</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Users"    value={users.length}    icon="👥"  color="blue" />
        <StatCard label="Active"         value={activeCount}     icon="✅"  color="green" />
        <StatCard label="Pending"        value={pendingCount}    icon="⏳"  color="yellow" />
        <StatCard label="Deactivated"    value={deactivatedCount} icon="🚫" color="red" />
      </div>

      {/* Tabs */}
      <div>
        <div className="flex border-b border-gray-200 mb-6 gap-1">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg transition-colors relative ${
                tab === id
                  ? 'text-primary-700 bg-white border border-b-white border-gray-200 -mb-px'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {label}
              {id === 'pending' && pendingCount > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center w-5 h-5 text-xs rounded-full bg-yellow-100 text-yellow-800">
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'pending' && <PendingApprovals />}
        {tab === 'all'     && <AllUsers />}
        {tab === 'create'  && <CreateUser />}
      </div>
    </div>
  )
}
