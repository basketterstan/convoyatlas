'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getClients, getTariff } from '@/lib/firestore'
import { TariefForm } from '@/components/forms/TariefForm'

export function TariefDetailClient() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const { t } = useLang()
  const [tarief, setTarief] = useState<any>(null)
  const [clients, setClients] = useState<any[]>([])

  useEffect(() => {
    if (!profile?.companyId) return
    Promise.all([getTariff(profile.companyId, id), getClients(profile.companyId)]).then(([t, c]) => { setTarief(t); setClients(c) })
  }, [profile?.companyId, id])

  if (!tarief) return <div className="p-8 text-slate-400">{t('loading')}</div>
  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">{tarief.name}</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><TariefForm initial={tarief} clients={clients} /></div>
    </div>
  )
}
