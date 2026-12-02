import { describe, it, expect } from 'vitest'
import {
  ALL_COMPANY_ROLES,
  normalizeRole,
  isInternalStaffRole,
  canViewFinancialsRole,
  canManageFinancialsRole,
  type CompanyRole,
  type MembershipStatus,
} from '../types/profile'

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

function hasProjectAccess(
  user: UserProfile,
  projectId: string,
  allocations: ProjectStaffAllocation[]
): boolean {
  if (user.status !== 'active') return false
  if (['super_admin', 'operations_manager', 'accountant', 'procurement_manager'].includes(user.role)) {
    return true
  }
  if (!isInternalStaffRole(user.role)) return false
  return allocations.some(
    (a) => a.project_id === projectId && a.user_id === user.id && a.is_active
  )
}

describe('Phase 1 RBAC — 11-Role Normalization & Permissions', () => {
  const superAdmin: UserProfile = {
    id: 'user-admin-1',
    full_name: 'Er. Kamrul Hassan',
    role: 'super_admin',
    status: 'active',
  }
  const civilEngineer: UserProfile = {
    id: 'user-engineer-2',
    full_name: 'Biren Das',
    role: 'civil_engineer',
    status: 'active',
  }
  const accountant: UserProfile = {
    id: 'user-accountant-3',
    full_name: 'Accounts Incharge',
    role: 'accountant',
    status: 'active',
  }
  const pendingStaff: UserProfile = {
    id: 'user-pending-4',
    full_name: 'Applicant',
    role: 'employee',
    status: 'pending_approval',
  }
  const suspendedManager: UserProfile = {
    id: 'user-susp-5',
    full_name: 'Former Manager',
    role: 'project_manager',
    status: 'suspended',
  }

  const allocations: ProjectStaffAllocation[] = [
    { project_id: 'proj-101', user_id: 'user-engineer-2', is_active: true },
    { project_id: 'proj-202', user_id: 'user-engineer-2', is_active: false },
  ]

  it('supports all 11 canonical roles and maps legacy 5-role values safely', () => {
    expect(ALL_COMPANY_ROLES).toHaveLength(11)
    expect(normalizeRole('master_admin')).toBe('super_admin')
    expect(normalizeRole('manager')).toBe('project_manager')
    expect(normalizeRole('site_engineer')).toBe('civil_engineer')
    expect(normalizeRole('sales_office')).toBe('sales_executive')
    expect(normalizeRole('procurement_manager')).toBe('procurement_manager')
    expect(normalizeRole('unknown_role')).toBeNull()
  })

  it('separates internal staff from external contractor and client roles', () => {
    expect(isInternalStaffRole('super_admin')).toBe(true)
    expect(isInternalStaffRole('site_supervisor')).toBe(true)
    expect(isInternalStaffRole('contractor')).toBe(false)
    expect(isInternalStaffRole('client')).toBe(false)
  })

  it('enforces project-level isolation and blocks pending/suspended accounts', () => {
    expect(hasProjectAccess(civilEngineer, 'proj-101', allocations)).toBe(true)
    expect(hasProjectAccess(civilEngineer, 'proj-202', allocations)).toBe(false)
    expect(hasProjectAccess(civilEngineer, 'proj-999', allocations)).toBe(false)
    expect(hasProjectAccess(superAdmin, 'proj-999', allocations)).toBe(true)
    expect(hasProjectAccess(accountant, 'proj-999', allocations)).toBe(true)
    expect(hasProjectAccess(pendingStaff, 'proj-101', allocations)).toBe(false)
    expect(hasProjectAccess(suspendedManager, 'proj-101', allocations)).toBe(false)
  })

  it('restricts financial visibility and write management cleanly', () => {
    expect(canViewFinancialsRole('super_admin')).toBe(true)
    expect(canViewFinancialsRole('operations_manager')).toBe(true)
    expect(canViewFinancialsRole('project_manager')).toBe(true)
    expect(canViewFinancialsRole('accountant')).toBe(true)
    expect(canViewFinancialsRole('civil_engineer')).toBe(false)
    expect(canViewFinancialsRole('site_supervisor')).toBe(false)
    expect(canViewFinancialsRole('sales_executive')).toBe(false)

    expect(canManageFinancialsRole('super_admin')).toBe(true)
    expect(canManageFinancialsRole('accountant')).toBe(true)
    expect(canManageFinancialsRole('project_manager')).toBe(false)
    expect(canManageFinancialsRole('civil_engineer')).toBe(false)
  })
})
