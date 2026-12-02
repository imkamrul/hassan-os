import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/useAuth'
import { LoginPage } from './pages/LoginPage'
import { AppLayout } from './components/AppLayout'
import { isSupabaseConfigured } from './lib/supabase'
import type { CompanyRole } from './types/profile'
import { Clock, ShieldAlert, LogOut, Ban } from 'lucide-react'

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const LeadsPage = lazy(() => import('./pages/LeadsPage').then((m) => ({ default: m.LeadsPage })))
const CustomersPage = lazy(() => import('./pages/CustomersPage').then((m) => ({ default: m.CustomersPage })))
const FollowUpsPage = lazy(() => import('./pages/FollowUpsPage').then((m) => ({ default: m.FollowUpsPage })))
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })))
const ContractorsPage = lazy(() => import('./pages/ContractorsPage').then((m) => ({ default: m.ContractorsPage })))
const QuotationsPage = lazy(() => import('./pages/QuotationsPage').then((m) => ({ default: m.QuotationsPage })))
const InventoryPage = lazy(() => import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })))
const SiteReportsPage = lazy(() => import('./pages/SiteReportsPage').then((m) => ({ default: m.SiteReportsPage })))
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })))
const DocumentsPage = lazy(() => import('./pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage })))
const TeamWorkforcePage = lazy(() => import('./pages/TeamWorkforcePage').then((m) => ({ default: m.TeamWorkforcePage })))
const MarketingPage = lazy(() => import('./pages/MarketingPage').then((m) => ({ default: m.MarketingPage })))
const HassanAIPage = lazy(() => import('./pages/HassanAIPage').then((m) => ({ default: m.HassanAIPage })))
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const ClientPortalPage = lazy(() => import('./pages/ClientPortalPage').then((m) => ({ default: m.ClientPortalPage })))
const PublicMarketplacePage = lazy(() => import('./pages/PublicMarketplacePage').then((m) => ({ default: m.PublicMarketplacePage })))
const ClientPortalEntryPage = lazy(() => import('./pages/ClientPortalEntryPage').then((m) => ({ default: m.ClientPortalEntryPage })))
const PropertiesAdminPage = lazy(() => import('./pages/PropertiesAdminPage').then((m) => ({ default: m.PropertiesAdminPage })))
const PartnerApplyPage = lazy(() => import('./pages/PartnerApplyPage').then((m) => ({ default: m.PartnerApplyPage })))
const PartnerDashboardPage = lazy(() => import('./pages/PartnerDashboardPage').then((m) => ({ default: m.PartnerDashboardPage })))
const CeoPartnersAdminPage = lazy(() => import('./pages/CeoPartnersAdminPage').then((m) => ({ default: m.CeoPartnersAdminPage })))

const INTERNAL_STAFF_ROLES: CompanyRole[] = [
  'super_admin',
  'operations_manager',
  'project_manager',
  'civil_engineer',
  'site_supervisor',
  'accountant',
  'sales_executive',
  'procurement_manager',
  'employee',
]

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-950" />
    </div>
  )
}

function AccountStatusGateScreen({
  variant,
}: {
  variant: 'pending' | 'suspended' | 'deactivated' | 'external' | 'missing'
}) {
  const { user, profile, signOut } = useAuth()

  const config = {
    pending: {
      icon: Clock,
      iconBg: 'bg-amber-100 text-amber-700',
      boxClass: 'bg-amber-50 border-amber-200 text-amber-900',
      title: 'Approval Pending',
      message:
        'Your account request is currently awaiting authorization by the Super Admin (Er. Kamrul Hassan). Once approved, you will be able to access your assigned site operations and company records.',
    },
    suspended: {
      icon: Ban,
      iconBg: 'bg-red-100 text-red-700',
      boxClass: 'bg-red-50 border-red-200 text-red-900',
      title: 'Account Suspended',
      message:
        'Your Hassan OS access has been temporarily suspended by the Super Admin. Please contact Er. Kamrul Hassan for assistance.',
    },
    deactivated: {
      icon: Ban,
      iconBg: 'bg-gray-200 text-gray-700',
      boxClass: 'bg-gray-50 border-gray-200 text-gray-800',
      title: 'Account Deactivated',
      message:
        'This account is deactivated and can no longer access Hassan Construction internal workspaces.',
    },
    external: {
      icon: ShieldAlert,
      iconBg: 'bg-blue-100 text-blue-700',
      boxClass: 'bg-blue-50 border-blue-200 text-blue-900',
      title: 'Portal Access Not Yet Enabled',
      message:
        'External Contractor and Client Portal views are scheduled for a later phase and cannot access internal staff operations.',
    },
    missing: {
      icon: ShieldAlert,
      iconBg: 'bg-amber-100 text-amber-700',
      boxClass: 'bg-amber-50 border-amber-200 text-amber-900',
      title: 'Profile Verification Required',
      message:
        'Your staff profile could not be verified. Please sign out and contact the Super Admin if this issue persists.',
    },
  }[variant]

  const IconComp = config.icon

  return (
    <div className="min-h-screen bg-surface flex flex-col justify-center items-center px-4">
      <div className="max-w-md w-full bg-white p-8 border border-gray-200 rounded-2xl shadow-sm text-center space-y-4">
        <div className={`mx-auto h-14 w-14 rounded-2xl flex items-center justify-center ${config.iconBg}`}>
          <IconComp className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-gray-900">{config.title}</h2>
        <p className="text-sm text-gray-600">
          Account:{' '}
          <span className="font-semibold">{profile?.full_name || user?.email || 'User'}</span>
        </p>
        <div className={`p-3 border rounded-lg text-xs text-left ${config.boxClass}`}>
          {config.message}
        </div>
        <button
          onClick={() => signOut()}
          className="w-full py-2 px-4 bg-primary-950 text-white rounded-lg text-xs font-semibold hover:bg-primary-900 inline-flex items-center justify-center gap-2"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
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
  const { role, isSuperAdmin } = useAuth()

  if (!isSupabaseConfigured) return <>{children}</>
  if (isSuperAdmin) return <>{children}</>
  if (!role || !allowedRoles.includes(role)) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-gray-200 space-y-3">
        <ShieldAlert className="h-10 w-10 text-amber-500 mx-auto" />
        <h3 className="text-base font-semibold text-gray-900">Restricted Access</h3>
        <p className="text-xs text-gray-500 max-w-md mx-auto">
          Your role does not have authorization to view this section. If you need access, contact the Super Admin.
        </p>
      </div>
    )
  }

  return <>{children}</>
}

