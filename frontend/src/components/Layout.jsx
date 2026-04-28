import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import clsx from 'clsx'

const organiserNav = [
  { to: '/dashboard',      label: 'Dashboard',      icon: '🏠' },
  { to: '/clients',        label: 'Clients',        icon: '👰' },
  { to: '/events',         label: 'Events',         icon: '📅' },
  { to: '/vendors',        label: 'Vendors',        icon: '🏢' },
  { to: '/vendors/import', label: 'Import Vendors', icon: '📥' },
  { to: '/review-queue',   label: 'Review Queue',   icon: '🔍' },
]

const adminNav = [
  { to: '/admin',          label: 'Admin Panel',    icon: '⚙️' },
  { to: '/vendors',        label: 'Vendors',        icon: '🏢' },
  { to: '/vendors/import', label: 'Import Vendors', icon: '📥' },
  { to: '/review-queue',   label: 'Review Queue',   icon: '🔍' },
]

const clientNav = [
  { to: '/client-portal',  label: 'My Portal',      icon: '🏠' },
]

export default function Layout() {
  const { user, logout, isAdmin, isClient } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  const navItems = isAdmin ? adminNav : isClient ? clientNav : organiserNav

  const roleLabel = isAdmin ? 'Admin' : isClient ? 'Client' : 'Organiser'

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-primary-900 text-white flex flex-col flex-shrink-0">
        <div className="p-6 border-b border-primary-800">
          <h1 className="text-xl font-bold text-gold-400">✡ Jewish Wedding</h1>
          <p className="text-xs text-primary-300 mt-1">Vendor Platform</p>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1">
          {navItems.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary-700 text-white'
                    : 'text-primary-200 hover:bg-primary-800 hover:text-white'
                )
              }
            >
              <span>{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-primary-800">
          <p className="text-xs text-primary-400 mb-0.5">{roleLabel}</p>
          <p className="text-xs text-primary-300 mb-2 truncate">{user?.email}</p>
          <button
            onClick={handleLogout}
            className="w-full text-left text-sm text-primary-300 hover:text-white transition-colors"
          >
            Sign out →
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto p-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
