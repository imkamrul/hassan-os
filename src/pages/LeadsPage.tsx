import { useState, useMemo, useEffect } from 'react'
import {
  UserPlus, Search, Filter, Eye, Edit, Trash2,
  Phone, Calendar, Loader2, AlertCircle, ChevronDown, CheckCircle2,
  XCircle, AlertTriangle
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { LeadForm } from '../components/LeadForm'
import { LeadDetail } from '../components/LeadDetail'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useLeads, useLeadMutations } from '../hooks/useLeads'
import { LEAD_STATUSES, LOSS_REASONS, classifyLeadService } from '../types/lead'
import { isSupabaseConfigured } from '../lib/supabase'
import { getCustomerBySourceLeadId } from '../services/customerService'
import { convertLeadToClientAndProject } from '../services/leadService'
import { useActiveTeamDirectory } from '../hooks/useProjectWork'
import type { Lead, LeadInsert, LeadUpdate } from '../types/lead'

type View = 'list' | 'add' | 'edit' | 'detail'

function statusBadgeColor(status: string): string {
  switch (status) {
    case 'Won': return 'bg-emerald-100 text-emerald-700'
    case 'Lost': return 'bg-red-100 text-red-700'
    case 'New Enquiry': return 'bg-blue-100 text-blue-700'
    case 'Contacted': return 'bg-sky-100 text-sky-700'
    case 'Qualified': return 'bg-indigo-100 text-indigo-700'
    case 'Consultation/Site Visit': return 'bg-violet-100 text-violet-700'
    case 'Estimation': return 'bg-purple-100 text-purple-700'
    case 'Quotation Sent': return 'bg-amber-100 text-amber-700'
    case 'Negotiation': return 'bg-orange-100 text-orange-700'
    default: return 'bg-gray-100 text-gray-700'
  }
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function isOverdue(d: string | null): boolean {
  if (!d) return false
  return new Date(d) < new Date(new Date().toDateString())
}

export function LeadsPage() {
  // View state
  const [view, setView] = useState<View>('list')
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null)
  const [convertTarget, setConvertTarget] = useState<Lead | null>(null)
  const [lostTarget, setLostTarget] = useState<Lead | null>(null)
  const [reopenTarget, setReopenTarget] = useState<Lead | null>(null)
  const [lossCategory, setLossCategory] = useState<string>(LOSS_REASONS[0])
  const [lossExplanation, setLossExplanation] = useState('')
  const [isConverted, setIsConverted] = useState(false)
  const [converting, setConverting] = useState(false)
  const [convertSuccessMsg, setConvertSuccessMsg] = useState<string | null>(null)

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [debouncedSearch, setDebouncedSearch] = useState('')

  // Debounce search
  const searchTimeout = useMemo(() => {
    return (value: string) => {
      const id = setTimeout(() => setDebouncedSearch(value), 300)
      return () => clearTimeout(id)
    }
  }, [])

  function handleSearchChange(value: string) {
    setSearch(value)
    searchTimeout(value)
  }

  // Data
  const { leads, loading, error, reload } = useLeads({
    search: debouncedSearch,
    status: statusFilter,
  })
  const { create, update, remove, saving, error: mutationError, clearError } = useLeadMutations()
  const { staff: activeStaff } = useActiveTeamDirectory()

  const staffNameById = useMemo(() => {
    const map: Record<string, string> = {}
    for (const s of activeStaff) {
      map[s.id] = s.full_name
    }
    return map
  }, [activeStaff])

  // Check if selected lead was converted
  useEffect(() => {
    if (selectedLead && view === 'detail') {
      getCustomerBySourceLeadId(selectedLead.id).then((cust) => {
        setIsConverted(Boolean(cust))
      })
    }
  }, [selectedLead, view])

  const wonLeadsCount = useMemo(() => leads.filter(l => l.status === 'Won').length, [leads])
  const lostLeadsCount = useMemo(() => leads.filter(l => l.status === 'Lost').length, [leads])
  const openLeadsCount = useMemo(() => leads.filter(l => l.status !== 'Won' && l.status !== 'Lost').length, [leads])
  const closedLeadsCount = wonLeadsCount + lostLeadsCount
  const conversionRate = closedLeadsCount > 0 ? Math.round((wonLeadsCount / closedLeadsCount) * 100) : 0

  const filteredLeads = useMemo(() => {
    if (statusFilter === 'All') return leads
    if (statusFilter === 'Open') return leads.filter(l => l.status !== 'Won' && l.status !== 'Lost')
    return leads.filter(l => l.status === statusFilter)
  }, [leads, statusFilter])

  // Handlers
  async function handleSave(data: LeadInsert | LeadUpdate): Promise<boolean> {
    if (view === 'add') {
      const result = await create(data as LeadInsert)
      if (result) {
        setView('list')
        reload()
        return true
      }
      return false
    } else if (view === 'edit' && selectedLead) {
      const result = await update(selectedLead.id, data as LeadUpdate)
      if (result) {
        setSelectedLead(result)
        setView('detail')
        reload()
        return true
      }
      return false
    }
    return false
  }

  async function handleConvertConfirm() {
    if (!convertTarget) return
    setConverting(true)
    const res = await convertLeadToClientAndProject(convertTarget.id)
    setConverting(false)
    setConvertTarget(null)
    if (res.error) {
      alert(res.error)
    } else {
      setIsConverted(true)
      setConvertSuccessMsg(`Lead "${convertTarget.name}" successfully converted to Client and Construction Project! Status marked as Won.`)
      // Reload leads so updated Won status reflects
      reload()
      if (selectedLead && selectedLead.id === convertTarget.id) {
        setSelectedLead({
          ...selectedLead,
          status: 'Won',
          won_date: new Date().toISOString().split('T')[0],
          lost_date: null,
          loss_reason: null,
          converted_customer_id: res.data?.customer_id,
          converted_project_id: res.data?.project_id,
        })
      }
    }
  }

  async function handleMarkLostConfirm() {
    if (!lostTarget) return
    const combinedReason = lossCategory === 'Other' && lossExplanation.trim()
      ? `Other: ${lossExplanation.trim()}`
      : lossExplanation.trim()
      ? `${lossCategory} - ${lossExplanation.trim()}`
      : lossCategory

    const today = new Date().toISOString().split('T')[0]
    const updated = await update(lostTarget.id, {
      status: 'Lost',
      loss_reason: combinedReason,
      lost_date: today,
    })

    if (updated) {
      setLostTarget(null)
      setLossExplanation('')
      reload()
      if (selectedLead && selectedLead.id === lostTarget.id) {
        setSelectedLead({
          ...selectedLead,
          status: 'Lost',
          loss_reason: combinedReason,
          lost_date: today,
        })
      }
    }
  }

  async function handleReopenConfirm() {
    if (!reopenTarget) return
    const updated = await update(reopenTarget.id, {
      status: 'Contacted',
      loss_reason: null,
      lost_date: null,
    })

    if (updated) {
      setReopenTarget(null)
      reload()
      if (selectedLead && selectedLead.id === reopenTarget.id) {
        setSelectedLead({
          ...selectedLead,
          status: 'Contacted',
          loss_reason: null,
          lost_date: null,
        })
      }
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    const success = await remove(deleteTarget.id)
    if (success) {
      setDeleteTarget(null)
      if (view === 'detail') setView('list')
      reload()
    }
  }

  function openDetail(lead: Lead) {
    setSelectedLead(lead)
    setView('detail')
    clearError()
  }

  function openEdit(lead?: Lead) {
    if (lead) setSelectedLead(lead)
    setView('edit')
    clearError()
  }

  function openAdd() {
    setSelectedLead(null)
    setView('add')
    clearError()
  }

  function goToList() {
    setView('list')
    setSelectedLead(null)
    clearError()
  }

  // -----------------------------------------------------------
  // Render: Add Lead form
  // -----------------------------------------------------------
  if (view === 'add') {
    return (
      <>
        <PageHeader title="Add New Lead" description="Enter the details of a new potential client." />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <LeadForm
            onSave={handleSave}
            onCancel={goToList}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  // -----------------------------------------------------------
  // Render: Edit Lead form
  // -----------------------------------------------------------
  if (view === 'edit' && selectedLead) {
    return (
      <>
        <PageHeader title="Edit Lead" description={`Editing: ${selectedLead.name}`} />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <LeadForm
            lead={selectedLead}
            onSave={handleSave}
            onCancel={() => setView('detail')}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  // -----------------------------------------------------------
  // Render: Lead Detail view
  // -----------------------------------------------------------
  if (view === 'detail' && selectedLead) {
    return (
      <>
        {convertSuccessMsg && (
          <div className="flex items-start gap-2 p-4 mb-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{convertSuccessMsg}</span>
          </div>
        )}

        <LeadDetail
          lead={selectedLead}
          assignedStaffName={selectedLead.assigned_to ? staffNameById[selectedLead.assigned_to] : null}
          onEdit={() => openEdit()}
          onDelete={() => setDeleteTarget(selectedLead)}
          onBack={goToList}
          onConvert={() => setConvertTarget(selectedLead)}
          onMarkLost={() => {
            setLostTarget(selectedLead)
            setLossCategory(LOSS_REASONS[0])
            setLossExplanation('')
          }}
          onReopen={() => setReopenTarget(selectedLead)}
          isConverted={isConverted}
          converting={converting}
          deleting={saving}
          convertedCustomerId={selectedLead.converted_customer_id}
          convertedProjectId={selectedLead.converted_project_id}
        />
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Lead"
          message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
          confirmLabel="Delete"
          destructive
          loading={saving}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
        <ConfirmDialog
          open={Boolean(convertTarget)}
          title="Convert Lead to Client & Project"
          message={`Are you sure you want to convert "${convertTarget?.name}" to an official Client and create their Construction Project? This action is verified by the received payment or signed agreement.`}
          confirmLabel="Convert to Client & Project"
          loading={converting}
          onConfirm={handleConvertConfirm}
          onCancel={() => setConvertTarget(null)}
        />
        <ConfirmDialog
          open={Boolean(reopenTarget)}
          title="Reopen Lead"
          message={`Are you sure you want to reopen "${reopenTarget?.name}" back to an active lead? Loss reasons will be cleared.`}
          confirmLabel="Reopen Lead"
          loading={saving}
          onConfirm={handleReopenConfirm}
          onCancel={() => setReopenTarget(null)}
        />

        {/* Modal for Marking as Lost */}
        {lostTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-md overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 bg-red-50/50">
                <h3 className="text-base font-bold text-red-900 flex items-center gap-2">
                  <XCircle className="h-5 w-5 text-red-600" />
                  Mark Lead as Lost
                </h3>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-sm text-gray-700">
                  Marking <span className="font-semibold">{lostTarget.name}</span> as lost will conclude this pipeline. Please select a reason for CRM reporting:
                </p>

                {lostTarget.status === 'Won' && (
                  <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>Warning: This lead was previously marked Won. Marking as Lost will preserve the existing client/project records but update this pipeline status.</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Loss Reason Category *
                  </label>
                  <select
                    value={lossCategory}
                    onChange={(e) => setLossCategory(e.target.value)}
                    className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-red-500"
                  >
                    {LOSS_REASONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Specific Details / Competitor Info
                  </label>
                  <textarea
                    rows={2}
                    value={lossExplanation}
                    onChange={(e) => setLossExplanation(e.target.value)}
                    placeholder="e.g. Client budget ₹25L, another builder quoted ₹22L..."
                    className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:ring-2 focus:ring-red-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => setLostTarget(null)}
                    className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleMarkLostConfirm}
                    disabled={saving}
                    className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {saving ? 'Updating...' : 'Confirm Lost'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </>
    )
  }

  // -----------------------------------------------------------
  // Render: Lead list (default)
  // -----------------------------------------------------------
  return (
    <>
      <PageHeader
        title="Leads"
        description="Track and manage potential clients for your construction projects."
      >
        <button
          onClick={openAdd}
          disabled={!isSupabaseConfigured}
          className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          title={!isSupabaseConfigured ? 'Connect Supabase first' : 'Add a new lead'}
        >
          <UserPlus className="h-4 w-4" />
          Add Lead
        </button>
      </PageHeader>

      {/* Conversion & Pipeline Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div className="bg-white p-3.5 rounded-xl border border-gray-200">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Open Leads</div>
          <div className="text-xl font-bold text-blue-700 mt-1">{openLeadsCount}</div>
          <div className="text-[11px] text-gray-500 mt-0.5">Actively in pipeline</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-gray-200">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Won Leads</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{wonLeadsCount}</div>
          <div className="text-[11px] text-gray-500 mt-0.5">Converted to clients</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-gray-200">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Lost Leads</div>
          <div className="text-xl font-bold text-red-700 mt-1">{lostLeadsCount}</div>
          <div className="text-[11px] text-gray-500 mt-0.5">Did not convert</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-gray-200">
          <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Conversion Rate</div>
          <div className="text-xl font-bold text-primary-950 mt-1">{conversionRate}%</div>
          <div className="text-[11px] text-gray-500 mt-0.5">Won / (Won + Lost)</div>
        </div>
      </div>

      {/* Search & Filter bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search by name, phone, email, or address..."
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm bg-white appearance-none focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 cursor-pointer"
          >
            <option value="All">All Leads ({leads.length})</option>
            <option value="Open">Open / In Progress ({openLeadsCount})</option>
            <option value="Won">Won ({wonLeadsCount})</option>
            <option value="Lost">Lost ({lostLeadsCount})</option>
            <optgroup label="Specific Pipeline Stages">
              {LEAD_STATUSES.filter(s => s !== 'Won' && s !== 'Lost').map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </optgroup>
          </select>
          <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-start gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 text-primary-600 animate-spin" />
          <span className="ml-2 text-sm text-gray-500">Loading leads...</span>
        </div>
      )}

      {/* Empty state */}
      {!loading && filteredLeads.length === 0 && !error && (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={UserPlus}
            title={debouncedSearch || statusFilter !== 'All' ? 'No leads match your filters' : 'No leads yet'}
            description={
              debouncedSearch || statusFilter !== 'All'
                ? 'Try adjusting your search or filter to find what you\'re looking for.'
                : isSupabaseConfigured
                  ? 'Click "Add Lead" to create your first lead and start tracking potential clients.'
                  : 'Connect your Supabase database to start managing leads.'
            }
          />
        </div>
      )}

      {/* Lead cards */}
      {!loading && filteredLeads.length > 0 && (
        <div className="space-y-3">
          {filteredLeads.map((lead) => (
            <div
              key={lead.id}
              className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 hover:shadow-sm transition-shadow"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Lead info */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h3 className="text-base font-semibold text-gray-900 truncate">{lead.name}</h3>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold ${statusBadgeColor(lead.status)}`}>
                      {lead.status}
                    </span>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                      {lead.service_category || classifyLeadService(lead.services_required ?? [lead.service_required], lead.service_other)}
                    </span>
                    {lead.assigned_to && staffNameById[lead.assigned_to] && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-700">
                        Owner: {staffNameById[lead.assigned_to]}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" /> {lead.phone}
                    </span>
                    <span className="text-xs text-gray-600 font-medium">
                      {lead.services_required && lead.services_required.length > 0
                        ? lead.services_required.join(', ')
                        : lead.service_required}
                    </span>
                    {lead.agreed_contract_value != null && (
                      <span className="text-xs font-semibold font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                        Contract: ₹{lead.agreed_contract_value.toLocaleString('en-IN')}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">via {lead.lead_source}</span>
                    {lead.follow_up_date && (
                      <span className={`inline-flex items-center gap-1 text-xs ${
                        isOverdue(lead.follow_up_date) ? 'text-red-600 font-medium' : 'text-gray-400'
                      }`}>
                        <Calendar className="h-3.5 w-3.5" />
                        Follow-up: {formatDate(lead.follow_up_date)}
                        {isOverdue(lead.follow_up_date) && ' (overdue)'}
                      </span>
                    )}
                    {lead.status === 'Lost' && lead.loss_reason && (
                      <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-100">
                        Reason: {lead.loss_reason}
                      </span>
                    )}
                    {lead.status === 'Won' && lead.won_date && (
                      <span className="text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                        Won: {formatDate(lead.won_date)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => openDetail(lead)}
                    className="p-2 rounded-lg text-gray-400 hover:text-primary-700 hover:bg-primary-50 transition-colors"
                    title="View details"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => openEdit(lead)}
                    className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                    title="Edit lead"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(lead)}
                    className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Delete lead"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {/* Count footer */}
          <p className="text-xs text-gray-400 text-right pt-1">
            Showing {leads.length} lead{leads.length !== 1 ? 's' : ''}
            {statusFilter !== 'All' && ` with status "${statusFilter}"`}
          </p>
        </div>
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget) && view === 'list'}
        title="Delete Lead"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
