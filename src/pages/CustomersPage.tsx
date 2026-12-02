import { useState, useMemo } from 'react'
import {
  Users, UserPlus, Search, Eye, Edit, Trash2, Phone, Mail, MapPin, Loader2, AlertCircle, Link2, Tag, UserCheck,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { CustomerForm } from '../components/CustomerForm'
import { CustomerDetail } from '../components/CustomerDetail'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useCustomers, useCustomerMutations } from '../hooks/useCustomers'
import { isSupabaseConfigured } from '../lib/supabase'
import type { Customer, CustomerInsert, CustomerUpdate, RelationshipStatus } from '../types/customer'

type View = 'list' | 'add' | 'edit' | 'detail'
type StatusFilter = 'ALL' | 'Active' | 'Previous Client'

const LIST_STATUS_BADGE: Record<RelationshipStatus, string> = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Previous Client': 'bg-slate-100 text-slate-600 border-slate-200',
  Prospective: 'bg-amber-50 text-amber-700 border-amber-200',
  Inactive: 'bg-red-50 text-red-700 border-red-200',
}

export function CustomersPage() {
  const [view, setView] = useState<View>('list')
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')

  const { customers, loading, error, reload } = useCustomers()
  const { create, update, remove, saving, error: mutationError, clearError } = useCustomerMutations()

  const statusCounts = useMemo(() => {
    let active = 0
    let previous = 0
    for (const c of customers) {
      if ((c.relationship_status ?? 'Active') === 'Previous Client') previous++
      else if ((c.relationship_status ?? 'Active') === 'Active') active++
    }
    return { all: customers.length, active, previous }
  }, [customers])

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return customers.filter((c) => {
      const relStatus = c.relationship_status ?? 'Active'
      if (statusFilter !== 'ALL' && relStatus !== statusFilter) return false
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.contact_id?.toLowerCase().includes(q) ?? false) ||
        (c.email?.toLowerCase().includes(q) ?? false) ||
        (c.address?.toLowerCase().includes(q) ?? false) ||
        (c.district?.toLowerCase().includes(q) ?? false) ||
        (c.referred_by?.toLowerCase().includes(q) ?? false) ||
        (c.associated_projects_notes?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [customers, search, statusFilter])

  async function handleSave(data: CustomerInsert | CustomerUpdate): Promise<boolean> {
    if (view === 'add') {
      const res = await create(data as CustomerInsert)
      if (res) {
        setView('list')
        reload()
        return true
      }
      return false
    } else if (view === 'edit' && selectedCustomer) {
      const res = await update(selectedCustomer.id, data as CustomerUpdate)
      if (res) {
        setSelectedCustomer(res)
        setView('detail')
        reload()
        return true
      }
      return false
    }
    return false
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

  function openDetail(customer: Customer) {
    setSelectedCustomer(customer)
    setView('detail')
    clearError()
  }

  function openEdit(customer?: Customer) {
    if (customer) setSelectedCustomer(customer)
    setView('edit')
    clearError()
  }

  function openAdd() {
    setSelectedCustomer(null)
    setView('add')
    clearError()
  }

  function goToList() {
    setView('list')
    setSelectedCustomer(null)
    clearError()
  }

  if (view === 'add') {
    return (
      <>
        <PageHeader title="Add New Customer" description="Create a new client record for Hassan Construction." />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <CustomerForm
            onSave={handleSave}
            onCancel={goToList}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  if (view === 'edit' && selectedCustomer) {
    return (
      <>
        <PageHeader title="Edit Customer" description={`Editing: ${selectedCustomer.name}`} />
        <div className="bg-white rounded-xl border border-gray-200 p-5 sm:p-6">
          <CustomerForm
            customer={selectedCustomer}
            onSave={handleSave}
            onCancel={() => setView('detail')}
            saving={saving}
            error={mutationError}
          />
        </div>
      </>
    )
  }

  if (view === 'detail' && selectedCustomer) {
    return (
      <>
        <CustomerDetail
          customer={selectedCustomer}
          onEdit={() => openEdit()}
          onDelete={() => setDeleteTarget(selectedCustomer)}
          onBack={goToList}
          deleting={saving}
        />
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Customer"
          message={`Are you sure you want to delete customer "${deleteTarget?.name}"? Associated project references may be impacted.`}
          confirmLabel="Delete Customer"
          destructive
          loading={saving}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Customers"
        description="Manage your client relationships, contact profiles and project history."
      >
        <button
          onClick={openAdd}
          disabled={!isSupabaseConfigured}
          className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
          title={!isSupabaseConfigured ? 'Connect Supabase first' : 'Add new customer'}
        >
          <UserPlus className="h-4 w-4" />
          Add Customer
        </button>
      </PageHeader>

      {/* Search & Status Filters */}
      <div className="mb-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Contact ID (HC-CLI-001), name, phone, district, referral..."
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {([
            { key: 'ALL', label: `All (${statusCounts.all})` },
            { key: 'Active', label: `Active (${statusCounts.active})` },
            { key: 'Previous Client', label: `Previous (${statusCounts.previous})` },
          ] as const).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                statusFilter === tab.key
                  ? 'bg-primary-950 text-white border-primary-950'
                  : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 text-primary-600 animate-spin" />
          <span className="ml-2 text-sm text-gray-500">Loading customers...</span>
        </div>
      )}

      {!loading && filteredCustomers.length === 0 && !error && (
        <div className="bg-white rounded-xl border border-gray-200">
          <EmptyState
            icon={Users}
            title={search || statusFilter !== 'ALL' ? 'No customers match your filter' : 'No customers yet'}
            description={
              search || statusFilter !== 'ALL'
                ? 'Try clearing the status filter or searching with a different Contact ID, name, or phone.'
                : 'Add your first customer manually or convert won leads directly from the Leads pipeline.'
            }
          />
        </div>
      )}

      {!loading && filteredCustomers.length > 0 && (
        <div className="space-y-3">
          {filteredCustomers.map((c) => {
            const relStatus: RelationshipStatus = c.relationship_status ?? 'Active'
            const statusStyle = LIST_STATUS_BADGE[relStatus] ?? LIST_STATUS_BADGE.Active

            return (
              <div
                key={c.id}
                className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 hover:shadow-sm transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      {c.contact_id && (
                        <span className="text-[11px] font-mono font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded border border-gray-200">
                          {c.contact_id}
                        </span>
                      )}
                      <h3 className="text-base font-semibold text-gray-900 truncate">{c.name}</h3>
                      <span className={`inline-flex items-center text-[11px] px-2 py-0.5 rounded-full font-medium border ${statusStyle}`}>
                        {relStatus}
                      </span>
                      {c.source_lead_id && (
                        <span className="inline-flex items-center gap-1 text-[11px] bg-primary-50 text-primary-700 px-2 py-0.5 rounded-full font-medium">
                          <Link2 className="h-3 w-3" /> Converted Lead
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" /> {c.phone}
                      </span>
                      {c.email && (
                        <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                          <Mail className="h-3 w-3" /> {c.email}
                        </span>
                      )}
                      {c.address && (
                        <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                          <MapPin className="h-3 w-3" /> {c.address}
                        </span>
                      )}
                      {c.referred_by && (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                          <UserCheck className="h-3 w-3" /> Ref: {c.referred_by}
                        </span>
                      )}
                      {c.associated_projects_notes && (
                        <span className="inline-flex items-center gap-1 text-xs text-primary-700">
                          <Tag className="h-3 w-3" /> {c.associated_projects_notes}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => openDetail(c)}
                      className="p-2 rounded-lg text-gray-400 hover:text-primary-700 hover:bg-primary-50 transition-colors"
                      title="View details"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => openEdit(c)}
                      className="p-2 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Edit customer"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(c)}
                      className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete customer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}

          <p className="text-xs text-gray-400 text-right pt-1">
            Showing {filteredCustomers.length} of {customers.length} customers
          </p>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget) && view === 'list'}
        title="Delete Customer"
        message={`Are you sure you want to delete customer "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete Customer"
        destructive
        loading={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
