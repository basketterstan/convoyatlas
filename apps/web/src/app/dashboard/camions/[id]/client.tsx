'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Trash2, ArrowLeft } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getVehicle, deleteVehicle } from '@/lib/firestore'
import { CamionForm } from '@/components/forms/CamionForm'

export function CamionDetailClient() {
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
  const { t } = useLang()
  const [vehicle, setVehicle] = useState<any>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!profile?.companyId) return
    getVehicle(profile.companyId, id).then(setVehicle)
  }, [profile?.companyId, id])

  async function handleDelete() {
    const msg = `${t('deleteVehicle')} "${vehicle?.name}"?`
    if (!confirm(msg)) return
    setDeleting(true)
    await deleteVehicle(profile!.companyId, id)
    router.push('/dashboard/camions')
  }

  if (!vehicle) return <div className="p-8 text-slate-400">{t('loading')}</div>

  return (
    <div className="p-8 max-w-xl">
      <Link href="/dashboard/camions" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-6">
        <ArrowLeft className="w-4 h-4" />
        {t('backToFleet')}
      </Link>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{vehicle.name}</h1>
        <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-2 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors">
          <Trash2 className="w-4 h-4" />
          {t('deleteVehicle')}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <CamionForm initial={{ ...vehicle, id }} />
      </div>
    </div>
  )
}
