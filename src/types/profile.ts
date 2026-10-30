export type CompanyRole =
  | 'master_admin'
  | 'manager'
  | 'site_engineer'
  | 'accountant'
  | 'sales_office'

export type MembershipStatus =
  | 'pending_approval'
  | 'active'
  | 'suspended'
  | 'deactivated'

export interface Profile {
  id: string
  created_at: string
  updated_at: string
  company_name: string
  full_name: string
  email: string
  phone: string | null
  designation: string | null
  role: CompanyRole
  status: MembershipStatus
  invited_by: string | null
  approved_by: string | null
  approved_at: string | null
  notes: string | null
}

export interface ProjectStaff {
  id: string
  created_at: string
  updated_at: string
  project_id: string
  user_id: string
  allocated_role: string
  assigned_by: string | null
  is_active: boolean
  notes: string | null
  profile?: Profile
}

export const ROLE_LABELS: Record<CompanyRole, string> = {
  master_admin: 'Master Admin / Owner',
  manager: 'Construction Manager',
  site_engineer: 'Site Engineer',
  accountant: 'Accountant',
  sales_office: 'Sales & Office Staff',
}

export const STATUS_LABELS: Record<MembershipStatus, string> = {
  pending_approval: 'Pending Approval',
  active: 'Active',
  suspended: 'Suspended',
  deactivated: 'Deactivated',
}
