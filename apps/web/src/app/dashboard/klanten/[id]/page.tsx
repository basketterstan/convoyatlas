'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { getClient } from '@/lib/firestore'
import { KlantForm } from '@/components/forms/KlantForm'

export default function KlantDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const [klant, setKlant] = useState<any>(null)

  useEffect(() => {
    if (!profile?.companyId) return
    getClient(profile.companyId, id).then(setKlant)
  }, [profile?.companyId, id])

  if (!klant) return <div className="p-8 text-slate-400">Laden...</div>
  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">{klant.name}</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><KlantForm initial={klant} /></div>
    </div>
  )
}
