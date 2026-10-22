import { CalendarClock } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

export function FollowUpsPage() {
  return (
    <>
      <PageHeader
        title="Follow-ups"
        description="Schedule and track client follow-ups to never miss an opportunity."
      />
      <div className="bg-white rounded-xl border border-gray-200">
        <EmptyState
          icon={CalendarClock}
          title="No follow-ups scheduled"
          description="Follow-up reminders will appear here. Schedule calls, site visits, and meetings with your clients."
        />
      </div>
    </>
  )
}
