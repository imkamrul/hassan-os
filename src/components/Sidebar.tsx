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
  X,
  Building2,
  LogOut,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'

interface SidebarProps {
  open: boolean
  onClose: () => void
}

const navigation = [
  { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { name: 'Leads', to: '/leads', icon: UserPlus },
  { name: 'Customers', to: '/customers', icon: Users },
  { name: 'Projects', to: '/projects', icon: FolderKanban },
  { name: 'Contractors', to: '/contractors', icon: HardHat },
  { name: 'Follow-ups', to: '/follow-ups', icon: CalendarClock },
  { name: 'Quotations', to: '/quotations', icon: FileText },
  { name: 'Payments', to: '/payments', icon: CreditCard },
  { name: 'Reports', to: '/reports', icon: BarChart3 },
  { name: 'Settings', to: '/settings', icon: Settings },
]

export function Sidebar({ open, onClose }: SidebarProps) {
  const { user, signOut } = useAuth()
  return (
    <aside
      className={`
        fixed inset-y-0 left-0 z-40 w-64 bg-primary-950 text-white
        transform transition-transform duration-200 ease-in-out
        lg:translate-x-0
        ${open ? 'translate-x-0' : '-translate-x-full'}
      `}
    >
      {/* Logo / Brand */}
      <div className="flex items-center justify-between h-16 px-5 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <Building2 className="h-7 w-7 text-primary-300" />
          <div>
            <h1 className="text-base font-bold leading-tight tracking-wide">Hassan CRM</h1>
            <p className="text-[10px] text-primary-300 uppercase tracking-widest">Construction & Design</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden p-1 rounded-md hover:bg-white/10 transition-colors"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="mt-4 px-3 space-y-1">
        {navigation.map((item) => (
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

      {/* Footer */}
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-8 w-8 rounded-full bg-primary-700 flex items-center justify-center text-sm font-semibold shrink-0">
            {user?.email ? user.email.charAt(0).toUpperCase() : 'H'}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{user?.email ?? 'Hassan'}</p>
            <p className="text-xs text-primary-300 truncate">Owner / Admin</p>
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
