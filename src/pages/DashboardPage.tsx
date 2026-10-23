import {
  UserPlus,
  Users,
  FolderKanban,
  CalendarClock,
  TrendingUp,
  IndianRupee,
  FileText,
  ArrowUpRight,
  Loader2,
  Phone,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useDashboardStats, useUpcomingFollowUps } from '../hooks/useLeads'
import { useCustomerCount } from '../hooks/useCustomers'
import { useProjectCount } from '../hooks/useProjects'
import { useFollowUpCounts } from '../hooks/useFollowUps'
import { isSupabaseConfigured } from '../lib/supabase'

const quickActions = [
  { name: 'New Lead', icon: UserPlus, to: '/leads', color: 'text-blue-600' },
  { name: 'New Customer', icon: Users, to: '/customers', color: 'text-emerald-600' },
  { name: 'New Project', icon: FolderKanban, to: '/projects', color: 'text-violet-600' },
  { name: 'Add Follow-up', icon: CalendarClock, to: '/follow-ups', color: 'text-amber-600' },
  { name: 'New Quotation', icon: FileText, to: '/quotations', color: 'text-gray-500' },
  { name: 'Record Payment', icon: IndianRupee, to: '/payments', color: 'text-gray-500' },
]

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

function isOverdue(d: string | null): boolean {
  if (!d) return false
  return new Date(d) < new Date(new Date().toDateString())
}

function isToday(d: string | null): boolean {
  if (!d) return false
  return new Date(d).toDateString() === new Date().toDateString()
}

export function DashboardPage() {
  const { stats, loading: statsLoading } = useDashboardStats()
  const { followUps, loading: followUpsLoading } = useUpcomingFollowUps()
  const { count: customerCount, loading: customerLoading } = useCustomerCount()
  const { counts: projectCounts, loading: projectLoading } = useProjectCount()
  const { counts: followUpCounts, loading: followUpCountsLoading } = useFollowUpCounts()

  const pendingCountDisplay = followUpCountsLoading
    ? '...'
    : isSupabaseConfigured && followUpCounts
    ? String(followUpCounts.totalPending)
    : stats && stats.pendingFollowUps !== undefined
    ? String(stats.pendingFollowUps)
    : '—'

  const statCards = [
    {
      name: 'Total Leads',
      value: statsLoading ? '...' : isSupabaseConfigured && stats ? String(stats.totalLeads) : '—',
      icon: UserPlus,
      to: '/leads',
      color: 'bg-blue-50 text-blue-600',
    },
    {
      name: 'Active Customers',
      value: customerLoading ? '...' : isSupabaseConfigured && customerCount !== null ? String(customerCount) : '—',
      icon: Users,
      to: '/customers',
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      name: 'Running Projects',
      value: projectLoading ? '...' : isSupabaseConfigured && projectCounts ? String(projectCounts.active) : '—',
      icon: FolderKanban,
      to: '/projects',
      color: 'bg-violet-50 text-violet-600',
    },
    {
      name: 'Pending Follow-ups',
      value: pendingCountDisplay,
      icon: CalendarClock,
      to: '/follow-ups',
      color: 'bg-amber-50 text-amber-600',
    },
  ]

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Welcome back, Hassan. Here's your business overview."
      />

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {statCards.map((stat) => (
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

        {/* Upcoming Follow-ups — real data */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Upcoming Follow-ups</h2>

          {followUpsLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 text-primary-600 animate-spin" />
            </div>
          )}

          {!followUpsLoading && followUps.length === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <CalendarClock className="h-6 w-6 text-gray-400" />
              </div>
              <p className="text-sm text-gray-500">
                {isSupabaseConfigured
                  ? 'No pending follow-ups. Set follow-up dates on your leads to see them here.'
                  : 'Connect Supabase to see follow-up reminders here.'}
              </p>
            </div>
          )}

          {!followUpsLoading && followUps.length > 0 && (
            <div className="space-y-2">
              {followUps.map((lead) => (
                <Link
                  key={lead.id}
                  to="/leads"
                  className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                    isOverdue(lead.follow_up_date)
                      ? 'bg-red-100' : isToday(lead.follow_up_date)
                      ? 'bg-amber-100' : 'bg-gray-100'
                  }`}>
                    {isOverdue(lead.follow_up_date) ? (
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                    ) : (
                      <Phone className="h-4 w-4 text-gray-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{lead.name}</p>
                    <p className="text-xs text-gray-500">{lead.service_required}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-xs font-medium ${
                      isOverdue(lead.follow_up_date) ? 'text-red-600' :
                      isToday(lead.follow_up_date) ? 'text-amber-600' : 'text-gray-500'
                    }`}>
                      {isToday(lead.follow_up_date) ? 'Today' : formatDate(lead.follow_up_date)}
                    </p>
                    {isOverdue(lead.follow_up_date) && (
                      <p className="text-[10px] text-red-500">Overdue</p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Revenue & Lost leads row */}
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

        {/* Lead pipeline summary */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Lead Outcomes</h2>
          {statsLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 text-primary-600 animate-spin" />
            </div>
          ) : isSupabaseConfigured && stats ? (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{stats.wonLeads}</p>
                  <p className="text-sm text-gray-500">Won</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-red-50 flex items-center justify-center">
                  <XCircle className="h-5 w-5 text-red-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{stats.lostLeads}</p>
                  <p className="text-sm text-gray-500">Lost</p>
                </div>
              </div>
              {stats.totalLeads > 0 && stats.wonLeads > 0 && (
                <p className="text-xs text-gray-400 pt-2 border-t border-gray-100">
                  Conversion rate: {Math.round((stats.wonLeads / stats.totalLeads) * 100)}%
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <TrendingUp className="h-6 w-6 text-gray-400" />
              </div>
              <p className="text-sm text-gray-500">
                Connect Supabase to see lead conversion metrics.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
