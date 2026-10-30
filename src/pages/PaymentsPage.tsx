import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  CreditCard, IndianRupee, TrendingUp, TrendingDown, Plus, Search,
  AlertCircle, Trash2, X, FileText
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useAuth } from '../context/useAuth'
import { useProjects } from '../hooks/useProjects'
import { useContractors } from '../hooks/useContractors'
import type { Payment, PaymentInsert, Expense, ExpenseInsert, PaymentMethod, PaymentStage, ExpenseCategory } from '../types/payment'
import { PAYMENT_METHODS, PAYMENT_STAGES, EXPENSE_CATEGORIES } from '../types/payment'
import {
  fetchPayments, createPayment, deletePayment,
  fetchExpenses, createExpense, deleteExpense,
  generateReceiptNumber, generateVoucherNumber
} from '../services/paymentService'

export function PaymentsPage() {
  const { isMasterAdmin } = useAuth()
  const { projects } = useProjects()
  const { contractors } = useContractors()

  const [activeTab, setActiveTab] = useState<'payments' | 'expenses'>('payments')
  const [payments, setPayments] = useState<Payment[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all')

  // Modals
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showExpenseModal, setShowExpenseModal] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; type: 'payment' | 'expense'; title: string } | null>(null)
  const [saving, setSaving] = useState(false)

  // Payment Form State
  const [pAmount, setPAmount] = useState('')
  const [pDate, setPDate] = useState(() => new Date().toISOString().split('T')[0])
  const [pProject, setPProject] = useState('')
  const [pCustomer, setPCustomer] = useState('')
  const [pMethod, setPMethod] = useState<PaymentMethod>('bank_transfer_neft_rtgs')
  const [pStage, setPStage] = useState<PaymentStage>('advance_booking')
  const [pTxnRef, setPTxnRef] = useState('')
  const [pBank, setPBank] = useState('')
  const [pNotes, setPNotes] = useState('')

  // Expense Form State
  const [eAmount, setEAmount] = useState('')
  const [eDate, setEDate] = useState(() => new Date().toISOString().split('T')[0])
  const [eProject, setEProject] = useState('')
  const [ePayee, setEPayee] = useState('')
  const [eCategory, setECategory] = useState<ExpenseCategory>('materials_cement_steel')
  const [eMethod, setEMethod] = useState<PaymentMethod>('bank_transfer_neft_rtgs')
  const [eInvoice, setEInvoice] = useState('')
  const [eContractor, setEContractor] = useState('')
  const [eNotes, setENotes] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    const [pRes, eRes] = await Promise.all([
      fetchPayments(),
      fetchExpenses(),
    ])
    if (pRes.data) setPayments(pRes.data)
    if (eRes.data) setExpenses(eRes.data)
    if (pRes.error || eRes.error) {
      setError(pRes.error || eRes.error)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchPayments(), fetchExpenses()]).then(([pRes, eRes]) => {
      if (cancelled) return
      if (pRes.data) setPayments(pRes.data)
      if (eRes.data) setExpenses(eRes.data)
      if (pRes.error || eRes.error) {
        setError(pRes.error || eRes.error)
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Aggregate Metrics
  const totalCollections = useMemo(() => payments.reduce((sum, p) => sum + Number(p.amount), 0), [payments])
  const totalExpenses = useMemo(() => expenses.reduce((sum, e) => sum + Number(e.amount), 0), [expenses])
  const netCashflow = totalCollections - totalExpenses

  // Filtered Payments
  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      const matchesSearch =
        p.receipt_number.toLowerCase().includes(search.toLowerCase()) ||
        (p.project?.name && p.project.name.toLowerCase().includes(search.toLowerCase())) ||
        (p.customer?.name && p.customer.name.toLowerCase().includes(search.toLowerCase())) ||
        (p.transaction_ref && p.transaction_ref.toLowerCase().includes(search.toLowerCase()))

      const matchesProject = selectedProjectId === 'all' || p.project_id === selectedProjectId
      return matchesSearch && matchesProject
    })
  }, [payments, search, selectedProjectId])

  // Filtered Expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const matchesSearch =
        e.voucher_number.toLowerCase().includes(search.toLowerCase()) ||
        e.payee_name.toLowerCase().includes(search.toLowerCase()) ||
        (e.project?.name && e.project.name.toLowerCase().includes(search.toLowerCase())) ||
        (e.invoice_ref && e.invoice_ref.toLowerCase().includes(search.toLowerCase()))

      const matchesProject = selectedProjectId === 'all' || e.project_id === selectedProjectId
      return matchesSearch && matchesProject
    })
  }, [expenses, search, selectedProjectId])

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pProject || !pAmount || Number(pAmount) <= 0) {
      setError('Please select a project and enter a valid positive payment amount.')
      return
    }
    setSaving(true)
    setError(null)

    const payload: PaymentInsert = {
      receipt_number: generateReceiptNumber(),
      amount: Number(pAmount),
      payment_date: pDate,
      payment_method: pMethod,
      stage: pStage,
      transaction_ref: pTxnRef || null,
      bank_name: pBank || null,
      project_id: pProject,
      customer_id: pCustomer || null,
      notes: pNotes || null,
    }

    const res = await createPayment(payload)
    setSaving(false)
    if (res.data) {
      setShowPaymentModal(false)
      setPAmount('')
      setPTxnRef('')
      setPBank('')
      setPNotes('')
      loadData()
    } else {
      setError(res.error)
    }
  }

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!eProject || !eAmount || Number(eAmount) <= 0 || !ePayee) {
      setError('Please select a project, payee/vendor, and enter a valid amount.')
      return
    }
    setSaving(true)
    setError(null)

    const payload: ExpenseInsert = {
      voucher_number: generateVoucherNumber(),
      amount: Number(eAmount),
      expense_date: eDate,
      category: eCategory,
      payment_method: eMethod,
      payee_name: ePayee,
      invoice_ref: eInvoice || null,
      contractor_id: eContractor || null,
      project_id: eProject,
      notes: eNotes || null,
    }

    const res = await createExpense(payload)
    setSaving(false)
    if (res.data) {
      setShowExpenseModal(false)
      setEAmount('')
      setEPayee('')
      setEInvoice('')
      setENotes('')
      loadData()
    } else {
      setError(res.error)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setSaving(true)
    if (deleteTarget.type === 'payment') {
      await deletePayment(deleteTarget.id)
    } else {
      await deleteExpense(deleteTarget.id)
    }
    setSaving(false)
    setDeleteTarget(null)
    loadData()
  }

  return (
    <>
      <PageHeader
        title="Finance, Payments & Site Expenses"
        description="Track client milestone disbursements, receipts, and ongoing construction site expenditures."
      >
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowExpenseModal(true)}
            className="px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Record Site Expense
          </button>
          <button
            onClick={() => setShowPaymentModal(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Record Client Payment
          </button>
        </div>
      </PageHeader>

      {/* Financial Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Total Received</span>
            <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-gray-900">
            ₹{totalCollections.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">{payments.length} customer payment receipts</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Total Site Expenses</span>
            <div className="p-2 bg-rose-50 rounded-lg text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <div className="text-2xl font-bold font-mono text-rose-600">
            ₹{totalExpenses.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">{expenses.length} material & labor vouchers</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs uppercase font-semibold tracking-wider">Net Project Cashflow</span>
            <div className="p-2 bg-primary-50 rounded-lg text-primary-900">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <div className={`text-2xl font-bold font-mono ${netCashflow >= 0 ? 'text-primary-950' : 'text-rose-600'}`}>
            ₹{netCashflow.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">Available operational liquidity</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs and Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('payments')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'payments' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Client Payment Receipts ({payments.length})
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'expenses' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Site Expenditure Vouchers ({expenses.length})
          </button>
        </div>

        {/* Search & Project Filter */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search reference, payee..."
              className="pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-xs"
            />
          </div>

          <div className="relative">
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="py-1.5 pl-3 pr-7 border border-gray-300 rounded-lg text-xs bg-white"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Content Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {activeTab === 'payments' ? (
          filteredPayments.length === 0 && !loading ? (
            <EmptyState
              icon={CreditCard}
              title="No client payments found"
              description="Record incoming advance deposits or milestone payouts against your construction projects."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-700">
                <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Receipt #</th>
                    <th className="py-2.5 px-3 font-semibold">Date</th>
                    <th className="py-2.5 px-3 font-semibold">Project & Client</th>
                    <th className="py-2.5 px-3 font-semibold">Stage / Milestone</th>
                    <th className="py-2.5 px-3 font-semibold">Payment Mode</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Amount (₹)</th>
                    {isMasterAdmin && <th className="py-2.5 px-3 font-semibold text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-normal">
                  {filteredPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50/50">
                      <td className="py-3 px-3 font-mono font-medium text-primary-950">
                        {p.receipt_number}
                        {p.transaction_ref && (
                          <div className="text-[10px] text-gray-400 font-mono">Ref: {p.transaction_ref}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-500">{new Date(p.payment_date).toLocaleDateString('en-IN')}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-gray-900">{p.project?.name || 'Project Site'}</div>
                        <div className="text-[11px] text-gray-500">{p.customer?.name || 'Client'}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                          {PAYMENT_STAGES.find((s) => s.value === p.stage)?.label.split('. ')[1] || p.stage}
                        </span>
                      </td>
                      <td className="py-3 px-3 capitalize text-gray-600">
                        {p.payment_method.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 text-sm">
                        +₹{Number(p.amount).toLocaleString('en-IN')}
                      </td>
                      {isMasterAdmin && (
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => setDeleteTarget({ id: p.id, type: 'payment', title: p.receipt_number })}
                            className="p-1 text-gray-400 hover:text-red-600 rounded"
                            title="Delete receipt"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          filteredExpenses.length === 0 && !loading ? (
            <EmptyState
              icon={FileText}
              title="No site expenses found"
              description="Log material purchases, cement/steel challans, and contractor payouts to calculate net project profitability."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-700">
                <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Voucher #</th>
                    <th className="py-2.5 px-3 font-semibold">Date</th>
                    <th className="py-2.5 px-3 font-semibold">Payee / Vendor</th>
                    <th className="py-2.5 px-3 font-semibold">Project Site</th>
                    <th className="py-2.5 px-3 font-semibold">Category</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Amount (₹)</th>
                    {isMasterAdmin && <th className="py-2.5 px-3 font-semibold text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-normal">
                  {filteredExpenses.map((e) => (
                    <tr key={e.id} className="hover:bg-gray-50/50">
                      <td className="py-3 px-3 font-mono font-medium text-rose-700">
                        {e.voucher_number}
                        {e.invoice_ref && (
                          <div className="text-[10px] text-gray-400">Bill: {e.invoice_ref}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-500">{new Date(e.expense_date).toLocaleDateString('en-IN')}</td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-gray-900">{e.payee_name}</div>
                        {e.contractor && (
                          <div className="text-[10px] text-primary-800">Trade: {e.contractor.trade}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-700">{e.project?.name || 'Project Site'}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-700">
                          {EXPENSE_CATEGORIES.find((c) => c.value === e.category)?.label.split('&')[0] || e.category}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-rose-600 text-sm">
                        -₹{Number(e.amount).toLocaleString('en-IN')}
                      </td>
                      {isMasterAdmin && (
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => setDeleteTarget({ id: e.id, type: 'expense', title: e.voucher_number })}
                            className="p-1 text-gray-400 hover:text-red-600 rounded"
                            title="Delete voucher"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {/* Payment Entry Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Record Client Payment</h3>
              <button onClick={() => setShowPaymentModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePayment} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Target Project *</label>
                <select
                  required
                  value={pProject}
                  onChange={(e) => {
                    setPProject(e.target.value)
                    const proj = projects.find((p) => p.id === e.target.value)
                    if (proj && proj.customer_id) {
                      setPCustomer(proj.customer_id)
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                >
                  <option value="">Select a project...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.project_code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Payment Amount (₹ INR) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={pAmount}
                  onChange={(e) => setPAmount(e.target.value)}
                  placeholder="e.g. 500000"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Payment Date</label>
                  <input
                    type="date"
                    required
                    value={pDate}
                    onChange={(e) => setPDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Payment Method</label>
                  <select
                    value={pMethod}
                    onChange={(e) => setPMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Milestone Stage</label>
                <select
                  value={pStage}
                  onChange={(e) => setPStage(e.target.value as PaymentStage)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                >
                  {PAYMENT_STAGES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">UTR / Cheque Ref</label>
                  <input
                    type="text"
                    value={pTxnRef}
                    onChange={(e) => setPTxnRef(e.target.value)}
                    placeholder="e.g. UTR128391823"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Bank Name</label>
                  <input
                    type="text"
                    value={pBank}
                    onChange={(e) => setPBank(e.target.value)}
                    placeholder="e.g. SBI, HDFC"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-3 py-1.5 text-xs text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
                >
                  {saving ? 'Recording...' : 'Generate Receipt & Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Expense Entry Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Record Site Expenditure</h3>
              <button onClick={() => setShowExpenseModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Project Site *</label>
                <select
                  required
                  value={eProject}
                  onChange={(e) => setEProject(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                >
                  <option value="">Select project site...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Expense Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="1"
                    value={eAmount}
                    onChange={(e) => setEAmount(e.target.value)}
                    placeholder="e.g. 45000"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono font-bold text-rose-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={eDate}
                    onChange={(e) => setEDate(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Payment Method</label>
                  <select
                    value={eMethod}
                    onChange={(e) => setEMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Vendor / Payee Name *</label>
                <input
                  type="text"
                  required
                  value={ePayee}
                  onChange={(e) => setEPayee(e.target.value)}
                  placeholder="e.g. Star Cement Dealer, Rahul Sharma"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Expense Category</label>
                <select
                  value={eCategory}
                  onChange={(e) => setECategory(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Vendor Bill / Challan</label>
                  <input
                    type="text"
                    value={eInvoice}
                    onChange={(e) => setEInvoice(e.target.value)}
                    placeholder="e.g. INV-9481"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Contractor (Optional)</label>
                  <select
                    value={eContractor}
                    onChange={(e) => setEContractor(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  >
                    <option value="">None / Material Vendor</option>
                    {contractors.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} ({c.trade})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="px-3 py-1.5 text-xs text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Issue Expense Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type === 'payment' ? 'Payment Receipt' : 'Expense Voucher'}`}
        message={`Are you sure you want to delete ${deleteTarget?.title}? This action will permanently adjust financial totals.`}
        confirmLabel="Confirm Delete"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
