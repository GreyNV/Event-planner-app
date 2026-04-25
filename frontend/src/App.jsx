import { HashRouter as BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Clients from './pages/Clients'
import ClientDetail from './pages/ClientDetail'
import Events from './pages/Events'
import EventDashboard from './pages/EventDashboard'
import Vendors from './pages/Vendors'
import VendorDetail from './pages/VendorDetail'
import OutreachCompose from './pages/OutreachCompose'
import ReviewQueue from './pages/ReviewQueue'
import ReportView from './pages/ReportView'
import VendorImport from './pages/VendorImport'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/clients" element={<Clients />} />
              <Route path="/clients/:id" element={<ClientDetail />} />
              <Route path="/events" element={<Events />} />
              <Route path="/events/:id" element={<EventDashboard />} />
              <Route path="/events/:id/outreach" element={<OutreachCompose />} />
              <Route path="/vendors" element={<Vendors />} />
              <Route path="/vendors/:id" element={<VendorDetail />} />
              <Route path="/vendors/import" element={<VendorImport />} />
              <Route path="/review-queue" element={<ReviewQueue />} />
              <Route path="/reports/:eventId" element={<ReportView />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
