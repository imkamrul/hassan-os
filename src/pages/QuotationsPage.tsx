import { useState } from 'react'
import {
  FileText, Plus, Search, Filter, Eye, Edit, Trash2, BookOpen,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { useQuotations, useQuotation, useQuotationMutations } from '../hooks/useQuotations'
import { QuotationForm } from '../components/QuotationForm'
import { QuotationDetail } from '../components/QuotationDetail'
import { RateLibraryManagerModal } from '../components/RateLibraryManagerModal'
import type { Quotation, QuotationInsert, QuotationItemInsert, QuotationStatus } from '../types/quotation'
import { QUOTATION_STATUSES } from '../types/quotation'

export function QuotationsPage() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [showRateLibrary, setShowRateLibrary] = useState(false)
  const [editingQuotation, setEditingQuotation] = useState<Quotation | null>(null)
  const [viewingQuotationId, setViewingQuotationId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const { quotations, loading, error, reload } = useQuotations({
    search,
    status: statusFilter,
  })

  const { quotation: detailedQuotation, reload: reloadDetail } = useQuotation(viewingQuotationId || undefined)
  const { create, update, remove, saving, error: mutationError, clearError } = useQuotationMutations()

  const handleOpenCreate = () => {
    setEditingQuotation(null)
    setViewingQuotationId(null)
    clearError()
    setShowForm(true)
  }

  const handleOpenEdit = (q: Quotation) => {
    setEditingQuotation(q)
    setViewingQuotationId(null)
    clearError()
    setShowForm(true)
  }

  const handleFormSubmit = async (data: QuotationInsert, items: QuotationItemInsert[]) => {
    if (editingQuotation) {
      const res = await update(editingQuotation.id, data, items)
      if (res) {
        setShowForm(false)
        setEditingQuotation(null)
        reload()
      }
    } else {
      const res = await create(data, items)
      if (res) {
        setShowForm(false)
        reload()
      }
    }
  }

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this quotation? This cannot be undone.')) {
      setDeletingId(id)
      const ok = await remove(id)
      setDeletingId(null)
      if (ok) {
        if (viewingQuotationId === id) setViewingQuotationId(null)
        reload()
      }
    }
  }

  const handleStatusChange = async (newStatus: QuotationStatus) => {
    if (!viewingQuotationId) return
    const res = await update(viewingQuotationId, { status: newStatus })
    if (res) {
      reloadDetail()
      reload()
    }
  }

  function getStatusStyle(st: QuotationStatus) {
    switch (st) {
      case 'Approved':
        return 'bg-emerald-100 text-emerald-800'
      case 'Sent':
        return 'bg-blue-100 text-blue-800'
      case 'Draft':
        return 'bg-amber-100 text-amber-800'
      case 'Rejected':
        return 'bg-red-100 text-red-800'
      case 'Expired':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="BOQ, Estimation & Quotations"
          description="Create itemized BOQs from your configurable Rate Library, run Metric/Imperial calculators, and export PDF quotes."
        >
          {!showForm && !viewingQuotationId && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRateLibrary(true)}
                className="px-3.5 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors inline-flex items-center gap-2"
              >
                <BookOpen className="h-4 w-4 text-primary-700" />
                Rate Library
              </button>
              <button
                onClick={handleOpenCreate}
                className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                New BOQ / Quote
              </button>
            </div>
          )}
        </PageHeader>
      </div>

      <RateLibraryManagerModal
        open={showRateLibrary}
        onClose={() => setShowRateLibrary(false)}
      />

      {showForm ? (
        <QuotationForm
          initialQuotation={editingQuotation || undefined}
          onSubmit={handleFormSubmit}
          onCancel={() => {
            setShowForm(false)
            setEditingQuotation(null)
          }}
          submitting={saving}
          error={mutationError}
        />
      ) : viewingQuotationId && detailedQuotation ? (
        <QuotationDetail
          quotation={detailedQuotation}
          onEdit={() => handleOpenEdit(detailedQuotation)}
          onDelete={() => handleDelete(detailedQuotation.id)}
          onBack={() => setViewingQuotationId(null)}
          onStatusChange={handleStatusChange}
          deleting={deletingId === detailedQuotation.id}
        />
      ) : (
        <div className="space-y-4">
          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search quotations by title or quotation number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm bg-white rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-primary-950"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-gray-400 shrink-0" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-sm bg-white border border-gray-200 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-primary-950"
              >
                <option value="all">All Statuses</option>
                {QUOTATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quotations List Table */}
          {loading ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-sm text-gray-500">
              Loading quotations...
            </div>
          ) : error ? (
            <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200 text-sm">
              {error}
            </div>
          ) : quotations.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200">
              <EmptyState
                icon={FileText}
                title="No quotations found"
                description={
                  search || statusFilter !== 'all'
                    ? 'No quotations match the active filter criteria.'
                    : 'Create your first project quotation with itemized materials and rates.'
                }
              >
                {search || statusFilter !== 'all' ? (
                  <button
                    onClick={() => {
                      setSearch('')
                      setStatusFilter('all')
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Clear Filters
                  </button>
                ) : (
                  <button
                    onClick={handleOpenCreate}
                    className="px-4 py-2 text-sm font-medium text-white bg-primary-950 rounded-lg hover:bg-primary-900 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Plus className="h-4 w-4" />
                    Create First Quotation
                  </button>
                )}
              </EmptyState>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b border-gray-200">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Quote #</th>
                      <th className="py-3 px-4 font-semibold">Title & Client</th>
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold text-right">Grand Total</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {quotations.map((q) => (
                      <tr key={q.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-gray-900">
                          {q.quotation_number}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-gray-900">{q.title}</div>
                          <div className="text-xs text-gray-500">
                            Client: {q.customer ? q.customer.name : 'Unknown Customer'}
                            {q.project ? ` • Project: ${q.project.name}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-600">
                          {new Date(q.issue_date).toLocaleDateString('en-IN', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-gray-900">
                          ₹{q.grand_total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusStyle(
                              q.status,
                            )}`}
                          >
                            {q.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => setViewingQuotationId(q.id)}
                              className="p-1.5 text-gray-500 hover:text-primary-950 hover:bg-gray-100 rounded-lg transition-colors"
                              title="View & Print Quotation"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleOpenEdit(q)}
                              className="p-1.5 text-gray-500 hover:text-primary-950 hover:bg-gray-100 rounded-lg transition-colors"
                              title="Edit Quotation"
                            >
                              <Edit className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(q.id)}
                              disabled={deletingId === q.id}
                              className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                              title="Delete Quotation"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  )
}
