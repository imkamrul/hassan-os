import { useState, useMemo, useEffect } from 'react'
import {
  UserPlus, Search, Filter, Eye, Edit, Trash2,
  Phone, Calendar, Loader2, AlertCircle, ChevronDown, CheckCircle2,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { LeadForm } from '../components/LeadForm'
import { LeadDetail } from '../components/LeadDetail'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useLeads, useLeadMutations } from '../hooks/useLeads'
import { LEAD_STATUSES } from '../types/lead'
import { isSupabaseConfigured } from '../lib/supabase'
import { getCustomerBySourceLeadId } from '../services/customerService'
import { convertLeadToClientAndProject } from '../services/leadService'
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

  // Check if selected lead was converted
  useEffect(() => {
    if (selectedLead && view === 'detail') {
      getCustomerBySourceLeadId(selectedLead.id).then((cust) => {
        setIsConverted(Boolean(cust))
      })
    }
  }, [selectedLead, view])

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
          converted_customer_id: res.data?.customer_id,
          converted_project_id: res.data?.project_id,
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
          onEdit={() => openEdit()}
          onDelete={() => setDeleteTarget(selectedLead)}
          onBack={goToList}
          onConvert={() => setConvertTarget(selectedLead)}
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
            <option value="All">All Statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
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
      {!loading && leads.length === 0 && !error && (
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
      {!loading && leads.length > 0 && (
        <div className="space-y-3">
          {leads.map((lead) => (
            <div
              key={lead.id}
              className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 hover:shadow-sm transition-shadow"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                {/* Lead info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-base font-semibold text-gray-900 truncate">{lead.name}</h3>
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold ${statusBadgeColor(lead.status)}`}>
                      {lead.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" /> {lead.phone}
                    </span>
                    <span className="text-xs text-gray-400">{lead.service_required}</span>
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
