import { useState, useEffect } from 'react'
import {
  Phone, Mail, MapPin, ArrowLeft, Edit, Trash2, Calendar, Link2, FolderKanban, Plus,
  MessageCircle, Tag, UserCheck, Compass, ShieldCheck,
} from 'lucide-react'
import type { Customer, RelationshipStatus } from '../types/customer'
import type { Profile } from '../types/profile'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useProjects } from '../hooks/useProjects'
import { fetchApprovedClientUsers, linkCustomerPortalUser } from '../services/orgService'

const STATUS_BADGE_MAP: Record<RelationshipStatus, string> = {
  Active: 'bg-emerald-100 text-emerald-800',
  'Previous Client': 'bg-slate-100 text-slate-700',
  Prospective: 'bg-amber-100 text-amber-800',
  Inactive: 'bg-red-100 text-red-700',
}

interface CustomerDetailProps {
  customer: Customer
  onEdit: () => void
  onDelete: () => void
  onBack: () => void
  deleting: boolean
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-IN', {
    year: 'numeric', month: 'short', day: 'numeric',
  })
}

function formatCurrency(n: number) {
  return `₹${n.toLocaleString('en-IN')}`
}

export function CustomerDetail({ customer, onEdit, onDelete, onBack, deleting }: CustomerDetailProps) {
  const { isSuperAdmin, role } = useAuth()
  const canLinkPortal = isSuperAdmin || role === 'operations_manager'
  const { projects, loading: projectsLoading } = useProjects({ customerId: customer.id })

  const [portalUsers, setPortalUsers] = useState<Profile[]>([])
  const [selectedPortalUserId, setSelectedPortalUserId] = useState(customer.portal_user_id || '')
  const [portalBusy, setPortalBusy] = useState(false)
  const [portalMessage, setPortalMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!canLinkPortal) return
    let cancelled = false
    fetchApprovedClientUsers().then((res) => {
      if (!cancelled && res.data) setPortalUsers(res.data)
    })
    return () => {
      cancelled = true
    }
  }, [canLinkPortal])

  async function handleSavePortalLink() {
    setPortalBusy(true)
    setPortalMessage(null)
    const res = await linkCustomerPortalUser(customer.id, selectedPortalUserId || null)
    setPortalBusy(false)
    if (res.data) {
      setPortalMessage(selectedPortalUserId ? 'Client Portal access linked.' : 'Portal link removed.')
    } else if (res.error) {
      setPortalMessage(res.error)
    }
  }
  const status: RelationshipStatus = customer.relationship_status ?? 'Active'
  const statusClass = STATUS_BADGE_MAP[status] ?? STATUS_BADGE_MAP.Active
  const waDigits = customer.whatsapp?.replace(/\D/g, '') ?? ''
  const waNumber = waDigits.length === 10 ? `91${waDigits}` : waDigits

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5 text-gray-600" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">{customer.name}</h1>
              {customer.contact_id && (
                <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                  {customer.contact_id}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusClass}`}>
                {status === 'Active' ? 'Active Client' : status}
              </span>
              {customer.client_category && (
                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">
                  {customer.client_category}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-1.5"
          >
            <Edit className="h-4 w-4" />
            Edit
          </button>
          <button
            onClick={onDelete}
            disabled={deleting}
            className="px-3 py-2 text-sm font-medium text-red-700 bg-white border border-red-300 rounded-lg hover:bg-red-50 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Contact Info */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Contact Details</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <Phone className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Primary Phone</dt>
                <dd className="text-sm font-medium text-gray-900">{customer.phone}</dd>
                {customer.alt_phone && (
                  <dd className="text-xs text-gray-500 mt-0.5">Alt: {customer.alt_phone}</dd>
                )}
              </div>
            </div>
            {customer.whatsapp && (
              <div className="flex items-start gap-3">
                <MessageCircle className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">WhatsApp</dt>
                  <dd className="text-sm font-medium text-gray-900">
                    {waNumber ? (
                      <a
                        href={`https://wa.me/${waNumber}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-700 hover:underline"
                      >
                        {customer.whatsapp}
                      </a>
                    ) : (
                      customer.whatsapp
                    )}
                  </dd>
                </div>
              </div>
            )}
            <div className="flex items-start gap-3">
              <Mail className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Email</dt>
                <dd className="text-sm text-gray-900">{customer.email || '—'}</dd>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Address & Location</dt>
                <dd className="text-sm text-gray-900">{customer.address || '—'}</dd>
                {(customer.locality || customer.district || customer.pincode) && (
                  <dd className="text-xs text-gray-500 mt-0.5">
                    {[customer.locality, customer.city, customer.district, customer.state, customer.pincode]
                      .filter(Boolean)
                      .join(', ')}
                  </dd>
                )}
              </div>
            </div>
          </dl>
        </div>

        {/* History / Lead Link */}
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Origin & Relationship</h2>
          <dl className="space-y-3">
            <div className="flex items-start gap-3">
              <Calendar className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
              <div>
                <dt className="text-xs text-gray-400">Customer Since</dt>
                <dd className="text-sm font-medium text-gray-900">{formatDate(customer.created_at)}</dd>
              </div>
            </div>

            {customer.lead_source && (
              <div className="flex items-start gap-3">
                <Compass className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Lead Source</dt>
                  <dd className="text-sm text-gray-900">{customer.lead_source}</dd>
                </div>
              </div>
            )}

            {customer.referred_by && (
              <div className="flex items-start gap-3">
                <UserCheck className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Referred By</dt>
                  <dd className="text-sm font-medium text-gray-900">{customer.referred_by}</dd>
                </div>
              </div>
            )}

            {customer.associated_projects_notes && (
              <div className="flex items-start gap-3">
                <Tag className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Associated Project Reference</dt>
                  <dd className="text-sm text-gray-900">{customer.associated_projects_notes}</dd>
                </div>
              </div>
            )}

            {customer.source_lead_id ? (
              <div className="flex items-start gap-3">
                <Link2 className="h-4 w-4 text-primary-600 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Converted from Lead</dt>
                  <dd className="text-sm font-medium text-primary-700">
                    <Link to="/leads" className="hover:underline">
                      View Source Lead ({customer.source_lead_id.slice(0, 8)})
                    </Link>
                  </dd>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <Link2 className="h-4 w-4 text-gray-400 mt-0.5 shrink-0" />
                <div>
                  <dt className="text-xs text-gray-400">Origin</dt>
                  <dd className="text-sm text-gray-500">
                    {customer.contact_id ? 'Master Contact Directory Import' : 'Direct Entry'}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </div>

        {/* Notes & Client Portal Access */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 lg:col-span-1 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Notes</h2>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">
              {customer.notes || 'No notes recorded for this customer.'}
            </p>
          </div>

          {canLinkPortal && (
            <div className="pt-4 border-t border-gray-100 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary-700" />
                Client Portal Access
              </h3>
              <select
                value={selectedPortalUserId}
                onChange={(e) => setSelectedPortalUserId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg bg-white"
              >
                <option value="">Not linked to Client Portal</option>
                {portalUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.email})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={portalBusy}
                onClick={handleSavePortalLink}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-primary-950 rounded-lg hover:bg-primary-900 disabled:opacity-50"
              >
                {portalBusy ? 'Saving...' : 'Save Portal Link'}
              </button>
              {portalMessage && (
                <p className="text-[11px] text-emerald-700 font-medium">{portalMessage}</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Linked Projects for this Client */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Projects History</h2>
            <p className="text-xs text-gray-500">All construction, renovation, and architectural jobs undertaken for {customer.name}.</p>
          </div>
          <Link
            to="/projects"
            className="text-xs font-semibold text-primary-800 hover:text-primary-950 inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" /> New Project
          </Link>
        </div>

        {projectsLoading ? (
          <p className="text-sm text-gray-500 py-4">Loading client projects...</p>
        ) : projects.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg border border-dashed border-gray-200">
            <FolderKanban className="h-8 w-8 text-gray-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-gray-700">No projects linked to this customer</p>
            <p className="text-xs text-gray-500 mt-0.5">Go to the Projects module to create a new project for this client.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {projects.map((p) => (
              <div key={p.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold bg-gray-100 text-gray-800 px-2 py-0.5 rounded">
                      {p.project_code}
                    </span>
                    <Link to="/projects" className="text-sm font-semibold text-gray-900 hover:underline">
                      {p.name}
                    </Link>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-50 text-blue-800">
                      {p.status}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Site: {p.site_address} • Value: <strong className="text-emerald-700">{formatCurrency(p.contract_value)}</strong>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Metadata */}
      <div className="text-xs text-gray-400 flex flex-wrap gap-4">
        <span>Created: {formatDate(customer.created_at)}</span>
        <span>Updated: {formatDate(customer.updated_at)}</span>
        <span className="font-mono">ID: {customer.id.slice(0, 8)}</span>
      </div>
    </div>
  )
}
