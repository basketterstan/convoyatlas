'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getCompany } from '@/lib/firestore'
import { BedrijfForm } from '@/components/forms/BedrijfForm'

export default function InstellingenPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const [company, setCompany] = useState<any>(null)

  useEffect(() => {
    if (!profile?.companyId) return
    getCompany(profile.companyId).then(setCompany)
  }, [profile?.companyId])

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
