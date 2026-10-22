import { UserPlus } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

export function LeadsPage() {
  return (
    <>
      <PageHeader
        title="Leads"
        description="Track and manage potential clients for your construction projects."
      />
      <div className="bg-white rounded-xl border border-gray-200">
        <EmptyState
          icon={UserPlus}
          title="No leads yet"
          description="Start adding leads to track potential customers. This module will let you capture enquiries, assign follow-ups, and convert leads into customers."
        />
      </div>
    </>
  )
}
