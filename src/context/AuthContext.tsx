import { useEffect, useState, useCallback, type ReactNode } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '../lib/supabase'
import { AuthContext, type SignUpMetadata } from './authContextDefinition'
import {
  normalizeRole,
  isInternalStaffRole,
  canViewFinancialsRole,
  canManageFinancialsRole,
  type Profile,
} from '../types/profile'
import { fetchMyProfile } from '../services/profileService'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured && Boolean(supabase))

  const loadProfile = useCallback(async (activeUser: User | null) => {
    if (!activeUser || !supabase) {
      setProfile(null)
      return
    }
    const res = await fetchMyProfile()
    if (res.data) {
      const normalizedRole = normalizeRole(res.data.role)
      setProfile({
        ...res.data,
        role: normalizedRole ?? 'employee',
      })
    } else {
      setProfile(null)
    }
  }, [])

  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadProfile(user)
    }
  }, [user, loadProfile])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      const currentUser = session?.user ?? null
      setUser(currentUser)
      if (currentUser) {
        loadProfile(currentUser).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session)
      const currentUser = session?.user ?? null
      setUser(currentUser)
      if (currentUser) {
        await loadProfile(currentUser)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [loadProfile])

  const signIn = async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured' }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error ? error.message : null }
  }

  const signUp = async (email: string, password: string, metadata?: SignUpMetadata) => {
    if (!supabase) return { error: 'Supabase is not configured' }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: metadata?.full_name?.trim() || undefined,
          phone: metadata?.phone?.trim() || undefined,
        },
      },
    })
    if (error) return { error: error.message }
    const needsEmailVerification = !data.session
    return { error: null, needsEmailVerification }
  }

  const signOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setProfile(null)
  }

  const role = normalizeRole(profile?.role)
  const isSuperAdmin = role === 'super_admin' && profile?.status === 'active'
  const isMasterAdmin = isSuperAdmin
  const isActiveStaff = profile?.status === 'active' && isInternalStaffRole(role)
  const isPendingApproval = profile?.status === 'pending_approval'
  const isSuspended = profile?.status === 'suspended'
  const isDeactivated = profile?.status === 'deactivated'
  const canViewFinancials = profile?.status === 'active' && canViewFinancialsRole(role)
  const canManageFinancials = profile?.status === 'active' && canManageFinancialsRole(role)

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        role,
        isMasterAdmin,
        isSuperAdmin,
        isActiveStaff,
        isPendingApproval,
        isSuspended,
        isDeactivated,
        canViewFinancials,
        canManageFinancials,
        loading,
        refreshProfile,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
