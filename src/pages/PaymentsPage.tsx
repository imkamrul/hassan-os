import { CreditCard } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

export function PaymentsPage() {
  return (
    <>
      <PageHeader
        title="Payments"
        description="Record and monitor all project payments and outstanding balances."
      />
      <div className="bg-white rounded-xl border border-gray-200">
        <EmptyState
          icon={CreditCard}
          title="No payments recorded"
          description="Payment records will appear here. Track received payments, pending dues, and generate receipts."
        />
      </div>
    </>
  )
}
