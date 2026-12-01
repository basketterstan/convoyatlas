'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getClient } from '@/lib/firestore'
import { KlantForm } from '@/components/forms/KlantForm'

export function KlantDetailClient() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const { t } = useLang()
  const [klant, setKlant] = useState<any>(null)

  useEffect(() => {
    if (!profile?.companyId) return
    getClient(profile.companyId, id).then(setKlant)
  }, [profile?.companyId, id])

  if (!klant) return <div className="p-8 text-slate-400">{t('loading')}</div>
  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">{klant.name}</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><KlantForm initial={klant} /></div>
    </div>
  )
}
