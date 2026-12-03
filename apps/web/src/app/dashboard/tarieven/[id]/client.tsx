'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getClients, getTariff, deleteTariff } from '@/lib/firestore'
import { TariefForm } from '@/components/forms/TariefForm'

export function TariefDetailClient() {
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
  const [tarief, setTarief] = useState<any>(null)
  const [clients, setClients] = useState<any[]>([])
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!profile?.companyId) return
    Promise.all([getTariff(profile.companyId, id), getClients(profile.companyId)]).then(([tar, c]) => { setTarief(tar); setClients(c) })
  }, [profile?.companyId, id])

  async function handleDelete() {
    const msg = lang === 'nl' ? `Tarief "${tarief?.name}" verwijderen? Dit kan niet ongedaan worden gemaakt.` : `Delete rate "${tarief?.name}"? This cannot be undone.`
    if (!confirm(msg)) return
    setDeleting(true)
    await deleteTariff(profile!.companyId, id)
    router.push('/dashboard/tarieven')
  }

  if (!tarief) return <div className="p-8 text-slate-400">{t('loading')}</div>
  return (
    <div className="p-8 max-w-xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{tarief.name}</h1>
        <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-2 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors">
          <Trash2 className="w-4 h-4" />
          {lang === 'nl' ? 'Verwijderen' : 'Delete'}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><TariefForm initial={tarief} clients={clients} /></div>
    </div>
  )
}
