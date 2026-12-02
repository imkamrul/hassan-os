import { useState, useMemo } from 'react'
import {
  CreditCard,
  TrendingUp,
  TrendingDown,
  Plus,
  Search,
  AlertCircle,
  Trash2,
  X,
  FileText,
  Scale,
  Receipt,
  Printer,
  FileSpreadsheet,
  Download,
  Paperclip,
  Upload,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { FinanceDocumentModal } from '../components/FinanceDocumentModal'
import { ProjectFinanceLedger } from '../components/ProjectFinanceLedger'
import { InvoiceFormModal } from '../components/InvoiceFormModal'
import { useAuth } from '../context/useAuth'
import { useProjects } from '../hooks/useProjects'
import { useContractors } from '../hooks/useContractors'
import { useFinanceData } from '../hooks/useFinanceData'
import {
  ACCOUNTING_TYPES,
  PAYMENT_METHODS,
  PAYMENT_STAGES,
  EXPENSE_CATEGORIES,
  type AccountingType,
  type Payment,
  type PaymentInsert,
  type ExpenseInsert,
  type Invoice,
  type PaymentMethod,
  type PaymentStage,
  type ExpenseCategory,
} from '../types/payment'
import {
  createPayment,
  deletePayment,
  createExpense,
  deleteExpense,
  deleteInvoice,
  updateInvoiceStatus,
  uploadExpenseBill,
  getExpenseBillSignedUrl,
  generateReceiptNumber,
  generateVoucherNumber,
} from '../services/paymentService'
import {
  computeProjectFinanceSummary,
  getInvoiceBalanceDue,
  getUnappliedAdvanceAmount,
} from '../lib/financeAccounting'
import { downloadCsvFile, downloadFinanceWorkbook } from '../lib/financeExport'

type FinanceTab = 'ledgers' | 'payments' | 'invoices' | 'expenses'

export function PaymentsPage() {
  const { isSuperAdmin, canManageFinancials } = useAuth()
  const { projects } = useProjects()
  const { contractors } = useContractors()
  const {
    payments,
    expenses,
    invoices,
    allocations,
    loading,
    error: loadError,
    migrationNotice,
    reload,
  } = useFinanceData()

  const [activeTab, setActiveTab] = useState<FinanceTab>('ledgers')
  const [actionError, setActionError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all')

  // Document print preview
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null)
  const [previewPayment, setPreviewPayment] = useState<Payment | null>(null)

  // Modals
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showExpenseModal, setShowExpenseModal] = useState(false)
  const [showInvoiceModal, setShowInvoiceModal] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string
    type: 'payment' | 'expense' | 'invoice'
    title: string
    billPath?: string | null
  } | null>(null)
  const [saving, setSaving] = useState(false)

  // Payment Form State
  const [pAmount, setPAmount] = useState('')
  const [pDate, setPDate] = useState(() => new Date().toISOString().split('T')[0])
  const [pProject, setPProject] = useState('')
  const [pCustomer, setPCustomer] = useState('')
  const [pAccountingType, setPAccountingType] = useState<AccountingType>('advance_deposit')
  const [pInvoiceId, setPInvoiceId] = useState('')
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
  const [eVendorGstin, setEVendorGstin] = useState('')
  const [eGstAmount, setEGstAmount] = useState('0')
  const [eContractor, setEContractor] = useState('')
  const [eBillFile, setEBillFile] = useState<File | null>(null)
  const [eNotes, setENotes] = useState('')

  const effectiveError = actionError || loadError

  // Project-level accounting summaries
  const projectSummaries = useMemo(
    () => projects.map((prj) => computeProjectFinanceSummary(prj, payments, invoices, expenses)),
    [projects, payments, invoices, expenses]
  )

  const aggregateMetrics = useMemo(() => {
    const grossCash = projectSummaries.reduce((s, x) => s + x.grossCashCollected, 0)
    const advanceLiability = projectSummaries.reduce((s, x) => s + x.clientAdvanceLiability, 0)
    const earnedRevenue = projectSummaries.reduce((s, x) => s + x.totalEarnedRevenue, 0)
    const totalExpenses = projectSummaries.reduce((s, x) => s + x.totalExpenses, 0)
    const billedReceivables = projectSummaries.reduce((s, x) => s + x.billedReceivables, 0)
    return {
      grossCash,
      advanceLiability,
      earnedRevenue,
      totalExpenses,
      billedReceivables,
      earnedProfit: earnedRevenue - totalExpenses,
    }
  }, [projectSummaries])

  const selectedLedgerProject = useMemo(() => {
    if (selectedProjectId !== 'all') {
      return projects.find((p) => p.id === selectedProjectId) || null
    }
    return projects[0] || null
  }, [projects, selectedProjectId])

  const openInvoicesForPaymentProject = useMemo(
    () =>
      invoices.filter(
        (inv) => inv.project_id === pProject && getInvoiceBalanceDue(inv) > 0
      ),
    [invoices, pProject]
  )

  // Filtered Lists
  const filteredPayments = useMemo(() => {
    const q = search.toLowerCase()
    return payments.filter((p) => {
      const matchesSearch =
        p.receipt_number.toLowerCase().includes(q) ||
        (p.project?.name && p.project.name.toLowerCase().includes(q)) ||
        (p.customer?.name && p.customer.name.toLowerCase().includes(q)) ||
        (p.transaction_ref && p.transaction_ref.toLowerCase().includes(q))
      const matchesProject = selectedProjectId === 'all' || p.project_id === selectedProjectId
      return matchesSearch && matchesProject
    })
  }, [payments, search, selectedProjectId])

  const filteredInvoices = useMemo(() => {
    const q = search.toLowerCase()
    return invoices.filter((inv) => {
      const matchesSearch =
        inv.invoice_number.toLowerCase().includes(q) ||
        (inv.project?.name && inv.project.name.toLowerCase().includes(q)) ||
        (inv.customer?.name && inv.customer.name.toLowerCase().includes(q))
      const matchesProject = selectedProjectId === 'all' || inv.project_id === selectedProjectId
      return matchesSearch && matchesProject
    })
  }, [invoices, search, selectedProjectId])

  const filteredExpenses = useMemo(() => {
    const q = search.toLowerCase()
    return expenses.filter((e) => {
      const matchesSearch =
        e.voucher_number.toLowerCase().includes(q) ||
        e.payee_name.toLowerCase().includes(q) ||
        (e.project?.name && e.project.name.toLowerCase().includes(q)) ||
        (e.invoice_ref && e.invoice_ref.toLowerCase().includes(q))
      const matchesProject = selectedProjectId === 'all' || e.project_id === selectedProjectId
      return matchesSearch && matchesProject
    })
  }, [expenses, search, selectedProjectId])

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pProject || !pAmount || Number(pAmount) <= 0) {
      setActionError('Please select a project and enter a valid positive payment amount.')
      return
    }
    if (pAccountingType === 'invoice_payment' && !pInvoiceId) {
      setActionError('Select the GST invoice this payment settles.')
      return
    }

    setSaving(true)
    setActionError(null)

    const payload: PaymentInsert = {
      receipt_number: generateReceiptNumber(),
      amount: Number(pAmount),
      payment_date: pDate,
      payment_method: pMethod,
      stage: pStage,
      accounting_type: pAccountingType,
      invoice_id: pAccountingType === 'invoice_payment' ? pInvoiceId : null,
      milestone_id: null,
      allocated_to_invoice_amount: 0,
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
      setPInvoiceId('')
      setPTxnRef('')
      setPBank('')
      setPNotes('')
      await reload()
    } else {
      setActionError(res.error)
    }
  }

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!eProject || !eAmount || Number(eAmount) <= 0 || !ePayee.trim()) {
      setActionError('Please select a project, vendor/payee, and enter a valid amount.')
      return
    }

    setSaving(true)
    setActionError(null)

    let billStoragePath: string | null = null
    let billFileName: string | null = null

    if (eBillFile) {
      const uploadRes = await uploadExpenseBill(eProject, eBillFile)
      if (uploadRes.error || !uploadRes.data) {
        setSaving(false)
        setActionError(uploadRes.error || 'Failed to upload bill attachment.')
        return
      }
      billStoragePath = uploadRes.data.path
      billFileName = uploadRes.data.fileName
    }

    const payload: ExpenseInsert = {
      voucher_number: generateVoucherNumber(),
      amount: Number(eAmount),
      expense_date: eDate,
      category: eCategory,
      payment_method: eMethod,
      payee_name: ePayee.trim(),
      invoice_ref: eInvoice.trim() || null,
      vendor_gstin: eVendorGstin.trim() || null,
      gst_amount: Number(eGstAmount) || 0,
      bill_storage_path: billStoragePath,
      bill_file_name: billFileName,
      contractor_id: eContractor || null,
      project_id: eProject,
      notes: eNotes.trim() || null,
    }

    const res = await createExpense(payload)
    setSaving(false)
    if (res.data) {
      setShowExpenseModal(false)
      setEAmount('')
      setEPayee('')
      setEInvoice('')
      setEVendorGstin('')
      setEGstAmount('0')
      setEBillFile(null)
      setENotes('')
      await reload()
    } else {
      setActionError(res.error)
    }
  }

  const handleOpenBillAttachment = async (storagePath: string) => {
    setActionError(null)
    const res = await getExpenseBillSignedUrl(storagePath)
    if (res.data) {
      window.open(res.data, '_blank', 'noopener,noreferrer')
    } else if (res.error) {
      setActionError(res.error)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setSaving(true)
    setActionError(null)
    if (deleteTarget.type === 'payment') {
      const res = await deletePayment(deleteTarget.id)
      if (res.error) setActionError(res.error)
    } else if (deleteTarget.type === 'invoice') {
      const res = await deleteInvoice(deleteTarget.id)
      if (res.error) setActionError(res.error)
    } else {
      const res = await deleteExpense(deleteTarget.id, deleteTarget.billPath)
      if (res.error) setActionError(res.error)
    }
    setSaving(false)
    setDeleteTarget(null)
    await reload()
  }

  const handleExportAllCsv = () => {
    const today = new Date().toISOString().split('T')[0]
    downloadCsvFile(
      `hassan_os_project_finance_${today}.csv`,
      [
        'Project Code',
        'Project Name',
        'Contract Value',
        'Gross Cash Collected',
        'Client Advance Liability',
        'Earned Revenue',
        'Billed Receivables',
        'Site Expenses',
        'Earned Net Profit',
        'Cash Balance',
      ],
      projects.map((prj, idx) => {
        const s = projectSummaries[idx]
        return [
          prj.project_code,
          prj.name,
          s.contractValue,
          s.grossCashCollected,
          s.clientAdvanceLiability,
          s.totalEarnedRevenue,
          s.billedReceivables,
          s.totalExpenses,
          s.earnedNetProfit,
          s.cashBalance,
        ]
      })
    )
  }

  const handleExportWorkbook = () => {
    const today = new Date().toISOString().split('T')[0]
    downloadFinanceWorkbook(`hassan_os_accounts_ledger_${today}.xlsx`, [
      {
        name: 'Project Accounting',
        rows: projects.map((prj, idx) => {
          const s = projectSummaries[idx]
          return {
            'Project Code': prj.project_code,
            'Project Name': prj.name,
            Status: prj.status,
            'Contract Value': s.contractValue,
            'Gross Collected': s.grossCashCollected,
            'Client Advances (Liability)': s.clientAdvanceLiability,
            'Earned Revenue': s.totalEarnedRevenue,
            'Billed Receivables': s.billedReceivables,
            'Site Expenses': s.totalExpenses,
            'Cash Balance': s.cashBalance,
            'Earned Net Profit': s.earnedNetProfit,
          }
        }),
      },
      {
        name: 'Client Receipts',
        rows: filteredPayments.map((p) => ({
          'Receipt #': p.receipt_number,
          Date: p.payment_date,
          Project: p.project?.name || '',
          Client: p.customer?.name || '',
          Classification: p.accounting_type || 'advance_deposit',
          'Amount (INR)': Number(p.amount),
          'Unapplied Advance': getUnappliedAdvanceAmount(p),
          Mode: p.payment_method,
          Reference: p.transaction_ref || '',
        })),
      },
      {
        name: 'GST Invoices',
        rows: filteredInvoices.map((inv) => ({
          'Invoice #': inv.invoice_number,
          Date: inv.issue_date,
          Project: inv.project?.name || '',
          Status: inv.status,
          'Place of Supply': inv.place_of_supply,
          Subtotal: Number(inv.subtotal),
          Tax: Number(inv.tax_amount),
          'Grand Total': Number(inv.grand_total),
          'Advance Adjusted': Number(inv.advance_adjusted),
          'Direct Paid': Number(inv.amount_paid),
          'Balance Due': getInvoiceBalanceDue(inv),
        })),
      },
      {
        name: 'Site Expenses',
        rows: filteredExpenses.map((exp) => ({
          'Voucher #': exp.voucher_number,
          Date: exp.expense_date,
          Project: exp.project?.name || '',
          Payee: exp.payee_name,
          Category: exp.category,
          'Bill Ref': exp.invoice_ref || '',
          'GST (INR)': Number(exp.gst_amount || 0),
          'Total Amount (INR)': Number(exp.amount),
          Attachment: exp.bill_file_name || '',
        })),
      },
    ])
  }

  return (
    <>
      <PageHeader
        title="Project Finance, GST Billing & Ledgers"
        description="Strict accounting separation between Client Advances (Liability) and Earned Revenue across project ledgers."
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportAllCsv}
            className="px-3 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportWorkbook}
            className="px-3 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            Excel (.xlsx)
          </button>
          {canManageFinancials && (
            <>
              <button
                type="button"
                onClick={() => setShowInvoiceModal(true)}
                className="px-3 py-2 text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 inline-flex items-center gap-1.5"
              >
                <Receipt className="h-3.5 w-3.5" />
                New GST Invoice
              </button>
              <button
                type="button"
                onClick={() => setShowExpenseModal(true)}
                className="px-3 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 inline-flex items-center gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                Site Expense
              </button>
              <button
                type="button"
                onClick={() => setShowPaymentModal(true)}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 inline-flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="h-3.5 w-3.5" />
                Client Payment
              </button>
            </>
          )}
        </div>
      </PageHeader>

      {migrationNotice && (
        <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{migrationNotice}</span>
        </div>
      )}

      {/* Accounting Separation Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-amber-200 p-4">
          <div className="flex items-center justify-between text-amber-800 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Client Advances (Liability)</span>
            <Scale className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold font-mono text-amber-900">
            ₹{aggregateMetrics.advanceLiability.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">Unbilled deposits held in trust</p>
        </div>

        <div className="bg-white rounded-xl border border-emerald-200 p-4">
          <div className="flex items-center justify-between text-emerald-800 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Earned Revenue</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold font-mono text-emerald-800">
            ₹{aggregateMetrics.earnedRevenue.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">
            Gross Cash In: ₹{aggregateMetrics.grossCash.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between text-gray-500 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Site Expenses</span>
            <TrendingDown className="h-4 w-4 text-rose-600" />
          </div>
          <div className="text-xl font-bold font-mono text-rose-600">
            ₹{aggregateMetrics.totalExpenses.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">{expenses.length} vouchers recorded</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between text-gray-500 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Billed Receivables</span>
            <Receipt className="h-4 w-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold font-mono text-blue-900">
            ₹{aggregateMetrics.billedReceivables.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">{invoices.length} GST tax invoices</p>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between text-gray-500 mb-1.5">
            <span className="text-[11px] uppercase font-semibold tracking-wider">Earned Net Margin</span>
            <CreditCard className="h-4 w-4 text-primary-900" />
          </div>
          <div className={`text-xl font-bold font-mono ${aggregateMetrics.earnedProfit >= 0 ? 'text-primary-950' : 'text-rose-600'}`}>
            ₹{aggregateMetrics.earnedProfit.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-gray-400 mt-1">Earned Revenue less Site Expenses</p>
        </div>
      </div>

      {effectiveError && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{effectiveError}</span>
        </div>
      )}

      {/* Tabs & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
        <div className="flex flex-wrap items-center gap-1 bg-gray-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('ledgers')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'ledgers' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Project Ledgers ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'payments' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Client Receipts ({payments.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'invoices' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            GST Invoices ({invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('expenses')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              activeTab === 'expenses' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Site Expenses ({expenses.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab !== 'ledgers' && (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search #, payee, client..."
                className="pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-xs"
              />
            </div>
          )}

          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            aria-label="Filter by project"
            className="py-1.5 px-3 border border-gray-300 rounded-lg text-xs bg-white"
          >
            <option value="all">{activeTab === 'ledgers' ? 'First Active Project' : 'All Projects'}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.project_code} — {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'ledgers' && (
        selectedLedgerProject ? (
          <ProjectFinanceLedger
            project={selectedLedgerProject}
            payments={payments}
            invoices={invoices}
            expenses={expenses}
            allocations={allocations}
            canManageFinancials={canManageFinancials}
            onReload={reload}
            onPrintInvoice={(inv) => setPreviewInvoice(inv)}
            onPrintPayment={(pay) => setPreviewPayment(pay)}
          />
        ) : (
          <div className="bg-white rounded-xl border border-gray-200">
            <EmptyState
              icon={Scale}
              title="No projects available"
              description="Create a construction project or convert a Won lead to maintain its separate financial ledger."
            />
          </div>
        )
      )}

      {activeTab === 'payments' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {filteredPayments.length === 0 && !loading ? (
            <EmptyState
              icon={CreditCard}
              title="No client payments found"
              description="Record client advance deposits, invoice settlements, or direct consultancy receipts."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-700">
                <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Receipt #</th>
                    <th className="py-2.5 px-3 font-semibold">Date</th>
                    <th className="py-2.5 px-3 font-semibold">Project & Client</th>
                    <th className="py-2.5 px-3 font-semibold">Accounting Type</th>
                    <th className="py-2.5 px-3 font-semibold">Mode</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Amount (₹)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredPayments.map((p) => {
                    const acctType = p.accounting_type ?? 'advance_deposit'
                    const unapplied = getUnappliedAdvanceAmount(p)
                    return (
                      <tr key={p.id} className="hover:bg-gray-50/50">
                        <td className="py-3 px-3 font-mono font-medium text-primary-950">
                          {p.receipt_number}
                          {p.transaction_ref && (
                            <div className="text-[10px] text-gray-400">Ref: {p.transaction_ref}</div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-gray-500">
                          {new Date(p.payment_date).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-gray-900">{p.project?.name || 'Project Site'}</div>
                          <div className="text-[11px] text-gray-500">{p.customer?.name || 'Client'}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              acctType === 'advance_deposit'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}
                          >
                            {acctType === 'advance_deposit'
                              ? 'Advance Liability'
                              : acctType === 'invoice_payment'
                              ? 'Invoice Payment'
                              : 'Direct Earned'}
                          </span>
                          {acctType === 'advance_deposit' && unapplied < Number(p.amount) && (
                            <div className="text-[10px] text-gray-500 mt-0.5">
                              Unapplied: ₹{unapplied.toLocaleString('en-IN')}
                            </div>
                          )}
                          {p.invoice && (
                            <div className="text-[10px] font-mono text-indigo-700 mt-0.5">
                              {p.invoice.invoice_number}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 capitalize text-gray-600">
                          {p.payment_method.replace(/_/g, ' ')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 text-sm">
                          +₹{Number(p.amount).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => setPreviewPayment(p)}
                            className="p-1 text-primary-700 hover:bg-primary-50 rounded inline-flex items-center gap-1 text-[11px] font-semibold"
                            title="Print payment receipt"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Receipt
                          </button>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ id: p.id, type: 'payment', title: p.receipt_number })}
                              className="p-1 text-gray-400 hover:text-red-600 rounded"
                              title="Delete receipt"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'invoices' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {filteredInvoices.length === 0 && !loading ? (
            <EmptyState
              icon={Receipt}
              title="No GST invoices issued"
              description="Issue milestone GST tax invoices to recognize Earned Revenue and settle Client Advance Liabilities."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-700">
                <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 border-b">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Invoice #</th>
                    <th className="py-2.5 px-3 font-semibold">Date</th>
                    <th className="py-2.5 px-3 font-semibold">Project & Client</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total (₹)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Settled / Adv.</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Balance Due</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredInvoices.map((inv) => {
                    const due = getInvoiceBalanceDue(inv)
                    const settled = Number(inv.advance_adjusted || 0) + Number(inv.amount_paid || 0)
                    return (
                      <tr key={inv.id} className="hover:bg-gray-50/50">
                        <td className="py-3 px-3 font-mono font-semibold text-gray-900">
                          {inv.invoice_number}
                          <div className="text-[10px] text-gray-400">{inv.place_of_supply}</div>
                        </td>
                        <td className="py-3 px-3 text-gray-500">
                          {new Date(inv.issue_date).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-gray-900">{inv.project?.name || 'Project'}</div>
                          <div className="text-[11px] text-gray-500">{inv.customer?.name || 'Client'}</div>
                        </td>
                        <td className="py-3 px-3">
                          {canManageFinancials && (inv.status === 'Draft' || inv.status === 'Issued') ? (
                            <select
                              value={inv.status}
                              onChange={async (e) => {
                                await updateInvoiceStatus(inv.id, e.target.value as Invoice['status'])
                                await reload()
                              }}
                              className="text-[11px] font-semibold rounded border border-gray-200 px-2 py-0.5 bg-white"
                            >
                              <option value="Draft">Draft</option>
                              <option value="Issued">Issued</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-800">
                              {inv.status}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-gray-900">
                          ₹{Number(inv.grand_total).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-700">
                          ₹{settled.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-primary-950">
                          ₹{due.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => setPreviewInvoice(inv)}
                            className="p-1 text-primary-700 hover:bg-primary-50 rounded inline-flex items-center gap-1 text-[11px] font-semibold"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            PDF
                          </button>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ id: inv.id, type: 'invoice', title: inv.invoice_number })}
                              className="p-1 text-gray-400 hover:text-red-600 rounded"
                              title="Delete invoice"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {filteredExpenses.length === 0 && !loading ? (
            <EmptyState
              icon={FileText}
              title="No site expenses found"
              description="Log material purchases, vendor bills, and contractor payouts with attachment receipts."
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
                    <th className="py-2.5 px-3 font-semibold">Bill / Category</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Amount (₹)</th>
                    {isSuperAdmin && <th className="py-2.5 px-3 font-semibold text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredExpenses.map((e) => (
                    <tr key={e.id} className="hover:bg-gray-50/50">
                      <td className="py-3 px-3 font-mono font-medium text-rose-700">
                        {e.voucher_number}
                        {e.invoice_ref && (
                          <div className="text-[10px] text-gray-400">Bill: {e.invoice_ref}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-500">
                        {new Date(e.expense_date).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-gray-900">{e.payee_name}</div>
                        {e.contractor && (
                          <div className="text-[10px] text-primary-800">Trade: {e.contractor.trade}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-gray-700">{e.project?.name || 'Project Site'}</td>
                      <td className="py-3 px-3 space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-700">
                          {EXPENSE_CATEGORIES.find((c) => c.value === e.category)?.label.split('&')[0] || e.category}
                        </span>
                        {e.bill_storage_path && (
                          <div>
                            <button
                              type="button"
                              onClick={() => handleOpenBillAttachment(e.bill_storage_path!)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline"
                            >
                              <Paperclip className="h-3 w-3" />
                              {e.bill_file_name || 'View Bill'}
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-rose-600 text-sm">
                        -₹{Number(e.amount).toLocaleString('en-IN')}
                      </td>
                      {isSuperAdmin && (
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                id: e.id,
                                type: 'expense',
                                title: e.voucher_number,
                                billPath: e.bill_storage_path,
                              })
                            }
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
          )}
        </div>
      )}

      {/* Payment Entry Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 my-6">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Record Client Payment</h3>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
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
                    const pid = e.target.value
                    setPProject(pid)
                    setPInvoiceId('')
                    const proj = projects.find((p) => p.id === pid)
                    if (proj && proj.customer_id) {
                      setPCustomer(proj.customer_id)
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                >
                  <option value="">Select a project...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.project_code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Accounting Classification *</label>
                <select
                  value={pAccountingType}
                  onChange={(e) => setPAccountingType(e.target.value as AccountingType)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                >
                  {ACCOUNTING_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-gray-500 mt-1">
                  {ACCOUNTING_TYPES.find((t) => t.value === pAccountingType)?.hint}
                </p>
              </div>

              {pAccountingType === 'invoice_payment' && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Linked GST Invoice *</label>
                  <select
                    required
                    value={pInvoiceId}
                    onChange={(e) => {
                      const iid = e.target.value
                      setPInvoiceId(iid)
                      const inv = openInvoicesForPaymentProject.find((i) => i.id === iid)
                      if (inv && !pAmount) {
                        setPAmount(String(getInvoiceBalanceDue(inv)))
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  >
                    <option value="">Select unpaid invoice...</option>
                    {openInvoicesForPaymentProject.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoice_number} — Balance Due: ₹{getInvoiceBalanceDue(inv).toLocaleString('en-IN')}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Payment Amount (₹ INR) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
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
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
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
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4 my-6">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-gray-900">Record Site Expenditure</h3>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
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
                    <option key={p.id} value={p.id}>
                      {p.project_code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={eAmount}
                    onChange={(e) => setEAmount(e.target.value)}
                    placeholder="45000"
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
                  <label className="block text-xs font-medium text-gray-700 mb-1">Mode</label>
                  <select
                    value={eMethod}
                    onChange={(e) => setEMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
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
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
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
                  <label className="block text-xs font-medium text-gray-700 mb-1">GST Paid (₹ Optional)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={eGstAmount}
                    onChange={(e) => setEGstAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Vendor GSTIN</label>
                  <input
                    type="text"
                    value={eVendorGstin}
                    onChange={(e) => setEVendorGstin(e.target.value.toUpperCase())}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono"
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
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.trade})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Bill / Challan Attachment (PDF, JPG, PNG, WEBP up to 5MB)
                </label>
                <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg text-xs text-gray-600 hover:bg-gray-50 cursor-pointer">
                  <Upload className="h-4 w-4 text-gray-400 shrink-0" />
                  <span className="truncate">
                    {eBillFile ? eBillFile.name : 'Choose bill scan or photo...'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    onChange={(e) => setEBillFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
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

      {/* GST Invoice Creation Modal */}
      {showInvoiceModal && (
        <InvoiceFormModal
          key={selectedProjectId}
          open={showInvoiceModal}
          projects={projects}
          defaultProjectId={selectedProjectId}
          onClose={() => setShowInvoiceModal(false)}
          onCreated={reload}
        />
      )}

      {/* Printable Document Preview Modal */}
      <FinanceDocumentModal
        invoice={previewInvoice}
        payment={previewPayment}
        onClose={() => {
          setPreviewInvoice(null)
          setPreviewPayment(null)
        }}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${
          deleteTarget?.type === 'payment'
            ? 'Payment Receipt'
            : deleteTarget?.type === 'invoice'
            ? 'GST Invoice'
            : 'Expense Voucher'
        }`}
        message={`Are you sure you want to delete ${deleteTarget?.title}? This action will permanently adjust financial ledgers.`}
        confirmLabel="Confirm Delete"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
