'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { signOut } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { Sidebar } from '@/components/ui/Sidebar'
import { DriverLayout } from '@/components/driver/DriverLayout'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth()
  const { t } = useLang()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) router.replace('/login')
    if (!loading && user && profile === null) {
      // Profile ontbreekt — Auth account bestaat maar Firestore profiel niet.
      // Stuur naar register om het account te voltooien, zonder uitloggen.
      router.replace('/register')
    }
  }, [user, profile, loading, router])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-slate-400 text-sm">{t('loading')}</div>
      </div>
    )
  }

  if (!user) return null

  if (profile?.role === 'driver') {
    return <DriverLayout>{children}</DriverLayout>
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  )
}
