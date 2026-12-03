'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getClient, deleteClient } from '@/lib/firestore'
import { KlantForm } from '@/components/forms/KlantForm'

export function KlantDetailClient() {
  const { id: paramId } = useParams<{ id: string }>()
  // Static export serves /_/index.html for all IDs — read real ID from URL as fallback
  const id = useState(() => {
    if (typeof window !== 'undefined' && paramId === '_') {
      const urlId = window.location.pathname.replace(/\/$/, '').split('/').pop()
      if (urlId && urlId !== '_') return urlId
    }
    return paramId
  })[0]
  const router = useRouter()
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [klant, setKlant] = useState<any>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!profile?.companyId) return
    getClient(profile.companyId, id).then(setKlant)
  }, [profile?.companyId, id])

  async function handleDelete() {
    const msg = lang === 'nl' ? `Klant "${klant?.name}" verwijderen? Dit kan niet ongedaan worden gemaakt.` : `Delete client "${klant?.name}"? This cannot be undone.`
    if (!confirm(msg)) return
    setDeleting(true)
    await deleteClient(profile!.companyId, id)
    router.push('/dashboard/klanten')
  }

  if (!klant) return <div className="p-8 text-slate-400">{t('loading')}</div>
  return (
    <div className="p-8 max-w-xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{klant.name}</h1>
        <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-2 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors">
          <Trash2 className="w-4 h-4" />
          {lang === 'nl' ? 'Verwijderen' : 'Delete'}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><KlantForm initial={klant} /></div>
    </div>
  )
}
