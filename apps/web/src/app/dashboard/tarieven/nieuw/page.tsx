'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { getClients } from '@/lib/firestore'
import { TariefForm } from '@/components/forms/TariefForm'

export default function NieuwTariefPage() {
  const { profile } = useAuth()
  const [clients, setClients] = useState<any[]>([])

  useEffect(() => {
    if (!profile?.companyId) return
    getClients(profile.companyId).then(setClients)
  }, [profile?.companyId])

  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Tarief toevoegen</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><TariefForm clients={clients} /></div>
    </div>
  )
}