function ProtectedRoutes() {
  const {
    user,
    profile,
    role,
    isPendingApproval,
    isSuspended,
    isDeactivated,
    isActiveStaff,
    loading,
  } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-950"></div>
      </div>
    )
  }

  if (isSupabaseConfigured) {
    if (!user) return <Navigate to="/login" replace />
    if (!profile) return <AccountStatusGateScreen variant="missing" />
    if (isPendingApproval) return <AccountStatusGateScreen variant="pending" />
    if (isSuspended) return <AccountStatusGateScreen variant="suspended" />
    if (isDeactivated) return <AccountStatusGateScreen variant="deactivated" />
    if (role === 'client' && profile.status === 'active') {
      return <ClientPortalPage />
    }
    if (!isActiveStaff) return <AccountStatusGateScreen variant="external" />
  }

  return <AppLayout />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<PublicMarketplacePage />} />
            <Route path="/client-portal" element={<ClientPortalEntryPage />} />
            <Route path="/partner/apply" element={<PartnerApplyPage />} />
            <Route path="/partner/dashboard" element={<PartnerDashboardPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoutes />}>
              <Route
                path="dashboard"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <DashboardPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="ceo-dashboard"
                element={
                  <RoleProtectedRoute allowedRoles={['super_admin', 'operations_manager']}>
                    <DashboardPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="ceo-partners"
                element={
                  <RoleProtectedRoute allowedRoles={['super_admin', 'operations_manager']}>
                    <CeoPartnersAdminPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="staff-workspace"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <DashboardPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="properties"
                element={
                  <RoleProtectedRoute
                    allowedRoles={['super_admin', 'operations_manager', 'project_manager', 'sales_executive']}
                  >
                    <PropertiesAdminPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="leads"
                element={
                  <RoleProtectedRoute
                    allowedRoles={['super_admin', 'operations_manager', 'project_manager', 'sales_executive']}
                  >
                    <LeadsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="customers"
                element={
                  <RoleProtectedRoute
                    allowedRoles={['super_admin', 'operations_manager', 'project_manager', 'accountant', 'sales_executive']}
                  >
                    <CustomersPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="projects"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <ProjectsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="contractors"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <ContractorsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="follow-ups"
                element={
                  <RoleProtectedRoute
                    allowedRoles={['super_admin', 'operations_manager', 'project_manager', 'sales_executive']}
                  >
                    <FollowUpsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="quotations"
                element={
                  <RoleProtectedRoute
                    allowedRoles={['super_admin', 'operations_manager', 'project_manager', 'civil_engineer', 'accountant']}
                  >
                    <QuotationsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="inventory"
                element={
                  <RoleProtectedRoute
                    allowedRoles={[
                      'super_admin',
                      'operations_manager',
                      'project_manager',
                      'procurement_manager',
                      'civil_engineer',
                      'site_supervisor',
                      'accountant',
                    ]}
                  >
                    <InventoryPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="site-reports"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <SiteReportsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="payments"
                element={
                  <RoleProtectedRoute
                    allowedRoles={['super_admin', 'operations_manager', 'project_manager', 'accountant']}
                  >
                    <PaymentsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="documents"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <DocumentsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="team"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <TeamWorkforcePage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="marketing"
                element={
                  <RoleProtectedRoute
                    allowedRoles={['super_admin', 'operations_manager', 'project_manager', 'sales_executive', 'accountant']}
                  >
                    <MarketingPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="ai-assistant"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <HassanAIPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <RoleProtectedRoute
                    allowedRoles={['super_admin', 'operations_manager', 'project_manager', 'accountant']}
                  >
                    <ReportsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route
                path="settings"
                element={
                  <RoleProtectedRoute allowedRoles={INTERNAL_STAFF_ROLES}>
                    <SettingsPage />
                  </RoleProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  )
}
