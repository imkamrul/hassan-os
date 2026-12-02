import { useState, useMemo } from 'react'
import {
  UserPlus,
  Users,
  FolderKanban,
  CalendarClock,
  TrendingUp,
  TrendingDown,
  IndianRupee,
  FileText,
  ArrowUpRight,
  Loader2,
  Phone,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Wallet,
  RefreshCw,
  Clock,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useUpcomingFollowUps } from '../hooks/useLeads'
import { useDashboard, type DateRangePreset } from '../hooks/useDashboard'
import { useAuth } from '../context/useAuth'
import { isSupabaseConfigured } from '../lib/supabase'
import type { CompanyRole } from '../types/profile'

interface QuickAction {
  name: string
  icon: typeof UserPlus
  to: string
  color: string
  allowedRoles: CompanyRole[]
}

const ALL_QUICK_ACTIONS: QuickAction[] = [
  {
    name: 'New Lead',
    icon: UserPlus,
    to: '/leads',
    color: 'text-blue-600',
    allowedRoles: ['super_admin', 'operations_manager', 'project_manager', 'sales_executive'],
  },
  {
    name: 'Clients',
    icon: Users,
    to: '/customers',
    color: 'text-emerald-600',
    allowedRoles: ['super_admin', 'operations_manager', 'project_manager', 'accountant', 'sales_executive'],
  },
  {
    name: 'Projects',
    icon: FolderKanban,
    to: '/projects',
    color: 'text-violet-600',
    allowedRoles: [
      'super_admin',
      'operations_manager',
      'project_manager',
      'civil_engineer',
      'site_supervisor',
      'procurement_manager',
    ],
  },
  {
    name: 'Follow-ups',
    icon: CalendarClock,
    to: '/follow-ups',
    color: 'text-amber-600',
    allowedRoles: ['super_admin', 'operations_manager', 'project_manager', 'sales_executive'],
  },
  {
    name: 'Quotations',
    icon: FileText,
    to: '/quotations',
    color: 'text-indigo-600',
    allowedRoles: ['super_admin', 'operations_manager', 'project_manager', 'accountant'],
  },
  {
    name: 'Payments',
    icon: IndianRupee,
    to: '/payments',
    color: 'text-teal-600',
    allowedRoles: ['super_admin', 'operations_manager', 'accountant'],
  },
]

const DATE_PRESETS: { key: DateRangePreset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'all', label: 'All Time' },
  { key: 'custom', label: 'Custom' },
]

