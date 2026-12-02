'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrip, deleteTrip } from '@/lib/firestore'
import { RitForm } from '@/components/forms/RitForm'

export function RitDetailClient() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [rit, setRit] = useState<any>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!profile?.companyId) return
    getTrip(profile.companyId, id).then(r => setRit(r ? { ...r, id } : null))
  }, [profile?.companyId, id])

  async function handleDelete() {
    const msg = lang === 'nl' ? 'Rit verwijderen? Dit kan niet ongedaan worden gemaakt.' : 'Delete this trip? This cannot be undone.'
    if (!confirm(msg)) return
    setDeleting(true)
    await deleteTrip(profile!.companyId, id)
    router.push('/dashboard/ritten')
  }

  if (!rit) return <div className="p-8 text-slate-400">{t('loading')}</div>
  return (
    <div className="p-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t('editTrip')}</h1>
        <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-2 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors">
          <Trash2 className="w-4 h-4" />
          {lang === 'nl' ? 'Verwijderen' : 'Delete'}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><RitForm initial={rit} /></div>
    </div>
  )
}
