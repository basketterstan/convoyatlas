'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Trash2, MapPin, CheckCircle2, Clock, ArrowRight, Navigation } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrip, deleteTrip, updateTripStops } from '@/lib/firestore'
import { RitForm } from '@/components/forms/RitForm'
import { formatDate } from '@/lib/format'

type StopStatus = 'pending' | 'arrived' | 'done'
interface Stop { id: string; address: string; type: 'loading' | 'unloading'; status: StopStatus; waitingMinutes?: number }

const stopCls: Record<StopStatus, string> = {
  pending: 'bg-slate-100 border-slate-200 text-slate-500',
  arrived: 'bg-yellow-50 border-yellow-300 text-yellow-700',
  done: 'bg-green-50 border-green-300 text-green-700',
}
const stopDot: Record<StopStatus, string> = {
  pending: 'bg-slate-300',
  arrived: 'bg-yellow-400',
  done: 'bg-green-500',
}

function DriverTripView({ rit, companyId }: { rit: any; companyId: string }) {
  const { t } = useLang()
  const [stops, setStops] = useState<Stop[]>(rit.stops ?? [])
  const [saving, setSaving] = useState<string | null>(null)

  const date = rit.startTime?.toDate ? rit.startTime.toDate() : rit.startTime ? new Date(rit.startTime) : null

  async function markStop(stopId: string, newStatus: StopStatus) {
    setSaving(stopId)
    const updated = stops.map(s => s.id === stopId ? { ...s, status: newStatus } : s)
    await updateTripStops(companyId, rit.id, updated)
    setStops(updated)
    setSaving(null)
  }

  return (
    <div className="p-6 max-w-lg mx-auto">
      {/* Trip header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 mb-5">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">{t('tripDetails')}</p>
        <div className="space-y-2 text-sm text-slate-700">
          {date && <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" />{formatDate(date)}</div>}
          {rit.clientName && <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-slate-400" />{rit.clientName}</div>}
          {rit.startAddress && (
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <span>{rit.startAddress}</span>
              {rit.endAddress && <><ArrowRight className="w-3 h-3 text-slate-300" /><span>{rit.endAddress}</span></>}
            </div>
          )}
          {rit.distanceKm && <div className="text-slate-500">{rit.distanceKm} km</div>}
          {rit.notes && <div className="text-slate-500 italic">{rit.notes}</div>}
        </div>
      </div>

      {/* Stops */}
      <div>
        <h2 className="text-base font-semibold text-slate-800 mb-3">{t('myStops')}</h2>
        {stops.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-slate-400 text-sm">{t('noStops')}</div>
        ) : (
          <div className="space-y-3">
            {stops.map((stop, i) => (
              <div key={stop.id} className={`rounded-xl border p-4 ${stopCls[stop.status]}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <div className={`w-3 h-3 rounded-full flex-shrink-0 mt-1 ${stopDot[stop.status]}`} />
                    <div className="flex-1">
                      <p className="text-xs font-semibold uppercase tracking-wide mb-0.5">
                        {stop.type === 'loading' ? t('stopLoading') : t('stopUnloading')} {i + 1}
                      </p>
                      <p className="text-sm font-medium text-slate-800">{stop.address}</p>
                      <p className="text-xs mt-0.5 capitalize">
                        {stop.status === 'pending' ? t('stopPending') : stop.status === 'arrived' ? t('stopArrived') : t('stopDone')}
                      </p>
                      {stop.address && (
                        <a
                          href={`https://maps.google.com/?q=${encodeURIComponent(stop.address)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 mt-1.5"
                        >
                          <Navigation className="w-3 h-3" />{t('navigateTo')}
                        </a>
                      )}
                      {stop.status !== 'pending' && (
                        <div className="mt-2 flex items-center gap-2">
                          <label className="text-xs text-slate-500">{t('waitingTime')}:</label>
                          <input
                            type="number"
                            min="0"
                            value={stop.waitingMinutes ?? ''}
                            onChange={e => {
                              const updated = stops.map(s => s.id === stop.id ? { ...s, waitingMinutes: Number(e.target.value) || 0 } : s)
                              setStops(updated)
                              updateTripStops(companyId, rit.id, updated)
                            }}
                            className="w-16 px-2 py-1 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {stop.status === 'pending' && (
                      <button onClick={() => markStop(stop.id, 'arrived')} disabled={saving === stop.id} className="text-xs px-2.5 py-1.5 bg-yellow-400 hover:bg-yellow-500 text-yellow-900 rounded-lg font-medium disabled:opacity-50 transition-colors">
                        {saving === stop.id ? '...' : t('markArrived')}
                      </button>
                    )}
                    {stop.status === 'arrived' && (
                      <button onClick={() => markStop(stop.id, 'done')} disabled={saving === stop.id} className="text-xs px-2.5 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg font-medium disabled:opacity-50 transition-colors">
                        {saving === stop.id ? '...' : t('markDone')}
                      </button>
                    )}
                    {stop.status === 'done' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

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
    const msg = lang === 'nl' ? 'Rit verwijderen? Dit kan niet ongedaan worden gemaakt.'
      : lang === 'fr' ? 'Supprimer ce trajet ? Cette action est irréversible.'
      : 'Delete this trip? This cannot be undone.'
    if (!confirm(msg)) return
    setDeleting(true)
    await deleteTrip(profile!.companyId, id)
    router.push('/dashboard/ritten')
  }

  if (!rit) return <div className="p-8 text-slate-400">{t('loading')}</div>

  // Drivers see a simplified stop-status view
  if (profile?.role === 'driver') {
    return <DriverTripView rit={rit} companyId={profile.companyId} />
  }

  return (
    <div className="p-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t('editTrip')}</h1>
        <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-2 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors">
          <Trash2 className="w-4 h-4" />
          {t('deleteVehicle')}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><RitForm initial={rit} /></div>
    </div>
  )
}
