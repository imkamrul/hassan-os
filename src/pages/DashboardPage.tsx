import {
  UserPlus,
  Users,
  FolderKanban,
  CalendarClock,
  TrendingUp,
  IndianRupee,
  FileText,
  ArrowUpRight,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'

const stats = [
  { name: 'Total Leads', value: '—', icon: UserPlus, to: '/leads', color: 'bg-blue-50 text-blue-600' },
  { name: 'Active Customers', value: '—', icon: Users, to: '/customers', color: 'bg-emerald-50 text-emerald-600' },
  { name: 'Running Projects', value: '—', icon: FolderKanban, to: '/projects', color: 'bg-violet-50 text-violet-600' },
  { name: 'Pending Follow-ups', value: '—', icon: CalendarClock, to: '/follow-ups', color: 'bg-amber-50 text-amber-600' },
]

const quickActions = [
  { name: 'New Lead', icon: UserPlus, to: '/leads', color: 'text-blue-600' },
  { name: 'New Quotation', icon: FileText, to: '/quotations', color: 'text-violet-600' },
  { name: 'Record Payment', icon: IndianRupee, to: '/payments', color: 'text-emerald-600' },
  { name: 'View Reports', icon: TrendingUp, to: '/reports', color: 'text-amber-600' },
]

export function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Welcome back, Hassan. Here's your business overview."
      />

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <Link
            key={stat.name}
            to={stat.to}
            className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow group"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${stat.color}`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <ArrowUpRight className="h-4 w-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
            </div>
            <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
            <p className="text-sm text-gray-500 mt-0.5">{stat.name}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick Actions */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-3">
            {quickActions.map((action) => (
              <Link
                key={action.name}
                to={action.to}
                className="flex flex-col items-center gap-2 p-4 rounded-lg border border-gray-100 hover:border-primary-200 hover:bg-primary-50/50 transition-colors"
              >
                <action.icon className={`h-6 w-6 ${action.color}`} />
                <span className="text-xs font-medium text-gray-700">{action.name}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Recent Activity placeholder */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Recent Activity</h2>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
              <TrendingUp className="h-6 w-6 text-gray-400" />
            </div>
            <p className="text-sm text-gray-500">
              Activity will appear here once you start adding leads, customers, and projects.
            </p>
          </div>
        </div>
      </div>

      {/* Revenue & Follow-ups row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {/* Revenue overview */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Revenue Overview</h2>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
              <IndianRupee className="h-6 w-6 text-gray-400" />
            </div>
            <p className="text-sm text-gray-500">
              Revenue charts will appear here once payment data is available.
            </p>
          </div>
        </div>

        {/* Upcoming follow-ups */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Upcoming Follow-ups</h2>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
              <CalendarClock className="h-6 w-6 text-gray-400" />
            </div>
            <p className="text-sm text-gray-500">
              Scheduled follow-ups will appear here. Stay on top of every client interaction.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
