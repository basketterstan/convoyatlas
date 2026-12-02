'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { getProfile, getInvitation, markInvitationRegistered } from '@/lib/firestore'

interface Profile {
  id: string
  companyId: string
  fullName: string
  role: 'admin' | 'driver'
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
    return onAuthStateChanged(auth, async (u) => {
      setUser(u)
      if (u) {
        try {
          const prof = await getProfile(u.uid)
          if (prof) {
            const p = prof as Profile
            setProfile(p)
            saveProfileCache(u.uid, p)
            // Self-heal: if a driver profile exists but the invitation is still 'pending',
            // mark it registered so they appear correctly on the admin drivers page.
            if (p.role === 'driver' && u.email) {
              const inv = await getInvitation(u.email.toLowerCase())
              if (inv?.status === 'pending') {
                markInvitationRegistered(u.email.toLowerCase(), u.uid, p.fullName, p.companyId).catch(() => {})
              }
            }
          } else {
            // Profile doesn't exist in Firestore — check localStorage
            const cached = loadProfileCache(u.uid)
            setProfile(cached)
          }
        } catch {
          // Firestore read blocked — fall back to localStorage cache
          const cached = loadProfileCache(u.uid)
          setProfile(cached)
        }
      } else {
        setProfile(null)
      }
      setLoading(false)
    })
  }, [])

  return <AuthContext.Provider value={{ user, profile, loading }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
