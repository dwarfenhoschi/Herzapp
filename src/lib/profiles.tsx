import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from './auth'
import { supabase } from './supabase'

export type Profile = { id: string; household_id: string; display_name: string; avatar_emoji: string; color: string }

type ProfilesState = { me: Profile | null; byId: Record<string, Profile> }
const ProfilesContext = createContext<ProfilesState>({ me: null, byId: {} })

export function ProfilesProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const [state, setState] = useState<ProfilesState>(() => {
    try {
      return JSON.parse(localStorage.getItem('live:profiles') ?? '') as ProfilesState
    } catch {
      return { me: null, byId: {} }
    }
  })

  useEffect(() => {
    if (!session) return
    supabase
      .from('profiles')
      .select('id, household_id, display_name, avatar_emoji, color')
      .then(({ data }) => {
        const byId = Object.fromEntries((data ?? []).map((p) => [p.id, p as Profile]))
        if (!data) return
        const next = { me: byId[session.user.id] ?? null, byId }
        setState(next)
        localStorage.setItem('live:profiles', JSON.stringify(next))
      })
  }, [session])

  return <ProfilesContext.Provider value={state}>{children}</ProfilesContext.Provider>
}

export const useProfiles = () => useContext(ProfilesContext)
