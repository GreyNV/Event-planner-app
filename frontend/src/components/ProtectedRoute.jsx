import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/** Default landing page per role. */
const ROLE_HOME = {
  admin:     '/admin',
  organiser: '/dashboard',
  client:    '/client-portal',
}

/**
 * Route guard that checks authentication and, optionally, role membership.
 *
 * Props:
 *   roles  — array of allowed role strings, e.g. ['organiser', 'admin'].
 *            When omitted, any authenticated user passes.
 *
 * Behaviour:
 *   - Not authenticated → redirect to /login
 *   - Authenticated but wrong role → redirect to user's own home page
 *   - All checks pass → render <Outlet />
 */
export default function ProtectedRoute({ roles }) {
  const { isAuthenticated, user } = useAuth()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (roles && user?.role && !roles.includes(user.role)) {
    return <Navigate to={ROLE_HOME[user.role] ?? '/login'} replace />
  }

  return <Outlet />
}
