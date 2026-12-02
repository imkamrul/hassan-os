import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { sanitizeServiceError } from '../lib/postgrest'

export interface MonthlyCashflowPoint {
  month_key: string
  label: string
  revenue: number
  expenses: number
}

export interface DashboardMetrics {
  can_view_financials: boolean
  revenue_total: number
  expenses_total: number
  net_profit: number
  receivables_total: number
  total_leads: number
  new_enquiries: number
  won_leads: number
  lost_leads: number
  conversion_rate: number
  active_customers: number
  active_projects: number
  delayed_projects: number
  completed_projects: number
  pending_follow_ups: number
  overdue_follow_ups: number
  monthly_cashflow: MonthlyCashflowPoint[]
  source?: 'rpc' | 'fallback'
}

export interface ServiceResult<T> {
  data: T | null
  error: string | null
}

/**
 * Queries server-side `get_dashboard_metrics` RPC (Migration 016).
 * Falls back cleanly to selective aggregate queries if Migration 016 is not yet applied.
 */
export async function fetchDashboardMetrics(params: {
  startDate: string | null
  endDate: string | null
  canViewFinancials: boolean
}): Promise<ServiceResult<DashboardMetrics>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      data: null,
      error: 'Supabase is not configured. Add credentials to .env and restart.',
    }
  }

  const { data, error } = await supabase.rpc('get_dashboard_metrics', {
    p_start_date: params.startDate || null,
    p_end_date: params.endDate || null,
  })

  if (!error && data) {
    const parsed = data as DashboardMetrics
    return {
      data: {
        ...parsed,
        revenue_total: Number(parsed.revenue_total) || 0,
        expenses_total: Number(parsed.expenses_total) || 0,
        net_profit: Number(parsed.net_profit) || 0,
        receivables_total: Number(parsed.receivables_total) || 0,
        monthly_cashflow: (parsed.monthly_cashflow || []).map((pt) => ({
          ...pt,
          revenue: Number(pt.revenue) || 0,
          expenses: Number(pt.expenses) || 0,
        })),
        source: 'rpc',
      },
      error: null,
    }
  }

  // Fallback only if RPC function is missing pre-Migration 016 (PGRST202 / 42883)
  if (error && (error.code === 'PGRST202' || error.code === '42883')) {
    return fetchFallbackDashboardMetrics(params)
  }

  return {
    data: null,
    error: sanitizeServiceError(error, 'load dashboard metrics', 'DashboardService'),
  }
}

