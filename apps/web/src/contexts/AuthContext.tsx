'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { getProfile, getInvitation, markInvitationRegistered } from '@/lib/firestore'

interface Profile {
  id: string
  companyId: string
  fullName: string
  role: 'admin' | 'driver' | 'planner'
  [key: string]: any
}

interface AuthContextValue {
  user: User | null
  profile: Profile | null
  loading: boolean
}

const AuthContext = createContext<AuthContextValue>({ user: null, profile: null, loading: true })

function cacheKey(uid: string) { return `ca_profile_${uid}` }

export function saveProfileCache(uid: string, profile: Profile) {
  try { localStorage.setItem(cacheKey(uid), JSON.stringify(profile)) } catch {}
}

function loadProfileCache(uid: string): Profile | null {
  try {
    const raw = localStorage.getItem(cacheKey(uid))
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

function clearProfileCache(uid: string) {
  try { localStorage.removeItem(cacheKey(uid)) } catch {}
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Safety timeout: if Firebase Auth doesn't respond in 6s (e.g. on native iOS),
    // unblock the UI so the redirect to /login can happen.
    const timeout = setTimeout(() => setLoading(false), 6000)

    const unsub = onAuthStateChanged(auth, async (u) => {
      clearTimeout(timeout)
      setUser(u)
      if (u) {
        try {
          const prof = await getProfile(u.uid)
          if (prof) {
            const p = prof as Profile
            setProfile(p)
            saveProfileCache(u.uid, p)
            if ((p.role === 'driver' || p.role === 'planner') && u.email) {
              getInvitation(u.email.toLowerCase()).then(inv => {
                if (inv?.status === 'pending') {
                  markInvitationRegistered(u.email!.toLowerCase(), u.uid, p.fullName, p.companyId, p.role as 'driver' | 'planner').catch(() => {})
                }
              }).catch(() => {})
            }
          } else {
            const cached = loadProfileCache(u.uid)
            setProfile(cached)
          }
        } catch {
          const cached = loadProfileCache(u.uid)
          setProfile(cached)
        }
      } else {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => { clearTimeout(timeout); unsub() }
  }, [])

  return <AuthContext.Provider value={{ user, profile, loading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
