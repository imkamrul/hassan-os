export const FOLLOW_UP_STATUSES = ['Pending', 'Completed', 'Cancelled'] as const
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number]

export const FOLLOW_UP_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const
export type FollowUpPriority = (typeof FOLLOW_UP_PRIORITIES)[number]

export interface FollowUp {
  id: string
  created_at: string
  updated_at: string
  user_id: string

  title: string
  notes: string | null
  due_date: string
  due_time: string | null

  status: FollowUpStatus
  priority: FollowUpPriority

  lead_id: string | null
  customer_id: string | null
  project_id: string | null

  // Joined metadata
  lead?: { id: string; name: string; phone: string } | null
  customer?: { id: string; name: string; phone: string } | null
  project?: { id: string; name: string; project_code: string } | null
}

export type FollowUpInsert = Omit<FollowUp, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'lead' | 'customer' | 'project'>

export type FollowUpUpdate = Partial<FollowUpInsert>