async function fetchFallbackDashboardMetrics(params: {
  startDate: string | null
  endDate: string | null
  canViewFinancials: boolean
}): Promise<ServiceResult<DashboardMetrics>> {
  if (!supabase) return { data: null, error: 'Supabase not configured' }

  try {
    let leadsQ = supabase.from('leads').select('status, created_at')
    let customersQ = supabase.from('customers').select('id', { count: 'exact', head: true })
    if (params.startDate) {
      leadsQ = leadsQ.gte('created_at', `${params.startDate}T00:00:00`)
      customersQ = customersQ.gte('created_at', `${params.startDate}T00:00:00`)
    }
    if (params.endDate) {
      leadsQ = leadsQ.lte('created_at', `${params.endDate}T23:59:59`)
      customersQ = customersQ.lte('created_at', `${params.endDate}T23:59:59`)
    }

    const [leadsRes, custRes, projRes, followUpRes] = await Promise.all([
      leadsQ,
      customersQ,
      supabase.from('projects').select('id, status, contract_value, planned_completion_date'),
      supabase.from('follow_ups').select('status, due_date'),
    ])

    const leads = leadsRes.data || []
    const projects = projRes.data || []
    const followUps = followUpRes.data || []

    const todayStr = new Date().toISOString().split('T')[0]
    const totalLeads = leads.length
    const newEnquiries = leads.filter((l) => l.status === 'New Enquiry').length
    const wonLeads = leads.filter((l) => l.status === 'Won').length
    const lostLeads = leads.filter((l) => l.status === 'Lost').length
    const closed = wonLeads + lostLeads
    const conversionRate =
      closed > 0
        ? Math.round((wonLeads / closed) * 100)
        : totalLeads > 0 && wonLeads > 0
        ? Math.round((wonLeads / totalLeads) * 100)
        : 0

    const activeStatuses = ['Planning', 'Quotation', 'Approved', 'In Progress', 'On Hold']
    const activeProjects = projects.filter((p) => activeStatuses.includes(p.status)).length
    const delayedProjects = projects.filter(
      (p) =>
        activeStatuses.includes(p.status) &&
        Boolean(p.planned_completion_date) &&
        String(p.planned_completion_date) < todayStr
    ).length
    const completedProjects = projects.filter((p) => p.status === 'Completed').length

    const pendingFollowUps = followUps.filter((f) => f.status === 'Pending').length
    const overdueFollowUps = followUps.filter(
      (f) => f.status === 'Pending' && String(f.due_date) < todayStr
    ).length

    let revenueTotal = 0
    let expensesTotal = 0
    let receivablesTotal = 0
    const monthlySeries: MonthlyCashflowPoint[] = []

    if (params.canViewFinancials) {
      let payQ = supabase.from('payments').select('amount, payment_date, project_id')
      let expQ = supabase.from('expenses').select('amount, expense_date')
      if (params.startDate) {
        payQ = payQ.gte('payment_date', params.startDate)
        expQ = expQ.gte('expense_date', params.startDate)
      }
      if (params.endDate) {
        payQ = payQ.lte('payment_date', params.endDate)
        expQ = expQ.lte('expense_date', params.endDate)
      }

      const [payRes, expRes, allPayRes] = await Promise.all([
        payQ,
        expQ,
        supabase.from('payments').select('amount, project_id'),
      ])

      const payRows = payRes.data || []
      const expRows = expRes.data || []

      revenueTotal = payRows.reduce((s, r) => s + Number(r.amount || 0), 0)
      expensesTotal = expRows.reduce((s, r) => s + Number(r.amount || 0), 0)

      const activeProjIds = new Set(projects.filter((p) => p.status !== 'Cancelled').map((p) => p.id))
      const contractTotal = projects
        .filter((p) => p.status !== 'Cancelled')
        .reduce((s, p) => s + Number(p.contract_value || 0), 0)
      const allReceivedActive = (allPayRes.data || [])
        .filter((p) => activeProjIds.has(p.project_id))
        .reduce((s, p) => s + Number(p.amount || 0), 0)
      receivablesTotal = Math.max(0, contractTotal - allReceivedActive)

      // Build 6-month series
      const now = params.endDate ? new Date(params.endDate) : new Date()
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
        const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
        const mRev = payRows
          .filter((p) => String(p.payment_date).startsWith(monthKey))
          .reduce((s, p) => s + Number(p.amount || 0), 0)
        const mExp = expRows
          .filter((e) => String(e.expense_date).startsWith(monthKey))
          .reduce((s, e) => s + Number(e.amount || 0), 0)
        monthlySeries.push({ month_key: monthKey, label, revenue: mRev, expenses: mExp })
      }
    }

    return {
      data: {
        can_view_financials: params.canViewFinancials,
        revenue_total: revenueTotal,
        expenses_total: expensesTotal,
        net_profit: revenueTotal - expensesTotal,
        receivables_total: receivablesTotal,
        total_leads: totalLeads,
        new_enquiries: newEnquiries,
        won_leads: wonLeads,
        lost_leads: lostLeads,
        conversion_rate: conversionRate,
        active_customers: custRes.count ?? 0,
        active_projects: activeProjects,
        delayed_projects: delayedProjects,
        completed_projects: completedProjects,
        pending_follow_ups: pendingFollowUps,
        overdue_follow_ups: overdueFollowUps,
        monthly_cashflow: monthlySeries,
        source: 'fallback',
      },
      error: null,
    }
  } catch {
    return { data: null, error: 'Unable to load dashboard metrics. Please try again.' }
  }
}
