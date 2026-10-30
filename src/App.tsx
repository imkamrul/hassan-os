import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/useAuth'
import { LoginPage } from './pages/LoginPage'
import { AppLayout } from './components/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { LeadsPage } from './pages/LeadsPage'
import { CustomersPage } from './pages/CustomersPage'
import { FollowUpsPage } from './pages/FollowUpsPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { ContractorsPage } from './pages/ContractorsPage'
import { QuotationsPage } from './pages/QuotationsPage'
import { PaymentsPage } from './pages/PaymentsPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { isSupabaseConfigured } from './lib/supabase'
import type { CompanyRole } from './types/profile'
import { Clock, ShieldAlert, LogOut } from 'lucide-react'

function PendingApprovalScreen() {
  const { user, profile, signOut } = useAuth()

  return (
    <div className="min-h-screen bg-surface flex flex-col justify-center items-center px-4">
      <div className="max-w-md w-full bg-white p-8 border border-gray-200 rounded-2xl shadow-sm text-center space-y-4">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-700">
          <Clock className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-gray-900">Approval Pending</h2>
        <p className="text-sm text-gray-600">
          Welcome to <strong>Hassan Construction CRM</strong>,{' '}
          <span className="font-semibold">{profile?.full_name || user?.email}</span>.
        </p>
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 text-left">
          Your account request is currently awaiting authorization by the Master Admin (<strong>Er. Kamrul Hassan</strong>). Once approved, you will be able to access your assigned site operations and company records.
        </div>
        <button
          onClick={() => signOut()}
          className="w-full py-2 px-4 bg-primary-950 text-white rounded-lg text-xs font-semibold hover:bg-primary-900 inline-flex items-center justify-center gap-2"
        >
          <LogOut className="h-4 w-4" />
          Sign Out & Return Later
        </button>
      </div>
    </div>
  )
}

function RoleProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode
  allowedRoles: CompanyRole[]
}) {
  const { role, isMasterAdmin } = useAuth()

  if (isMasterAdmin) return <>{children}</>
  if (!role || !allowedRoles.includes(role)) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-gray-200 space-y-3">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
        <h3 className="text-base font-semibold text-gray-900">Restricted Access</h3>
        <p className="text-xs text-gray-500 max-w-md mx-auto">
          Your role does not have authorization to view this section. If you need access, contact the Master Admin.
        </p>
      </div>
    )
  }

  return <>{children}</>
}

function ProtectedRoutes() {
  const { user, isPendingApproval, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-950"></div>
      </div>
    )
  }

  // If Supabase is configured, require authentication
  if (isSupabaseConfigured && !user) {
    return <Navigate to="/login" replace />
  }

  // If user signed up but is still awaiting Master Admin approval, show gatekeeper screen
  if (isPendingApproval) {
    return <PendingApprovalScreen />
  }

  return <AppLayout />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoutes />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route
              path="leads"
              element={
                <RoleProtectedRoute allowedRoles={['master_admin', 'manager', 'sales_office']}>
                  <LeadsPage />
                </RoleProtectedRoute>
              }
            />
            <Route
              path="customers"
              element={
                <RoleProtectedRoute allowedRoles={['master_admin', 'manager', 'accountant', 'sales_office']}>
                  <CustomersPage />
                </RoleProtectedRoute>
              }
            />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="contractors" element={<ContractorsPage />} />
            <Route
              path="follow-ups"
              element={
                <RoleProtectedRoute allowedRoles={['master_admin', 'manager', 'sales_office']}>
                  <FollowUpsPage />
                </RoleProtectedRoute>
              }
            />
            <Route
              path="quotations"
              element={
                <RoleProtectedRoute allowedRoles={['master_admin', 'manager', 'accountant']}>
                  <QuotationsPage />
                </RoleProtectedRoute>
              }
            />
            <Route
              path="payments"
              element={
                <RoleProtectedRoute allowedRoles={['master_admin', 'accountant']}>
                  <PaymentsPage />
                </RoleProtectedRoute>
              }
            />
            <Route
              path="reports"
              element={
                <RoleProtectedRoute allowedRoles={['master_admin', 'manager', 'accountant']}>
                  <ReportsPage />
                </RoleProtectedRoute>
              }
            />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