function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`
}

function formatCompactINR(amount: number): string {
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)}Cr`
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(0)}K`
  return `₹${Math.round(amount)}`
}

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
  const { profile, role, isSuperAdmin } = useAuth()
  const [preset, setPreset] = useState<DateRangePreset>('all')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  const { metrics, loading, error, reload } = useDashboard(preset, customStart, customEnd)
  const { followUps, loading: followUpsLoading } = useUpcomingFollowUps()

  const displayName = profile?.full_name || 'Team'

  const visibleQuickActions = useMemo(() => {
    return ALL_QUICK_ACTIONS.filter((a) => {
      if (isSuperAdmin || !isSupabaseConfigured) return true
      if (!role) return false
      return a.allowedRoles.includes(role)
    })
  }, [role, isSuperAdmin])

  const maxChartValue = useMemo(() => {
    const series = metrics?.monthly_cashflow || []
    let maxVal = 0
    for (const pt of series) {
      if (pt.revenue > maxVal) maxVal = pt.revenue
      if (pt.expenses > maxVal) maxVal = pt.expenses
    }
    return maxVal > 0 ? maxVal : 1
  }, [metrics?.monthly_cashflow])

  const showFinancials = Boolean(metrics?.can_view_financials)

  return (
    <>
      <PageHeader
        title="Master Dashboard"
        description={`Welcome back, ${displayName}. Live Hassan Construction operations & financial overview.`}
      >
        <button
          onClick={reload}
          disabled={loading}
          className="px-3 py-2 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </PageHeader>

      {/* Date Range Filters */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-gray-200">
        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_PRESETS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setPreset(item.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                preset === item.key
                  ? 'bg-primary-950 text-white'
                  : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs"
              aria-label="Start date"
            />
            <span className="text-gray-400">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs"
              aria-label="End date"
            />
          </div>
        )}
      </div>

      {error && (
        <div className="mb-6 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Financial KPI Strip (Role-Gated) */}
      {showFinancials && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <Link
            to="/payments"
            className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Revenue Collected</span>
              <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {loading ? '...' : formatINR(metrics?.revenue_total ?? 0)}
            </p>
            <p className="text-xs text-emerald-700 mt-1">Client payments & milestones</p>
          </Link>

          <Link
            to="/payments"
            className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Site Expenses</span>
              <div className="h-9 w-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <TrendingDown className="h-4 w-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {loading ? '...' : formatINR(metrics?.expenses_total ?? 0)}
            </p>
            <p className="text-xs text-gray-500 mt-1">Materials, labor & site vouchers</p>
          </Link>

          <Link
            to="/reports"
            className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Net Cashflow / Profit</span>
              <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <IndianRupee className="h-4 w-4" />
              </div>
            </div>
            <p
              className={`text-2xl font-bold ${
                (metrics?.net_profit ?? 0) >= 0 ? 'text-gray-900' : 'text-red-600'
              }`}
            >
              {loading ? '...' : formatINR(metrics?.net_profit ?? 0)}
            </p>
            <p className="text-xs text-gray-500 mt-1">Revenue minus site expenses</p>
          </Link>

          <Link
            to="/reports"
            className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Receivables</span>
              <div className="h-9 w-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {loading ? '...' : formatINR(metrics?.receivables_total ?? 0)}
            </p>
            <p className="text-xs text-gray-500 mt-1">Contract value pending collection</p>
          </Link>
        </div>
      )}

      {/* Operations KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <Link
          to="/leads"
          className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="h-10 w-10 rounded-lg flex items-center justify-center bg-blue-50 text-blue-600">
              <UserPlus className="h-5 w-5" />
            </div>
            <ArrowUpRight className="h-4 w-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {loading ? '...' : isSupabaseConfigured && metrics ? metrics.total_leads : '—'}
          </p>
          <p className="text-sm text-gray-500 mt-0.5">
            Total Leads {metrics && metrics.new_enquiries > 0 ? `(${metrics.new_enquiries} new)` : ''}
          </p>
        </Link>

        <Link
          to="/customers"
          className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="h-10 w-10 rounded-lg flex items-center justify-center bg-emerald-50 text-emerald-600">
              <Users className="h-5 w-5" />
            </div>
            <ArrowUpRight className="h-4 w-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {loading ? '...' : isSupabaseConfigured && metrics ? metrics.active_customers : '—'}
          </p>
          <p className="text-sm text-gray-500 mt-0.5">Customers Added</p>
        </Link>

        <Link
          to="/projects"
          className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="h-10 w-10 rounded-lg flex items-center justify-center bg-violet-50 text-violet-600">
              <FolderKanban className="h-5 w-5" />
            </div>
            {metrics && metrics.delayed_projects > 0 ? (
              <span className="text-[11px] font-semibold bg-red-50 text-red-700 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                <Clock className="h-3 w-3" /> {metrics.delayed_projects} Delayed
              </span>
            ) : (
              <ArrowUpRight className="h-4 w-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
            )}
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {loading ? '...' : isSupabaseConfigured && metrics ? metrics.active_projects : '—'}
          </p>
          <p className="text-sm text-gray-500 mt-0.5">Active Projects</p>
        </Link>

        <Link
          to="/follow-ups"
          className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md transition-shadow group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="h-10 w-10 rounded-lg flex items-center justify-center bg-amber-50 text-amber-600">
              <CalendarClock className="h-5 w-5" />
            </div>
            {metrics && metrics.overdue_follow_ups > 0 ? (
              <span className="text-[11px] font-semibold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full">
                {metrics.overdue_follow_ups} Overdue
              </span>
            ) : (
              <ArrowUpRight className="h-4 w-4 text-gray-300 group-hover:text-gray-500 transition-colors" />
            )}
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {loading ? '...' : isSupabaseConfigured && metrics ? metrics.pending_follow_ups : '—'}
          </p>
          <p className="text-sm text-gray-500 mt-0.5">Pending Follow-ups</p>
        </Link>
      </div>

      {/* Quick Actions & Upcoming Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-3">
            {visibleQuickActions.map((action) => (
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
                  <div
                    className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                      isOverdue(lead.follow_up_date)
                        ? 'bg-red-100'
                        : isToday(lead.follow_up_date)
                        ? 'bg-amber-100'
                        : 'bg-gray-100'
                    }`}
                  >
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
                    <p
                      className={`text-xs font-medium ${
                        isOverdue(lead.follow_up_date)
                          ? 'text-red-600'
                          : isToday(lead.follow_up_date)
                          ? 'text-amber-600'
                          : 'text-gray-500'
                      }`}
                    >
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

      {/* Revenue Chart & Lead Conversion Outcomes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        {showFinancials ? (
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900">Revenue vs. Site Expenses</h2>
                <p className="text-xs text-gray-500">6-month live cashflow trend</p>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Revenue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" /> Expenses
                </span>
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-14">
                <Loader2 className="h-5 w-5 text-primary-600 animate-spin" />
              </div>
            ) : !metrics?.monthly_cashflow || metrics.monthly_cashflow.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <IndianRupee className="h-8 w-8 text-gray-300 mb-2" />
                <p className="text-sm text-gray-500">No cashflow entries recorded in this period.</p>
              </div>
            ) : (
              <div className="pt-2">
                <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-44 border-b border-gray-200 pb-2 px-1">
                  {metrics.monthly_cashflow.map((pt) => {
                    const revHeight = Math.round((pt.revenue / maxChartValue) * 100)
                    const expHeight = Math.round((pt.expenses / maxChartValue) * 100)
                    return (
                      <div key={pt.month_key} className="flex flex-col items-center h-full justify-end gap-1 group">
                        <div className="w-full flex items-end justify-center gap-1 h-36">
                          <div
                            className="w-3 sm:w-4 bg-emerald-500 rounded-t transition-all"
                            style={{ height: `${pt.revenue > 0 ? Math.max(6, revHeight) : 2}%` }}
                            title={`${pt.label} Revenue: ${formatINR(pt.revenue)}`}
                          />
                          <div
                            className="w-3 sm:w-4 bg-rose-400 rounded-t transition-all"
                            style={{ height: `${pt.expenses > 0 ? Math.max(6, expHeight) : 2}%` }}
                            title={`${pt.label} Expenses: ${formatINR(pt.expenses)}`}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-gray-500">{pt.label}</span>
                        <span className="text-[9px] text-gray-400 hidden sm:block">
                          {pt.revenue > 0 ? formatCompactINR(pt.revenue) : '₹0'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Project Completion Summary</h2>
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-violet-50 flex items-center justify-center">
                  <FolderKanban className="h-5 w-5 text-violet-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{metrics?.active_projects ?? 0}</p>
                  <p className="text-sm text-gray-500">Ongoing Assigned Projects</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{metrics?.completed_projects ?? 0}</p>
                  <p className="text-sm text-gray-500">Completed Projects</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Lead Conversion Summary */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-base font-semibold text-gray-900 mb-4">Lead Conversion Funnel</h2>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-5 w-5 text-primary-600 animate-spin" />
            </div>
          ) : isSupabaseConfigured && metrics ? (
            <div className="space-y-4 py-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">{metrics.won_leads}</p>
                    <p className="text-sm text-gray-500">Won & Converted</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary-950">{metrics.conversion_rate}%</p>
                  <p className="text-xs text-gray-500">Conversion Rate</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-red-50 flex items-center justify-center">
                  <XCircle className="h-5 w-5 text-red-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{metrics.lost_leads}</p>
                  <p className="text-sm text-gray-500">Lost Enquiries</p>
                </div>
              </div>
              <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span>Completed Projects: <strong>{metrics.completed_projects}</strong></span>
                <span>Delayed Projects: <strong className={metrics.delayed_projects > 0 ? 'text-red-600' : ''}>{metrics.delayed_projects}</strong></span>
              </div>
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
