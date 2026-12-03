'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { Plus, Truck, Layers, AlertTriangle, AlertCircle, X } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getVehicles, getVehicle } from '@/lib/firestore'
import { CamionForm } from '@/components/forms/CamionForm'

function daysUntil(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  const target = new Date(y, m - 1, d)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

function daysLabel(days: number, lang: string): string {
  if (days === 0) return lang === 'nl' ? 'Vandaag' : lang === 'fr' ? "Aujourd'hui" : 'Today'
  if (days === 1) return lang === 'nl' ? 'Over 1 dag' : lang === 'fr' ? 'Dans 1 jour' : 'In 1 day'
  if (days < 0) return lang === 'nl' ? `${Math.abs(days)} dagen geleden` : lang === 'fr' ? `Il y a ${Math.abs(days)} jours` : `${Math.abs(days)} days ago`
  return lang === 'nl' ? `Over ${days} dagen` : lang === 'fr' ? `Dans ${days} jours` : `In ${days} days`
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

const statusColor: Record<string, string> = {
  available: 'bg-green-100 text-green-700',
  in_use: 'bg-blue-100 text-blue-700',
  maintenance: 'bg-amber-100 text-amber-700',
}

export default function CamionsPage() {
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [vehicles, setVehicles] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [panel, setPanel] = useState<{ vehicleId: string } | null>(null)
  const [panelVehicle, setPanelVehicle] = useState<any | null>(null)
  const [panelLoading, setPanelLoading] = useState(false)

  const load = useCallback(async () => {
    if (!profile?.companyId) return
    const v = await getVehicles(profile.companyId)
    setVehicles(v)
    setLoading(false)
  }, [profile?.companyId])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!panel || !profile?.companyId) { setPanelVehicle(null); return }
    setPanelLoading(true)
    getVehicle(profile.companyId, panel.vehicleId).then(v => {
      setPanelVehicle(v)
      setPanelLoading(false)
    })
  }, [panel, profile?.companyId])

  if (loading) return <div className="p-8 text-slate-400">{t('loading')}</div>

  const alerts = vehicles.flatMap(v =>
    [
      { key: 'nextInspection', label: `${v.name} — ${t('nextInspection')}`, days: daysUntil(v.nextInspection) },
      { key: 'nextMaintenance', label: `${v.name} — ${t('nextMaintenance')}`, days: daysUntil(v.nextMaintenance) },
      { key: 'insuranceExpiry', label: `${v.name} — ${t('insuranceExpiry')}`, days: daysUntil(v.insuranceExpiry) },
    ].filter(a => a.days !== null && a.days! <= 30)
  )

  return (
    <div className="flex h-full overflow-hidden">
      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-8">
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
                    : <><AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" /><span>{a.label} — <span className="font-medium">{daysLabel(a.days!, lang)}</span></span></>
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
              const isActive = panel?.vehicleId === v.id
              return (
                <button
                  key={v.id}
                  onClick={() => setPanel(isActive ? null : { vehicleId: v.id })}
                  className={`text-left bg-white rounded-xl border p-5 hover:shadow-sm transition-all w-full ${isActive ? 'border-blue-500 ring-1 ring-blue-400' : hasAlert ? 'border-amber-300 hover:border-amber-400' : 'border-slate-200 hover:border-blue-300'}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg transition-colors ${isActive ? 'bg-blue-50' : hasAlert ? 'bg-amber-50' : 'bg-slate-100'}`}>
                        {v.type === 'trailer'
                          ? <Layers className={`w-5 h-5 ${isActive ? 'text-blue-600' : hasAlert ? 'text-amber-600' : 'text-slate-600'}`} />
                          : <Truck className={`w-5 h-5 ${isActive ? 'text-blue-600' : hasAlert ? 'text-amber-600' : 'text-slate-600'}`} />
                        }
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900">{v.name}</p>
                        {v.licensePlate && <p className="text-sm text-slate-500 font-mono">{v.licensePlate}</p>}
                      </div>
                    </div>
                    {v.vehicleStatus && (
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${statusColor[v.vehicleStatus] ?? 'bg-slate-100 text-slate-600'}`}>
                        {v.vehicleStatus === 'available' ? t('statusAvailable') : v.vehicleStatus === 'in_use' ? t('statusInUse') : t('statusMaintenance')}
                      </span>
                    )}
                  </div>
                  {(v.brand || v.model || v.year) && (
                    <p className="mt-3 text-sm text-slate-500">{[v.brand, v.model, v.year].filter(Boolean).join(' · ')}</p>
                  )}
                  {v.currentDriverName && (
                    <p className="mt-1 text-xs text-slate-400">{v.currentDriverName}</p>
                  )}
                  {hasAlert && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {inspDays !== null && inspDays <= 30 && <MaintenanceBadge days={inspDays} label={inspDays < 0 ? `${t('nextInspection')} ${t('overdueAlert')}` : `${t('nextInspection')}: ${daysLabel(inspDays, lang)}`} />}
                      {maintDays !== null && maintDays <= 30 && <MaintenanceBadge days={maintDays} label={maintDays < 0 ? `${t('nextMaintenance')} ${t('overdueAlert')}` : `${t('nextMaintenance')}: ${daysLabel(maintDays, lang)}`} />}
                      {insDays !== null && insDays <= 30 && <MaintenanceBadge days={insDays} label={insDays < 0 ? `${t('insuranceExpiry')} ${t('overdueAlert')}` : `${t('insuranceExpiry')}: ${daysLabel(insDays, lang)}`} />}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Side panel */}
      {panel && (
        <div className="w-[520px] flex-shrink-0 border-l border-slate-200 bg-white flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 flex-shrink-0">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{panelVehicle?.name ?? t('loading')}</h2>
              {panelVehicle?.licensePlate && <p className="text-xs text-slate-500 font-mono mt-0.5">{panelVehicle.licensePlate}</p>}
            </div>
            <button onClick={() => setPanel(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            {panelLoading ? (
              <div className="text-slate-400 text-sm">{t('loading')}</div>
            ) : panelVehicle ? (
              <CamionForm
                initial={{
                  id: panelVehicle.id,
                  name: panelVehicle.name,
                  licensePlate: panelVehicle.licensePlate ?? '',
                  type: panelVehicle.type ?? 'truck',
                  brand: panelVehicle.brand ?? '',
                  model: panelVehicle.model ?? '',
                  year: panelVehicle.year ?? '',
                  notes: panelVehicle.notes ?? '',
                  nextInspection: panelVehicle.nextInspection ?? '',
                  nextMaintenance: panelVehicle.nextMaintenance ?? '',
                  insuranceExpiry: panelVehicle.insuranceExpiry ?? '',
                  tachographExpiry: panelVehicle.tachographExpiry ?? '',
                  insurancePolicyNumber: panelVehicle.insurancePolicyNumber ?? '',
                  vehicleStatus: panelVehicle.vehicleStatus ?? 'available',
                  fuelType: panelVehicle.fuelType ?? 'diesel',
                  mileage: panelVehicle.mileage != null ? String(panelVehicle.mileage) : '',
                  maxWeight: panelVehicle.maxWeight != null ? String(panelVehicle.maxWeight) : '',
                  loadVolume: panelVehicle.loadVolume != null ? String(panelVehicle.loadVolume) : '',
                  maxPallets: panelVehicle.maxPallets != null ? String(panelVehicle.maxPallets) : '',
                  currentDriverId: panelVehicle.currentDriverId ?? '',
                }}
                onSuccess={() => { setPanel(null); load() }}
                onCancel={() => setPanel(null)}
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
