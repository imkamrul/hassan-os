import { BarChart3 } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

export function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        description="View business analytics, sales funnels, and financial summaries."
      />
      <div className="bg-white rounded-xl border border-gray-200">
        <EmptyState
          icon={BarChart3}
          title="No data for reports"
          description="Reports and charts will be generated automatically once you have leads, projects, and payment data in the system."
        />
      </div>
    </>
  )
}
