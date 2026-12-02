import { useMemo } from 'react'
import {
  BarChart3,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  UserCheck,
  Award,
  Briefcase,
  Download,
  FileSpreadsheet,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useLeads } from '../hooks/useLeads'
import { useProjects } from '../hooks/useProjects'
import { useCustomers } from '../hooks/useCustomers'
import { useContractors } from '../hooks/useContractors'
import { useFinanceData } from '../hooks/useFinanceData'
import { EXPENSE_CATEGORIES } from '../types/payment'
import { computeProjectFinanceSummary } from '../lib/financeAccounting'
import { downloadCsvFile, downloadFinanceWorkbook } from '../lib/financeExport'

export function ReportsPage() {
  const { leads, loading: leadsLoading } = useLeads()
  const { projects, loading: projectsLoading } = useProjects()
  const { customers } = useCustomers()
  const { contractors } = useContractors()
  const {
    payments,
    expenses,
    invoices,
    loading: finLoading,
    error,
    reload: reloadFinancials,
  } = useFinanceData()

  const loading = leadsLoading || projectsLoading || finLoading

  const projectSummary = useMemo(() => {
    return projects.map((prj) => {
      const fin = computeProjectFinanceSummary(prj, payments, invoices, expenses)
      return {
        id: prj.id,
        name: prj.name,
        code: prj.project_code,
        status: prj.status,
        ...fin,
      }
    })
  }, [projects, payments, invoices, expenses])

  // Aggregate Accounting Metrics
  const totalGrossCash = useMemo(
    () => projectSummary.reduce((sum, p) => sum + p.grossCashCollected, 0),
    [projectSummary]
  )
  const totalAdvanceLiability = useMemo(
    () => projectSummary.reduce((sum, p) => sum + p.clientAdvanceLiability, 0),
    [projectSummary]
  )
  const totalEarnedRevenue = useMemo(
    () => projectSummary.reduce((sum, p) => sum + p.totalEarnedRevenue, 0),
    [projectSummary]
  )
  const totalExpended = useMemo(
    () => expenses.reduce((acc, e) => acc + Number(e.amount), 0),
    [expenses]
  )
  const earnedNetProfit = totalEarnedRevenue - totalExpended
  const profitMargin =
    totalEarnedRevenue > 0 ? Math.round((earnedNetProfit / totalEarnedRevenue) * 100) : 0

  // Lead Conversion Metrics
  const totalLeadsCount = leads.length
  const wonLeadsCount = leads.filter((l) => l.status === 'Won').length
  const lostLeadsCount = leads.filter((l) => l.status === 'Lost').length
  const closedLeadsCount = wonLeadsCount + lostLeadsCount
  const conversionRate =
    closedLeadsCount > 0 ? Math.round((wonLeadsCount / closedLeadsCount) * 100) : 0

  const totalAgreedValue = useMemo(() => {
    return leads.reduce(
      (sum, l) => sum + (l.agreed_contract_value ? Number(l.agreed_contract_value) : 0),
      0
    )
  }, [leads])

  // Expense Breakdown by Category
  const expenseByCategory = useMemo(() => {
    const map: Record<string, number> = {}
    expenses.forEach((e) => {
      map[e.category] = (map[e.category] || 0) + Number(e.amount)
    })
    return Object.entries(map)
      .map(([cat, amt]) => ({
        category: cat,
        label: EXPENSE_CATEGORIES.find((c) => c.value === cat)?.label.split('&')[0].trim() || cat,
        amount: amt,
        percentage: totalExpended > 0 ? Math.round((amt / totalExpended) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [expenses, totalExpended])

  const handleExportCSV = () => {
    const today = new Date().toISOString().split('T')[0]
    downloadCsvFile(
      `hassan_construction_financial_report_${today}.csv`,
      [
        'Project Name',
        'Code',
        'Status',
        'Contract Value',
        'Gross Cash Received',
        'Client Advances (Liability)',
        'Earned Revenue',
        'Site Expenses',
        'Earned Net Profit',
        'Billed Receivables',
        'Cash Balance',
      ],
      projectSummary.map((p) => [
        p.name,
        p.code,
        p.status,
        p.contractValue,
        p.grossCashCollected,
        p.clientAdvanceLiability,
        p.totalEarnedRevenue,
        p.totalExpenses,
        p.earnedNetProfit,
        p.billedReceivables,
        p.cashBalance,
      ])
    )
  }

  const handleExportExcel = () => {
    const today = new Date().toISOString().split('T')[0]
    downloadFinanceWorkbook(`hassan_construction_analytics_${today}.xlsx`, [
      {
        name: 'Site Profitability & Ledgers',
        rows: projectSummary.map((p) => ({
          'Project Name': p.name,
          Code: p.code,
          Status: p.status,
          'Contract Value': p.contractValue,
          'Gross Cash Received': p.grossCashCollected,
          'Client Advance Liability': p.clientAdvanceLiability,
          'Earned Revenue': p.totalEarnedRevenue,
          'Site Expenses': p.totalExpenses,
          'Earned Net Profit': p.earnedNetProfit,
          'Billed Receivables': p.billedReceivables,
          'Cash Balance': p.cashBalance,
        })),
      },
      {
        name: 'Expense Breakdown',
        rows: expenseByCategory.map((c) => ({
          Category: c.label,
          'Total Amount (INR)': c.amount,
          'Share (%)': c.percentage,
        })),
      },
    ])
  }

  return (
    <>
      <PageHeader
        title="Reports & Business Analytics"
        description="Earned revenue vs. client advance liabilities, site profitability, and lead conversion performance."
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={reloadFinancials}
            disabled={loading}
            className="p-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-xs inline-flex items-center gap-1 bg-white"
            title="Refresh analytics"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1.5"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 shadow-sm"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel (.xlsx)
          </button>
        </div>
      </PageHeader>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Earned Revenue</span>
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-gray-900">
            ₹{totalEarnedRevenue.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">
            Cash Collected: ₹{totalGrossCash.toLocaleString('en-IN')} · Advances Held: ₹
            {totalAdvanceLiability.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Site Expenditures</span>
            <div className="p-2 bg-rose-50 rounded-lg text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-rose-600">
            ₹{totalExpended.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">{expenses.length} material & labor vouchers</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Earned Net Profit</span>
            <div className="p-2 bg-primary-50 rounded-lg text-primary-950">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <div className={`text-2xl font-bold font-mono ${earnedNetProfit >= 0 ? 'text-primary-950' : 'text-rose-600'}`}>
            ₹{earnedNetProfit.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">Earned margin: {profitMargin}%</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Lead Conversion Rate</span>
            <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
              <Award className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-primary-950">
            {conversionRate}%
          </div>
          <p className="text-[11px] text-gray-400 mt-1">{wonLeadsCount} won out of {closedLeadsCount} closed</p>
        </div>
      </div>

      {/* Secondary Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-primary-900" />
            Commercial & Pipeline Value
          </h3>
          <div className="space-y-3 divide-y divide-gray-100 text-xs">
            <div className="flex items-center justify-between pt-1">
              <span className="text-gray-500">Agreed Leads Contract Pipeline:</span>
              <span className="font-mono font-bold text-gray-900">₹{totalAgreedValue.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-gray-500">Client Advance Liability Held:</span>
              <span className="font-mono font-bold text-amber-800">₹{totalAdvanceLiability.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-gray-500">Active Construction Sites:</span>
              <span className="font-semibold text-gray-900">{projects.length} sites</span>
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-gray-500">Clients & Registered Contractors:</span>
              <span className="font-semibold text-gray-900">
                {customers.length} / {contractors.length}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-emerald-600" />
            Lead Pipeline Outcomes
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">Total Enquiries Received</span>
              <span className="font-bold text-gray-900">{totalLeadsCount}</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2">
              <div className="bg-primary-950 h-2 rounded-full" style={{ width: '100%' }}></div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-emerald-700 font-medium">Won / Converted to Clients</span>
              <span className="font-bold text-emerald-700">{wonLeadsCount}</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2">
              <div
                className="bg-emerald-500 h-2 rounded-full"
                style={{ width: `${totalLeadsCount > 0 ? (wonLeadsCount / totalLeadsCount) * 100 : 0}%` }}
              ></div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-rose-600 font-medium">Lost Opportunities</span>
              <span className="font-bold text-rose-600">{lostLeadsCount}</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2">
              <div
                className="bg-rose-400 h-2 rounded-full"
                style={{ width: `${totalLeadsCount > 0 ? (lostLeadsCount / totalLeadsCount) * 100 : 0}%` }}
              ></div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-rose-600" />
            Top Expense Categories
          </h3>
          {expenseByCategory.length === 0 ? (
            <p className="text-xs text-gray-400 italic py-4">No expense vouchers recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {expenseByCategory.slice(0, 4).map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-700 truncate">{item.label}</span>
                    <span className="font-mono font-semibold text-gray-900">
                      ₹{item.amount.toLocaleString('en-IN')} ({item.percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-1.5">
                    <div className="bg-rose-500 h-1.5 rounded-full" style={{ width: `${item.percentage}%` }}></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Project Financial Health & P&L Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-6">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Site-by-Site Profitability & Advance Liability Sheet</h3>
            <p className="text-xs text-gray-500">
              Separates unearned Client Advances from Billed/Direct Earned Revenue on every project ledger.
            </p>
          </div>
        </div>

        {projectSummary.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-400">
            No projects found. When leads convert to projects, their site profit & loss will appear here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-700">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 border-b">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">Project</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Contract</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Adv. Liability</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Earned Rev.</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Site Expenses</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Earned Profit</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Billed Dues</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {projectSummary.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-gray-900">{p.name}</div>
                      <div className="text-[10px] text-gray-400 font-mono">{p.code}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-700 capitalize">
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-medium text-gray-900">
                      ₹{p.contractValue.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-amber-800">
                      ₹{p.clientAdvanceLiability.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-700">
                      ₹{p.totalEarnedRevenue.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-rose-600">
                      ₹{p.totalExpenses.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold">
                      <span className={p.earnedNetProfit >= 0 ? 'text-primary-950' : 'text-rose-600'}>
                        ₹{p.earnedNetProfit.toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-gray-600">
                      ₹{p.billedReceivables.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
