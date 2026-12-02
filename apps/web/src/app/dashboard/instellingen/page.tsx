'use client'

import { useEffect, useState } from 'react'
import { signOut } from 'firebase/auth'
import { useRouter } from 'next/navigation'
import { auth } from '@/lib/firebase'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getCompany } from '@/lib/firestore'
import { BedrijfForm } from '@/components/forms/BedrijfForm'
import { LogOut, User, Truck, Globe } from 'lucide-react'

function DriverProfile() {
  const { profile } = useAuth()
  const { lang, setLang } = useLang()
  const router = useRouter()
  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  async function handleSignOut() {
    await signOut(auth)
    router.replace('/login')
  }

  const initials = profile?.fullName
    ?.split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) ?? '?'

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <div className="bg-slate-900 text-white px-5 pt-12 pb-8">
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-3">
            <span className="text-white font-bold text-xl">{initials}</span>
          </div>
          <h1 className="text-lg font-bold">{profile?.fullName}</h1>
          <p className="text-slate-400 text-sm mt-0.5">{profile?.email}</p>
          <span className="mt-2 text-xs bg-slate-700 text-slate-300 px-2.5 py-1 rounded-full font-medium">
            {lbl('Chauffeur', 'Chauffeur', 'Driver')}
          </span>
        </div>
      </div>

      <div className="px-4 py-5 space-y-3">
        {/* Language */}
        <div className="bg-white rounded-2xl shadow-sm px-4 py-3">
          <div className="flex items-center gap-3 mb-3">
            <Globe className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-semibold text-slate-700">{lbl('Taal', 'Langue', 'Language')}</span>
          </div>
          <div className="flex gap-2">
            {(['nl', 'fr', 'en'] as const).map(l => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`flex-1 py-2 rounded-xl text-sm font-semibold border-2 transition-colors ${
                  lang === l ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'
                }`}
              >
                {l === 'nl' ? 'NL' : l === 'fr' ? 'FR' : 'EN'}
              </button>
            ))}
          </div>
        </div>

        {/* Info */}
        <div className="bg-white rounded-2xl shadow-sm divide-y divide-slate-100">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <User className="w-4 h-4 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">{lbl('Naam', 'Nom', 'Name')}</p>
              <p className="text-sm font-semibold text-slate-900">{profile?.fullName}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <Truck className="w-4 h-4 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">{lbl('Rol', 'Rôle', 'Role')}</p>
              <p className="text-sm font-semibold text-slate-900">{lbl('Chauffeur', 'Chauffeur', 'Driver')}</p>
            </div>
          </div>
        </div>

        {/* Sign out */}
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 bg-white text-red-600 font-semibold py-4 rounded-2xl shadow-sm active:bg-red-50 border border-red-100"
        >
          <LogOut className="w-4 h-4" />
          {lbl('Uitloggen', 'Se déconnecter', 'Sign out')}
        </button>
      </div>
    </div>
  )
}

export default function InstellingenPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const [company, setCompany] = useState<any>(null)

  useEffect(() => {
    if (!profile?.companyId) return
    getCompany(profile.companyId).then(setCompany)
  }, [profile?.companyId])

  if (profile?.role === 'driver') {
    return <DriverProfile />
  }

  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">{t('settingsTitle')}</h1>
      <p className="text-slate-500 mb-6">{t('settingsSubtitle')}</p>
      {!company ? <div className="text-slate-400 text-sm">{t('loading')}</div> : (
        <div className="bg-white rounded-xl border border-slate-200 p-6"><BedrijfForm initial={company} /></div>
      )}
    </div>
  )
}
