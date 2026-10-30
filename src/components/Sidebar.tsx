import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  UserPlus,
  Users,
  CalendarClock,
  FolderKanban,
  HardHat,
  FileText,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  X,
  Building2,
  Shield,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { ROLE_LABELS, type CompanyRole } from '../types/profile'

interface NavItem {
  name: string
  to: string
  icon: typeof LayoutDashboard
  // Roles allowed to see this navigation link (if undefined, all active staff can see)
  allowedRoles?: CompanyRole[]
}

const allNavigation: NavItem[] = [
  { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { name: 'Leads', to: '/leads', icon: UserPlus, allowedRoles: ['master_admin', 'manager', 'sales_office'] },
  { name: 'Customers', to: '/customers', icon: Users, allowedRoles: ['master_admin', 'manager', 'accountant', 'sales_office'] },
  { name: 'Projects', to: '/projects', icon: FolderKanban },
  { name: 'Contractors', to: '/contractors', icon: HardHat },
  { name: 'Follow-ups', to: '/follow-ups', icon: CalendarClock, allowedRoles: ['master_admin', 'manager', 'sales_office'] },
  { name: 'Quotations', to: '/quotations', icon: FileText, allowedRoles: ['master_admin', 'manager', 'accountant'] },
  { name: 'Payments', to: '/payments', icon: CreditCard, allowedRoles: ['master_admin', 'accountant'] },
  { name: 'Reports', to: '/reports', icon: BarChart3, allowedRoles: ['master_admin', 'manager', 'accountant'] },
  { name: 'Settings', to: '/settings', icon: Settings },
]

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { user, profile, role, isMasterAdmin, signOut } = useAuth()

  // Filter navigation links based on user's active company role
  const visibleNavigation = allNavigation.filter((item) => {
    if (isMasterAdmin) return true
    if (!item.allowedRoles) return true
    if (!role) return false
    return item.allowedRoles.includes(role)
  })

  const roleDisplay = role ? ROLE_LABELS[role] : isMasterAdmin ? 'Master Admin' : 'Staff Member'
  const displayName = profile?.full_name || (user?.email ? user.email.split('@')[0] : 'Staff')

  return (
    <aside
      className={`
        fixed inset-y-0 left-0 z-40 w-64 bg-primary-950 text-white
        transform transition-transform duration-200 ease-in-out
        lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}
      `}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between h-16 px-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-white/10 rounded-lg">
            <Building2 className="h-5 w-5 text-primary-300" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight leading-tight">Hassan CRM</h1>
            <p className="text-[10px] text-primary-300 font-medium tracking-wider uppercase">
              Hassan Construction
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-lg text-primary-300 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="mt-4 px-3 space-y-1">
        {visibleNavigation.map((item) => (
          <NavLink
            key={item.name}
            to={item.to}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-white/15 text-white'
                  : 'text-primary-200 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <item.icon className="h-5 w-5 shrink-0" />
            {item.name}
          </NavLink>
        ))}
      </nav>

      {/* Footer / User Profile Card */}
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-full bg-primary-800 border border-primary-700 flex items-center justify-center text-sm font-semibold shrink-0">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate text-white">{displayName}</p>
            <p className="text-xs text-primary-300 truncate flex items-center gap-1">
              {isMasterAdmin && <Shield className="h-3 w-3 text-amber-400 shrink-0" />}
              {roleDisplay}
            </p>
          </div>
        </div>
        {user && (
          <button
            onClick={() => signOut()}
            title="Sign out"
            className="p-1.5 rounded-lg text-primary-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        )}
      </div>
    </aside>
  )
}
