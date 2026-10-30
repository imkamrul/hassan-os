import { createContext } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import type { Profile, CompanyRole } from '../types/profile'

export interface AuthContextType {
  user: User | null
  session: Session | null
  profile: Profile | null
  role: CompanyRole | null
  isMasterAdmin: boolean
  isActiveStaff: boolean
  isPendingApproval: boolean
  loading: boolean
  refreshProfile: () => Promise<void>
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string) => Promise<{ error: string | null; needsEmailVerification?: boolean }>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
