import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/** Map role string → post-login destination. */
const ROLE_HOME = {
  admin:     '/admin',
  organiser: '/dashboard',
  client:    '/client-portal',
}

export default function Login() {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [form, setForm] = useState({ email: '', password: '', full_name: '' })
  const [error, setError] = useState('')
  const [registered, setRegistered] = useState(false) // pending-approval message
  const [loading, setLoading] = useState(false)
  const { login, register } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'login') {
        const data = await login(form.email, form.password)
        // Decode role from the fresh token to pick the right redirect
        const payload = JSON.parse(atob(data.access_token.split('.')[1]))
        const role = payload.role ?? 'organiser'
        navigate(ROLE_HOME[role] ?? '/dashboard')
      } else {
        // Register creates the account in pending_approval state — do NOT auto-login
        await register(form)
        setRegistered(true)
        setForm({ email: '', password: '', full_name: '' })
      }
    } catch (err) {
      const status = err.response?.status
      const detail = err.response?.data?.detail ?? ''

      if (status === 403) {
        if (detail.toLowerCase().includes('pending')) {
          setError('Your account is awaiting admin approval. Please check back later.')
        } else if (detail.toLowerCase().includes('deactivat')) {
          setError('Your account has been deactivated. Please contact your administrator.')
        } else {
          setError(detail || 'Access denied.')
        }
      } else {
        setError(detail || 'Something went wrong. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-900 to-primary-700">
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-4xl mb-3">✡</div>
          <h1 className="text-2xl font-bold text-gray-900">Jewish Wedding Planner</h1>
          <p className="text-gray-500 text-sm mt-1">Vendor Platform — NY/NJ</p>
        </div>

        {/* Pending-approval confirmation banner */}
        {registered && (
          <div className="mb-6 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
            <p className="font-semibold mb-1">Account created — pending approval</p>
            <p>An administrator will review your request shortly. You will be able to log in once approved.</p>
            <button
              className="mt-2 text-amber-700 underline text-xs"
              onClick={() => { setRegistered(false); setMode('login') }}
            >
              Back to sign in
            </button>
          </div>
        )}

        {!registered && (
          <>
            <div className="flex rounded-lg border border-gray-200 mb-6 overflow-hidden">
              {['login', 'register'].map((m) => (
                <button
                  key={m}
                  onClick={() => { setMode(m); setError('') }}
                  className={`flex-1 py-2 text-sm font-medium transition-colors ${
                    mode === m ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {m === 'login' ? 'Sign In' : 'Register'}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="label">Full Name</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="Your name"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    required
                  />
                </div>
              )}
              <div>
                <label className="label">Email</label>
                <input
                  className="input"
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="label">Password</label>
                <input
                  className="input"
                  type="password"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                />
              </div>

              {mode === 'register' && (
                <p className="text-xs text-gray-500">
                  New organiser accounts require admin approval before you can sign in.
                </p>
              )}

              {error && <p className="text-red-600 text-sm">{error}</p>}

              <button type="submit" disabled={loading} className="btn-primary w-full mt-2">
                {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Request Access'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
