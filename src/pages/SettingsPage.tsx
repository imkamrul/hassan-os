import { useState, useEffect, useCallback } from 'react'
import {
  Users, UserCheck, Shield, Clock, AlertCircle, CheckCircle2, UserX,
  Phone, Mail, Loader2, RefreshCw
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useAuth } from '../context/useAuth'
import {
  ASSIGNABLE_STAFF_ROLES,
  ROLE_LABELS,
  STATUS_LABELS,
  type Profile,
  type CompanyRole,
  type MembershipStatus,
} from '../types/profile'
import { fetchAllProfiles, updateStaffProfile, deleteStaffProfile } from '../services/profileService'
import { ConfirmDialog } from '../components/ConfirmDialog'

export function SettingsPage() {
  const { profile: myProfile, role: myRole, isSuperAdmin } = useAuth()
  const canViewDirectory = isSuperAdmin || myRole === 'operations_manager'

  const [profiles, setProfiles] = useState<Profile[]>([])
  const [loading, setLoading] = useState(canViewDirectory)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)

  const loadProfiles = useCallback(async () => {
    if (!canViewDirectory) return
    setLoading(true)
    setError(null)
    const res = await fetchAllProfiles()
    if (res.data) {
      setProfiles(res.data)
    } else {
      setError(res.error)
    }
    setLoading(false)
  }, [canViewDirectory])

  useEffect(() => {
    if (!canViewDirectory) return
    let cancelled = false
    fetchAllProfiles().then((res) => {
      if (cancelled) return
      if (res.data) {
        setProfiles(res.data)
      } else {
        setError(res.error)
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [canViewDirectory])

  const handleUpdateStatus = async (id: string, newStatus: MembershipStatus) => {
    setSavingId(id)
    setError(null)
    setSuccessMsg(null)

    const res = await updateStaffProfile(id, { status: newStatus })
    setSavingId(null)
    if (res.data) {
      setSuccessMsg(`Status updated to ${STATUS_LABELS[newStatus]} successfully.`)
      loadProfiles()
    } else {
      setError(res.error)
    }
  }

  const handleUpdateRole = async (id: string, newRole: CompanyRole) => {
    setSavingId(id)
    setError(null)
    setSuccessMsg(null)

    const res = await updateStaffProfile(id, { role: newRole })
    setSavingId(null)
    if (res.data) {
      setSuccessMsg(`Role updated to ${ROLE_LABELS[newRole]} successfully.`)
      loadProfiles()
    } else {
      setError(res.error)
    }
  }

  const handleDeleteStaff = async () => {
    if (!deleteTarget) return
    setSavingId(deleteTarget.id)
    const res = await deleteStaffProfile(deleteTarget.id)
    setSavingId(null)
    setDeleteTarget(null)
    if (res.data) {
      setSuccessMsg('Staff account removed successfully.')
      loadProfiles()
    } else {
      setError(res.error)
    }
  }

  const pendingProfiles = profiles.filter((p) => p.status === 'pending_approval')
  const activeProfiles = profiles.filter((p) => p.status === 'active')
  const otherProfiles = profiles.filter((p) => p.status === 'suspended' || p.status === 'deactivated')

  return (
    <>
      <PageHeader
        title="Settings & Team Management"
        description="Manage company details, employee access, roles, and security authorization."
      />

      <div className="space-y-6">
        {/* Company Identity */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary-900" />
              Company Identity & Access Profile
            </h2>
            <span className="text-xs bg-primary-100 text-primary-900 font-semibold px-2.5 py-1 rounded-full">
              Hassan Construction
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Company Name</label>
              <div className="text-sm font-semibold text-gray-900">Hassan Construction</div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Staff Name</label>
              <div className="text-sm font-semibold text-gray-900">
                {myProfile?.full_name || '—'}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Your Logged-In Role</label>
              <div className="text-sm font-semibold text-primary-950">
                {myRole ? ROLE_LABELS[myRole] : 'Loading profile...'}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Authorization Status</label>
              <div className="text-sm font-semibold text-emerald-700">
                {myProfile ? STATUS_LABELS[myProfile.status] : 'Verified'}
              </div>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 flex items-start gap-2">
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Leadership Team Controls */}
        {canViewDirectory && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                  <Users className="h-5 w-5 text-gray-600" />
                  Team Members & 11-Role Authorization
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Staff can log in from their phones and laptops once approved by the Super Admin.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={loadProfiles}
                  disabled={loading}
                  className="p-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-xs inline-flex items-center gap-1"
                  title="Refresh team list"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            {/* Pending Approval Section */}
            {pendingProfiles.length > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
                <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                  <Clock className="h-4 w-4" />
                  <span>Pending Approvals ({pendingProfiles.length} awaiting authorization)</span>
                </div>
                <p className="text-xs text-amber-800">
                  These users signed up with employee access requests. They cannot view any company data until you assign their role and activate them.
                </p>

                <div className="divide-y divide-amber-200">
                  {pendingProfiles.map((p) => (
                    <div key={p.id} className="pt-3 pb-2 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-gray-900">{p.full_name}</div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 mt-1">
                          <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {p.email}</span>
                          {p.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {p.phone}</span>}
                          <span>Joined: {new Date(p.created_at).toLocaleDateString()}</span>
                        </div>
                      </div>

                      {isSuperAdmin && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            value={p.role}
                            onChange={(e) => handleUpdateRole(p.id, e.target.value as CompanyRole)}
                            disabled={savingId === p.id}
                            className="text-xs border border-gray-300 rounded-lg py-1.5 px-2 bg-white"
                          >
                            {ASSIGNABLE_STAFF_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleUpdateStatus(p.id, 'active')}
                            disabled={savingId === p.id}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Approve & Activate
                          </button>
                          <button
                            onClick={() => setDeleteTarget(p)}
                            disabled={savingId === p.id}
                            className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg text-xs"
                            title="Reject"
                          >
                            <UserX className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Employees Table */}
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-3">
                Active Company Staff ({activeProfiles.length})
              </h3>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin text-primary-900" />
                  <span className="ml-2 text-xs text-gray-500">Loading team directory...</span>
                </div>
              ) : (
                <div className="overflow-x-auto border border-gray-200 rounded-lg">
                  <table className="w-full text-left text-xs text-gray-700">
                    <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 border-b">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Employee</th>
                        <th className="py-2.5 px-3 font-semibold">Contact</th>
                        <th className="py-2.5 px-3 font-semibold">Company Role</th>
                        <th className="py-2.5 px-3 font-semibold">Status</th>
                        {isSuperAdmin && <th className="py-2.5 px-3 font-semibold text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {activeProfiles.map((p) => {
                        const isOwner = p.role === 'super_admin'
                        return (
                          <tr key={p.id} className="hover:bg-gray-50/50">
                            <td className="py-3 px-3">
                              <div className="font-semibold text-gray-900">{p.full_name}</div>
                              <div className="text-[11px] text-gray-400">{p.designation || 'Staff'}</div>
                            </td>
                            <td className="py-3 px-3 space-y-0.5">
                              <div>{p.email}</div>
                              {p.phone && <div className="text-gray-400">{p.phone}</div>}
                            </td>
                            <td className="py-3 px-3">
                              {isSuperAdmin && !isOwner ? (
                                <select
                                  value={p.role}
                                  onChange={(e) => handleUpdateRole(p.id, e.target.value as CompanyRole)}
                                  disabled={savingId === p.id}
                                  className="border border-gray-200 rounded px-2 py-1 bg-white font-medium text-xs text-gray-800"
                                >
                                  {ASSIGNABLE_STAFF_ROLES.map((r) => (
                                    <option key={r} value={r}>
                                      {ROLE_LABELS[r]}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-semibold text-primary-950">
                                  {isOwner && <Shield className="h-3.5 w-3.5 text-primary-800" />}
                                  {ROLE_LABELS[p.role]}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                                Active
                              </span>
                            </td>
                            {isSuperAdmin && (
                              <td className="py-3 px-3 text-right">
                                {!isOwner ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      onClick={() => handleUpdateStatus(p.id, 'suspended')}
                                      disabled={savingId === p.id}
                                      className="px-2 py-1 text-[11px] border border-amber-300 bg-amber-50 text-amber-800 rounded hover:bg-amber-100"
                                    >
                                      Suspend
                                    </button>
                                    <button
                                      onClick={() => setDeleteTarget(p)}
                                      disabled={savingId === p.id}
                                      className="p-1 text-gray-400 hover:text-red-600 rounded"
                                      title="Deactivate / Remove"
                                    >
                                      <UserX className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-gray-400 italic">Primary Account</span>
                                )}
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Suspended / Deactivated Staff */}
            {otherProfiles.length > 0 && (
              <div className="pt-4 border-t border-gray-100">
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                  Suspended / Inactive Accounts ({otherProfiles.length})
                </h4>
                <div className="space-y-2">
                  {otherProfiles.map((p) => (
                    <div key={p.id} className="p-2.5 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-gray-800">{p.full_name}</span> ({p.email}) —{' '}
                        <span className="text-amber-700 font-medium">{STATUS_LABELS[p.status]}</span>
                      </div>
                      {isSuperAdmin && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleUpdateStatus(p.id, 'active')}
                            disabled={savingId === p.id}
                            className="px-2 py-1 bg-white border border-gray-300 rounded text-emerald-700 font-medium hover:bg-emerald-50"
                          >
                            Reactivate
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete / Deactivate Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Staff Account"
        message={`Are you sure you want to remove "${deleteTarget?.full_name}" from Hassan Construction? They will lose all access to Hassan OS.`}
        confirmLabel="Remove Account"
        destructive
        loading={Boolean(savingId)}
        onConfirm={handleDeleteStaff}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
