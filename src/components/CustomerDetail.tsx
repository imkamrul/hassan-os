import {
  Phone, Mail, MapPin, ArrowLeft, Edit, Trash2, Calendar, Link2,
} from 'lucide-react'
import type { Customer } from '../types/customer'
import { Link } from 'react-router-dom'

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

export function CustomerDetail({ customer, onEdit, onDelete, onBack, deleting }: CustomerDetailProps) {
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
            <h1 className="text-2xl font-bold text-gray-900">{customer.name}</h1>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
              Active Customer
            </span>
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
                <dt className="text-xs text-gray-400">Phone</dt>
                <dd className="text-sm font-medium text-gray-900">{customer.phone}</dd>
              </div>
            </div>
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
                <dt className="text-xs text-gray-400">Address</dt>
                <dd className="text-sm text-gray-900">{customer.address || '—'}</dd>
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
                  <dd className="text-sm text-gray-500">Direct Entry</dd>
                </div>
              </div>
            )}
          </dl>
        </div>

        {/* Notes */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 lg:col-span-1">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Notes</h2>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">
            {customer.notes || 'No notes recorded for this customer.'}
          </p>
        </div>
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
