'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrip } from '@/lib/firestore'
import { RitForm } from '@/components/forms/RitForm'

export function RitDetailClient() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const { t } = useLang()
  const [rit, setRit] = useState<any>(null)

  useEffect(() => {
    if (!profile?.companyId) return
    getTrip(profile.companyId, id).then(r => setRit(r ? { ...r, id } : null))
  }, [profile?.companyId, id])

  if (!rit) return <div className="p-8 text-slate-400">{t('loading')}</div>
  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Rit bewerken</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><RitForm initial={rit} /></div>
    </div>
  )
}
