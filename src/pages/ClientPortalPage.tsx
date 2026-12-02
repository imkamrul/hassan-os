import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Building2,
  LogOut,
  CheckCircle2,
  Clock,
  FileText,
  Receipt,
  Camera,
  ExternalLink,
  Printer,
  AlertCircle,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { FinanceDocumentModal } from '../components/FinanceDocumentModal'
import {
  fetchClientPortalSnapshot,
  getVaultDocumentSignedUrl,
  type ClientPortalSnapshot,
} from '../services/orgService'
import { getSitePhotoSignedUrl } from '../services/siteReportService'
import { submitPublicMarketplaceLead } from '../services/marketplaceService'
import { formatWorkflowLabel } from '../types/project'
import type { Invoice, Payment } from '../types/payment'
import { getInvoiceBalanceDue } from '../lib/financeAccounting'

function formatInr(n: number): string {
  return `₹${Number(n || 0).toLocaleString('en-IN')}`
}

export function ClientPortalPage() {
  const { profile, user, signOut } = useAuth()
  const [snapshot, setSnapshot] = useState<ClientPortalSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedProjectId, setSelectedProjectId] = useState<string>('')
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null)
  const [previewPayment, setPreviewPayment] = useState<Payment | null>(null)
  const [crossSellStatus, setCrossSellStatus] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    const res = await fetchClientPortalSnapshot()
    if (res.data) {
      setSnapshot(res.data)
      if (res.data.projects.length > 0 && !selectedProjectId) {
        setSelectedProjectId(res.data.projects[0].id)
      }
    }
    setError(res.error)
    setLoading(false)
  }, [selectedProjectId])

  useEffect(() => {
    let cancelled = false
    fetchClientPortalSnapshot().then((res) => {
      if (cancelled) return
      if (res.data) {
        setSnapshot(res.data)
        if (res.data.projects.length > 0) {
          setSelectedProjectId(res.data.projects[0].id)
        }
      }
      setError(res.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const projects = useMemo(() => snapshot?.projects || [], [snapshot?.projects])
  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || projects[0] || null,
    [projects, selectedProjectId]
  )

  const milestones = useMemo(
    () =>
      (snapshot?.milestones || []).filter((m) =>
        activeProject ? m.project_id === activeProject.id : true
      ),
    [snapshot?.milestones, activeProject]
  )

  const documents = useMemo(
    () =>
      (snapshot?.documents || []).filter((d) =>
        activeProject ? d.project_id === activeProject.id || d.project_id === null : true
      ),
    [snapshot?.documents, activeProject]
  )

  const invoices = useMemo(
    () =>
      (snapshot?.invoices || []).filter((i) =>
        activeProject ? i.project_id === activeProject.id : true
      ),
    [snapshot?.invoices, activeProject]
  )

  const payments = useMemo(
    () =>
      (snapshot?.payments || []).filter((p) =>
        activeProject ? p.project_id === activeProject.id : true
      ),
    [snapshot?.payments, activeProject]
  )

  const siteReports = useMemo(
    () =>
      (snapshot?.siteReports || []).filter((r) =>
        activeProject ? r.project_id === activeProject.id : true
      ),
    [snapshot?.siteReports, activeProject]
  )

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
  const totalInvoiced = invoices.reduce((sum, i) => sum + Number(i.grand_total || 0), 0)
  const totalBalanceDue = invoices.reduce((sum, i) => sum + getInvoiceBalanceDue(i), 0)

  async function openVaultFile(path: string) {
    const res = await getVaultDocumentSignedUrl(path)
    if (res.data) window.open(res.data, '_blank', 'noopener,noreferrer')
    else if (res.error) setError(res.error)
  }

  async function openSitePhoto(path: string) {
    const res = await getSitePhotoSignedUrl(path)
    if (res.data) window.open(res.data, '_blank', 'noopener,noreferrer')
    else if (res.error) setError(res.error)
  }

  return (
    <div className="min-h-screen bg-surface">
      {/* Client Portal Top Header */}
      <header className="bg-primary-950 text-white px-4 sm:px-8 h-16 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-white/10 rounded-lg">
            <Building2 className="h-5 w-5 text-primary-300" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold tracking-tight">Hassan Construction · Client Portal</h1>
            <p className="text-[11px] text-primary-300">
              {snapshot?.customer?.name || profile?.full_name || user?.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => signOut()}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-gray-500">Loading your project workspace...</div>
        ) : !snapshot?.customer || projects.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-3">
            <Building2 className="h-10 w-10 text-primary-700 mx-auto" />
            <h2 className="text-lg font-bold text-gray-900">Your Portal Account is Ready</h2>
            <p className="text-xs text-gray-600 max-w-md mx-auto">
              Once the Hassan Construction team links your account to your customer profile, your live site milestones, drawings, invoices, and progress photos will appear here.
            </p>
            <button
              type="button"
              onClick={reload}
              className="px-4 py-2 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900"
            >
              Refresh Status
            </button>
          </div>
        ) : (
          <>
            {/* Project Switcher */}
            {projects.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProjectId(p.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold border ${
                      activeProject?.id === p.id
                        ? 'bg-primary-950 text-white border-primary-950'
                        : 'bg-white text-gray-700 border-gray-300'
                    }`}
                  >
                    {p.project_code} — {p.name}
                  </button>
                ))}
              </div>
            )}

            {/* Project Summary & Payment Overview */}
            {activeProject && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-bold bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                        {activeProject.project_code}
                      </span>
                      <h2 className="text-xl font-bold text-gray-900 mt-1">{activeProject.name}</h2>
                      <p className="text-xs text-gray-500">{activeProject.site_address}</p>
                    </div>
                    <div className="text-right">
                      <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800">
                        {activeProject.status}
                      </span>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {formatWorkflowLabel(activeProject.service_workflow)}
                      </p>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs text-gray-600 mb-1">
                      <span>Stage Progress</span>
                      <span className="font-bold">{activeProject.progress_pct ?? 0}%</span>
                    </div>
                    <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${activeProject.progress_pct ?? 0}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-2 text-xs">
                  <h3 className="text-xs uppercase font-bold tracking-wider text-gray-500">Account Statement</h3>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-600">Total Paid / Deposits</span>
                    <span className="font-mono font-bold text-emerald-700">{formatInr(totalPaid)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-gray-100">
                    <span className="text-gray-600">Billed Invoices</span>
                    <span className="font-mono font-semibold text-gray-900">{formatInr(totalInvoiced)}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-gray-800 font-semibold">Current Balance Due</span>
                    <span className="font-mono font-bold text-primary-950">{formatInr(totalBalanceDue)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Milestones & Shared Documents */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Construction Milestones ({milestones.length})
                </h3>
                {milestones.length === 0 ? (
                  <p className="text-xs text-gray-400">Milestone stages will appear here shortly.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {milestones.map((m) => (
                      <div key={m.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-semibold text-gray-900">
                            {m.sequence_order}. {m.title}
                          </span>
                          <div className="text-[11px] text-gray-500 flex items-center gap-2 mt-0.5">
                            <Clock className="h-3 w-3" />
                            Target: {m.due_date ? new Date(m.due_date).toLocaleDateString('en-IN') : 'TBD'}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            m.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : m.status === 'In Progress'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {m.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-indigo-700" />
                  Shared Drawings & Documents ({documents.length})
                </h3>
                {documents.length === 0 ? (
                  <p className="text-xs text-gray-400">No client-shared documents in your vault yet.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {documents.map((doc) => (
                      <div key={doc.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900 truncate">
                            {doc.title} <span className="text-gray-400 font-mono">(v{doc.version_number})</span>
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {doc.folder_category} · {doc.financial_year}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openVaultFile(doc.storage_path)}
                          className="px-2.5 py-1 rounded bg-indigo-50 text-indigo-800 font-semibold hover:bg-indigo-100 inline-flex items-center gap-1 shrink-0"
                        >
                          <ExternalLink className="h-3 w-3" />
                          View
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Invoices & Receipts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-primary-700" />
                  GST Tax Invoices ({invoices.length})
                </h3>
                {invoices.length === 0 ? (
                  <p className="text-xs text-gray-400">No tax invoices issued yet.</p>
                ) : (
                  <div className="divide-y divide-gray-100 text-xs">
                    {invoices.map((inv) => (
                      <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-gray-900">{inv.invoice_number}</span>
                          <span className="ml-2 text-gray-500">
                            {new Date(inv.issue_date).toLocaleDateString('en-IN')}
                          </span>
                          <div className="text-[11px] text-gray-500">
                            Total: {formatInr(inv.grand_total)} · Due: {formatInr(getInvoiceBalanceDue(inv))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(inv)}
                          className="inline-flex items-center gap-1 text-primary-700 font-semibold hover:underline"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          PDF
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-gray-900">Payment Receipts ({payments.length})</h3>
                {payments.length === 0 ? (
                  <p className="text-xs text-gray-400">No payment receipts logged yet.</p>
                ) : (
                  <div className="divide-y divide-gray-100 text-xs">
                    {payments.map((pay) => (
                      <div key={pay.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-emerald-800">{pay.receipt_number}</span>
                          <span className="ml-2 text-gray-500">
                            {new Date(pay.payment_date).toLocaleDateString('en-IN')}
                          </span>
                          <div className="text-[11px] text-gray-500">Amount: {formatInr(pay.amount)}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewPayment(pay)}
                          className="inline-flex items-center gap-1 text-primary-700 font-semibold hover:underline"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Receipt
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Site Progress Updates & Photos */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Camera className="h-4 w-4 text-primary-700" />
                Recent Site Progress Logs ({siteReports.length})
              </h3>
              {siteReports.length === 0 ? (
                <p className="text-xs text-gray-400">Daily site progress updates will appear here as work progresses.</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {siteReports.map((rep) => (
                    <div key={rep.id} className="py-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-gray-900">
                          {new Date(rep.report_date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 font-medium">
                          {rep.weather}
                        </span>
                      </div>
                      <p className="text-sm text-gray-800">{rep.work_done}</p>
                      {Array.isArray(rep.photo_paths) && rep.photo_paths.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {rep.photo_paths.map((photo, idx) => (
                            <button
                              key={`${photo.path}-${idx}`}
                              type="button"
                              onClick={() => openSitePhoto(photo.path)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold inline-flex items-center gap-1"
                            >
                              <Camera className="h-3 w-3" />
                              Site Photo #{idx + 1}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Ecosystem Cross-Sell Card */}
            <div className="bg-gradient-to-r from-primary-950 to-indigo-900 text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold">
                  Need interior work, boundary wall, or a new plot investment?
                </h3>
                <p className="text-xs text-primary-200 mt-1">
                  Request a priority consultation with Hassan Construction &amp; Real Estate.
                </p>
                {crossSellStatus && (
                  <p className="text-xs text-emerald-300 font-semibold mt-2">{crossSellStatus}</p>
                )}
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await submitPublicMarketplaceLead({
                    lead_type: 'construction_project',
                    name: snapshot.customer?.name || profile?.full_name || 'Portal Client',
                    phone: snapshot.customer?.phone || profile?.phone || '9999999999',
                    email: snapshot.customer?.email || user?.email || null,
                    service_or_trade: 'Client Priority Consultation',
                    message: `Requested from Client Portal (${activeProject?.project_code || 'General'})`,
                  })
                  if (res.data) {
                    setCrossSellStatus('Priority consultation request sent! Our team will call you shortly.')
                  } else if (res.error) {
                    setError(res.error)
                  }
                }}
                className="px-4 py-2.5 bg-white text-primary-950 rounded-xl text-xs font-bold hover:bg-primary-50 shrink-0"
              >
                Request Priority Consultation
              </button>
            </div>
          </>
        )}
      </main>

      <FinanceDocumentModal
        invoice={previewInvoice}
        payment={previewPayment}
        onClose={() => {
          setPreviewInvoice(null)
          setPreviewPayment(null)
        }}
      />
    </div>
  )
}
