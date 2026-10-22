import { FileText } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

export function QuotationsPage() {
  return (
    <>
      <PageHeader
        title="Quotations"
        description="Create and manage project quotations and estimates."
      />
      <div className="bg-white rounded-xl border border-gray-200">
        <EmptyState
          icon={FileText}
          title="No quotations yet"
          description="Generate professional quotations for your clients. Track estimates, approvals, and revisions in one place."
        />
      </div>
    </>
  )
}
