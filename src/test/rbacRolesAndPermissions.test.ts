import { describe, it, expect } from 'vitest'

// Emulation of the 5 company roles and permission matrix
type CompanyRole = 'master_admin' | 'manager' | 'site_engineer' | 'accountant' | 'sales_office'
type MembershipStatus = 'pending_approval' | 'active' | 'suspended' | 'deactivated'

interface UserProfile {
  id: string
  full_name: string
  role: CompanyRole
  status: MembershipStatus
}

interface ProjectStaffAllocation {
  project_id: string
  user_id: string
  is_active: boolean
}

// Emulation of SQL helper functions in Migration 013
function isMasterAdmin(user: UserProfile): boolean {
  return user.role === 'master_admin' && user.status === 'active'
}

function isStaffActive(user: UserProfile): boolean {
  return user.status === 'active'
}

function hasProjectAccess(
  user: UserProfile,
  projectId: string,
  allocations: ProjectStaffAllocation[],
  projectCreatorId: string
): boolean {
  if (user.status !== 'active') return false

  // 1. Master Admin and Accountant have company-wide access
  if (['master_admin', 'accountant'].includes(user.role)) return true

  // 2. Project creator fallback
  if (projectCreatorId === user.id) return true

  // 3. Explicit project staff assignment (for Manager or Site Engineer)
  return allocations.some(
    (a) => a.project_id === projectId && a.user_id === user.id && a.is_active
  )
}

function canViewFinancials(user: UserProfile): boolean {
  if (user.status !== 'active') return false
  // Only Master Admin, Manager, and Accountant can inspect project contract value and quotation totals
  return ['master_admin', 'manager', 'accountant'].includes(user.role)
}

describe('Migration 013 — Roles, Permissions & RBAC Logic', () => {
  const masterAdmin: UserProfile = {
    id: 'user-admin-1',
    full_name: 'Er. Kamrul Hassan',
    role: 'master_admin',
    status: 'active',
  }

  const siteEngineer: UserProfile = {
    id: 'user-engineer-2',
    full_name: 'Biren Das (Site Engineer)',
    role: 'site_engineer',
    status: 'active',
  }

  const pendingStaff: UserProfile = {
    id: 'user-unapproved-3',
    full_name: 'New Applicant',
    role: 'sales_office',
    status: 'pending_approval',
  }

  const accountant: UserProfile = {
    id: 'user-accountant-4',
    full_name: 'Accounts Incharge',
    role: 'accountant',
    status: 'active',
  }

  const allocations: ProjectStaffAllocation[] = [
    { project_id: 'proj-guwahati-101', user_id: 'user-engineer-2', is_active: true },
    { project_id: 'proj-morigaon-202', user_id: 'user-engineer-2', is_active: false }, // Inactive assignment
  ]

  it('correctly identifies Master Admin', () => {
    expect(isMasterAdmin(masterAdmin)).toBe(true)
    expect(isMasterAdmin(siteEngineer)).toBe(false)
    expect(isMasterAdmin(pendingStaff)).toBe(false)
  })

  it('locks out pending or unapproved accounts from staff activity', () => {
    expect(isStaffActive(masterAdmin)).toBe(true)
    expect(isStaffActive(siteEngineer)).toBe(true)
    expect(isStaffActive(pendingStaff)).toBe(false)
    expect(hasProjectAccess(pendingStaff, 'proj-guwahati-101', allocations, 'user-admin-1')).toBe(false)
  })

  it('enforces project-level isolation for Site Engineers', () => {
    // Has active allocation to proj-guwahati-101
    expect(hasProjectAccess(siteEngineer, 'proj-guwahati-101', allocations, 'user-admin-1')).toBe(true)

    // Inactive allocation on proj-morigaon-202
    expect(hasProjectAccess(siteEngineer, 'proj-morigaon-202', allocations, 'user-admin-1')).toBe(false)

    // No allocation on proj-nagaon-303
    expect(hasProjectAccess(siteEngineer, 'proj-nagaon-303', allocations, 'user-admin-1')).toBe(false)

    // Master Admin has universal access
    expect(hasProjectAccess(masterAdmin, 'proj-nagaon-303', allocations, 'user-admin-1')).toBe(true)
  })

  it('restricts financial visibility: Site Engineers cannot view company billing/financials', () => {
    expect(canViewFinancials(masterAdmin)).toBe(true)
    expect(canViewFinancials(accountant)).toBe(true)
    expect(canViewFinancials(siteEngineer)).toBe(false)
    expect(canViewFinancials(pendingStaff)).toBe(false)
  })
})
