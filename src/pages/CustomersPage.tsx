import { Users } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

export function CustomersPage() {
  return (
    <>
      <PageHeader
        title="Customers"
        description="Manage your client relationships and project history."
      />
      <div className="bg-white rounded-xl border border-gray-200">
        <EmptyState
          icon={Users}
          title="No customers yet"
          description="Your customer directory will appear here. Add customers manually or convert them from leads."
        />
      </div>
    </>
  )
}
