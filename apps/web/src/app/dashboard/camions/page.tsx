'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Truck, Layers, ChevronRight, AlertTriangle, AlertCircle } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getVehicles } from '@/lib/firestore'

function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const diff = new Date(dateStr).getTime() - new Date().setHours(0, 0, 0, 0)
  return Math.ceil(diff / 86400000)
}

function MaintenanceBadge({ days, label }: { days: number; label: string }) {
  const overdue = days < 0
  const soon = days >= 0 && days <= 30
  if (!overdue && !soon) return null
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${overdue ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
      {overdue ? <AlertCircle className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
      {label}
    </span>
  )
}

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

  const alerts = vehicles.flatMap(v =>
    [
      { key: 'nextInspection', label: `${v.name} — ${t('nextInspection')}`, days: daysUntil(v.nextInspection) },
      { key: 'nextMaintenance', label: `${v.name} — ${t('nextMaintenance')}`, days: daysUntil(v.nextMaintenance) },
      { key: 'insuranceExpiry', label: `${v.name} — ${t('insuranceExpiry')}`, days: daysUntil(v.insuranceExpiry) },
    ].filter(a => a.days !== null && a.days <= 30)
  )

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t('fleetTitle')}</h1>
        <Link href="/dashboard/camions/nieuw" className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors">
          <Plus className="w-4 h-4" />
          {t('newVehicle')}
        </Link>
      </div>

      {alerts.length > 0 && (
        <div className="mb-5 bg-amber-50 border border-amber-200 rounded-xl p-4">
          <p className="text-sm font-semibold text-amber-800 mb-2">{t('maintenanceAlerts')}</p>
          <ul className="space-y-1">
            {alerts.map((a, i) => (
              <li key={i} className="text-sm text-amber-700 flex items-center gap-2">
                {a.days! < 0
                  ? <><AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" /><span>{a.label} — <span className="font-medium text-red-600">{t('overdueAlert')}</span></span></>
                  : <><AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" /><span>{a.label} — <span className="font-medium">{t('dueIn')} {a.days} {t('days')}</span></span></>
                }
              </li>
            ))}
          </ul>
        </div>
      )}

      {vehicles.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Truck className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>{t('noVehiclesYet')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map(v => {
            const inspDays = daysUntil(v.nextInspection)
            const maintDays = daysUntil(v.nextMaintenance)
            const insDays = daysUntil(v.insuranceExpiry)
            const hasAlert = [inspDays, maintDays, insDays].some(d => d !== null && d <= 30)
            return (
              <Link key={v.id} href={`/dashboard/camions/${v.id}`} className={`bg-white rounded-xl border p-5 hover:shadow-sm transition-all group ${hasAlert ? 'border-amber-300 hover:border-amber-400' : 'border-slate-200 hover:border-blue-300'}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg transition-colors ${hasAlert ? 'bg-amber-50' : 'bg-slate-100 group-hover:bg-blue-50'}`}>
                      {v.type === 'trailer' ? <Layers className={`w-5 h-5 ${hasAlert ? 'text-amber-600' : 'text-slate-600'}`} /> : <Truck className={`w-5 h-5 ${hasAlert ? 'text-amber-600' : 'text-slate-600'}`} />}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{v.name}</p>
                      {v.licensePlate && <p className="text-sm text-slate-500 font-mono">{v.licensePlate}</p>}
                    </div>
                  </div>
                  <ChevronRight className={`w-5 h-5 mt-1 transition-colors ${hasAlert ? 'text-amber-400' : 'text-slate-300 group-hover:text-blue-500'}`} />
                </div>
                {(v.brand || v.model || v.year) && (
                  <p className="mt-3 text-sm text-slate-500">{[v.brand, v.model, v.year].filter(Boolean).join(' · ')}</p>
                )}
                {hasAlert && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {inspDays !== null && inspDays <= 30 && <MaintenanceBadge days={inspDays} label={inspDays < 0 ? `${t('nextInspection')} ${t('overdueAlert')}` : `${t('nextInspection')}: ${t('dueIn')} ${inspDays} ${t('days')}`} />}
                    {maintDays !== null && maintDays <= 30 && <MaintenanceBadge days={maintDays} label={maintDays < 0 ? `${t('nextMaintenance')} ${t('overdueAlert')}` : `${t('nextMaintenance')}: ${t('dueIn')} ${maintDays} ${t('days')}`} />}
                    {insDays !== null && insDays <= 30 && <MaintenanceBadge days={insDays} label={insDays < 0 ? `${t('insuranceExpiry')} ${t('overdueAlert')}` : `${t('insuranceExpiry')}: ${t('dueIn')} ${insDays} ${t('days')}`} />}
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
