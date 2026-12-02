/**
 * Canonical 11 Hassan OS roles (Migration 016)
 */
export type CompanyRole =
  | 'super_admin'
  | 'operations_manager'
  | 'project_manager'
  | 'civil_engineer'
  | 'site_supervisor'
  | 'accountant'
  | 'sales_executive'
  | 'procurement_manager'
  | 'employee'
  | 'contractor'
  | 'client'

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

export const ALL_COMPANY_ROLES: CompanyRole[] = [
  'super_admin',
  'operations_manager',
  'project_manager',
  'civil_engineer',
  'site_supervisor',
  'accountant',
  'sales_executive',
  'procurement_manager',
  'employee',
  'contractor',
  'client',
]

export const ASSIGNABLE_STAFF_ROLES: CompanyRole[] = ALL_COMPANY_ROLES.filter(
  (r) => r !== 'super_admin'
)

export const ROLE_LABELS: Record<CompanyRole, string> = {
  super_admin: 'Super Admin / Owner',
  operations_manager: 'Operations Manager',
  project_manager: 'Project Manager',
  civil_engineer: 'Civil Engineer',
  site_supervisor: 'Site Supervisor',
  accountant: 'Accountant',
  sales_executive: 'Sales Executive',
  procurement_manager: 'Procurement Manager',
  employee: 'Employee / Staff',
  contractor: 'Contractor Partner',
  client: 'Client Portal User',
}

export const STATUS_LABELS: Record<MembershipStatus, string> = {
  pending_approval: 'Pending Approval',
  active: 'Active',
  suspended: 'Suspended',
  deactivated: 'Deactivated',
}

const LEGACY_ROLE_MAP: Record<string, CompanyRole> = {
  master_admin: 'super_admin',
  manager: 'project_manager',
  site_engineer: 'civil_engineer',
  sales_office: 'sales_executive',
}

/**
 * Normalizes legacy 5-role DB strings into the canonical 11-role Hassan OS values.
 */
export function normalizeRole(rawRole?: string | null): CompanyRole | null {
  if (!rawRole) return null
  if (rawRole in LEGACY_ROLE_MAP) {
    return LEGACY_ROLE_MAP[rawRole]
  }
  if ((ALL_COMPANY_ROLES as string[]).includes(rawRole)) {
    return rawRole as CompanyRole
  }
  return null
}

export function isInternalStaffRole(role: CompanyRole | null): boolean {
  return Boolean(role && role !== 'contractor' && role !== 'client')
}

export function canViewFinancialsRole(role: CompanyRole | null): boolean {
  return Boolean(
    role &&
      (['super_admin', 'operations_manager', 'project_manager', 'accountant'] as CompanyRole[]).includes(
        role
      )
  )
}

export function canManageFinancialsRole(role: CompanyRole | null): boolean {
  return Boolean(role && (role === 'super_admin' || role === 'accountant'))
}
