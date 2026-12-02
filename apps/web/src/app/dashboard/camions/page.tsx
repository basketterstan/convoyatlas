'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Truck, Layers, ChevronRight } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getVehicles } from '@/lib/firestore'

export default function CamionsPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const [vehicles, setVehicles] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId) return
    getVehicles(profile.companyId).then(v => { setVehicles(v); setLoading(false) })
  }, [profile?.companyId])

  if (loading) return <div className="p-8 text-slate-400">{t('loading')}</div>

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t('fleetTitle')}</h1>
        <Link href="/dashboard/camions/nieuw" className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
          <Plus className="w-4 h-4" />
          {t('newVehicle')}
        </Link>
      </div>

      {vehicles.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Truck className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>{t('noVehiclesYet')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map(v => (
            <Link key={v.id} href={`/dashboard/camions/${v.id}`} className="bg-white rounded-xl border border-slate-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all group">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-slate-100 rounded-lg group-hover:bg-blue-50 transition-colors">
                    {v.type === 'trailer' ? <Layers className="w-5 h-5 text-slate-600" /> : <Truck className="w-5 h-5 text-slate-600" />}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{v.name}</p>
                    {v.licensePlate && <p className="text-sm text-slate-500 font-mono">{v.licensePlate}</p>}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-300 group-hover:text-blue-500 transition-colors mt-1" />
              </div>
              {(v.brand || v.model || v.year) && (
                <p className="mt-3 text-sm text-slate-500">{[v.brand, v.model, v.year].filter(Boolean).join(' · ')}</p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
