'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Route, TrendingUp, CheckCircle, Clock, Truck } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrips, getDriverTrips } from '@/lib/firestore'
import { formatDate, formatDuration, formatCurrency } from '@/lib/format'

const statusCls: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-500',
  in_progress: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-green-100 text-green-700',
  invoiced: 'bg-blue-100 text-blue-700',
}

function AdminTripsPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const router = useRouter()
  const [ritten, setRitten] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId) return
    getTrips(profile.companyId, 100).then(d => { setRitten(d); setLoading(false) })
  }, [profile?.companyId])

  const headers = [t('date'), t('client'), t('driver'), t('distance'), t('duration'), t('cost'), t('status'), '']
  const rightAlign = new Set([t('distance'), t('duration'), t('cost')])

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('tripsTitle')}</h1>
          <p className="text-slate-500 mt-1">{ritten.length} {t('trips').toLowerCase()}</p>
        </div>
        <Link href="/dashboard/ritten/nieuw" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors text-sm">
          <Plus className="w-4 h-4" />{t('newTrip')}
        </Link>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="animate-pulse divide-y divide-slate-100">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="px-6 py-4 flex items-center gap-6">
                <div className="h-3 bg-slate-100 rounded w-20" />
                <div className="h-3 bg-slate-100 rounded w-32" />
                <div className="h-3 bg-slate-100 rounded w-24" />
                <div className="h-3 bg-slate-100 rounded w-14 ml-auto" />
                <div className="h-3 bg-slate-100 rounded w-16" />
                <div className="h-5 bg-slate-100 rounded-full w-20" />
              </div>
            ))}
          </div>
        </div>
      ) : !ritten.length ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Route className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-700">{t('noTripsYet')}</h3>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {headers.map(h => (
                  <th key={h} className={`px-6 py-3 font-medium text-slate-600 ${rightAlign.has(h) ? 'text-right' : h === t('status') ? 'text-center' : 'text-left'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ritten.map(r => {
                const tar = r.tariff
                const km = r.distanceKm ?? 0
                const mins = r.durationMinutes ?? 0
                const sub = tar ? km * tar.pricePerKm + (mins / 60) * tar.hourlyRate + (r.loadingStops ?? 0) * tar.loadingSurcharge + (r.unloadingStops ?? 0) * tar.unloadingSurcharge + (r.fuelSurcharge ? tar.fuelSurcharge : 0) : 0
                const total = sub * (1 + ((tar?.vatRate ?? 21) / 100))
                const cls = statusCls[r.status] ?? 'bg-slate-100 text-slate-600'
                const statusLabel = r.status === 'pending' ? t('notStarted') : r.status === 'in_progress' ? t('inProgress') : r.status === 'completed' ? t('completed') : r.status === 'invoiced' ? t('invoiced') : r.status
                const date = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
                return (
                  <tr key={r.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => window.open(`/dashboard/ritten/${r.id}/`, '_blank')}>
                    <td className="px-6 py-3.5 text-slate-700">{date ? formatDate(date) : '—'}</td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{r.clientName ?? '—'}</td>
                    <td className="px-6 py-3.5 text-slate-500">{r.driverName ?? '—'}</td>
                    <td className="px-6 py-3.5 text-right">{km > 0 ? `${km} km` : '—'}</td>
                    <td className="px-6 py-3.5 text-right">{mins > 0 ? formatDuration(mins) : '—'}</td>
                    <td className="px-6 py-3.5 text-right font-medium">{sub > 0 ? formatCurrency(total) : '—'}</td>
                    <td className="px-6 py-3.5 text-center"><span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{statusLabel}</span></td>
                    <td className="px-6 py-3.5 text-right text-blue-600 font-medium">{t('open')}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function DriverTripsPage() {
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [ritten, setRitten] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId || !profile?.id) return
    getDriverTrips(profile.companyId, profile.id, 100).then(d => { setRitten(d); setLoading(false) })
  }, [profile?.companyId, profile?.id])

  const totalKm = ritten.reduce((s, r) => s + (r.distanceKm ?? 0), 0)
  const totalMins = ritten.reduce((s, r) => s + (r.durationMinutes ?? 0), 0)
  const completed = ritten.filter(r => r.status === 'completed' || r.status === 'invoiced').length
  const thisMonth = ritten.filter(r => {
    const d = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
    if (!d) return false
    const now = new Date()
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  })
  const thisMonthKm = thisMonth.reduce((s, r) => s + (r.distanceKm ?? 0), 0)

  const stats = [
    { label: t('totalKm'), value: `${totalKm.toFixed(0)} km`, icon: TrendingUp, color: 'bg-blue-50 text-blue-600' },
    { label: t('kmThisMonth'), value: `${thisMonthKm.toFixed(0)} km`, icon: Truck, color: 'bg-indigo-50 text-indigo-600' },
    { label: t('completedTrips'), value: completed.toString(), icon: CheckCircle, color: 'bg-green-50 text-green-600' },
    { label: t('totalDriveTime'), value: totalMins >= 60 ? `${Math.floor(totalMins / 60)}h ${totalMins % 60}m` : `${totalMins}m`, icon: Clock, color: 'bg-orange-50 text-orange-600' },
  ]

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('myTrips')}</h1>
          <p className="text-slate-500 mt-1">{ritten.length} {t('trips').toLowerCase()}</p>
        </div>
        <Link href="/dashboard/ritten/nieuw" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors text-sm">
          <Plus className="w-4 h-4" />{t('newTrip')}
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-5">
            <div className={`inline-flex p-2.5 rounded-lg ${color} mb-3`}><Icon className="w-5 h-5" /></div>
            <div className="text-2xl font-bold text-slate-900">{value}</div>
            <div className="text-sm text-slate-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="animate-pulse divide-y divide-slate-100">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="px-6 py-4 flex items-center gap-4">
                <div className="h-3 bg-slate-100 rounded w-20" />
                <div className="h-3 bg-slate-100 rounded w-32" />
                <div className="h-3 bg-slate-100 rounded w-16 ml-auto" />
                <div className="h-5 bg-slate-100 rounded-full w-20" />
              </div>
            ))}
          </div>
        </div>
      ) : !ritten.length ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Route className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-700 mb-1">{t('noTripsYet')}</h3>
          <p className="text-slate-400 text-sm mb-4">{t('startLogging')}</p>
          <Link href="/dashboard/ritten/nieuw" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg text-sm">
            <Plus className="w-4 h-4" />{t('newTrip')}
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-900">{t('tripOverview')}</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {ritten.map(r => {
              const km = r.distanceKm ?? 0
              const mins = r.durationMinutes ?? 0
              const cls = statusCls[r.status] ?? 'bg-slate-100 text-slate-600'
              const statusLabel = r.status === 'pending' ? t('notStarted') : r.status === 'in_progress' ? t('inProgress') : r.status === 'completed' ? t('completed') : r.status === 'invoiced' ? t('invoiced') : r.status
              const date = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
              return (
                <Link key={r.id} href={`/dashboard/ritten/${r.id}`} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <Truck className="w-5 h-5 text-slate-500" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-slate-900">{r.clientName ?? '—'}</div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {date ? formatDate(date) : '—'}
                        {km > 0 && ` · ${km} km`}
                        {mins > 0 && ` · ${formatDuration(mins)}`}
                      </div>
                    </div>
                  </div>
                  <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${cls}`}>{statusLabel}</span>
                </Link>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default function RittenPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  if (!profile) return <div className="p-8 text-slate-400">{t('loading')}</div>
  return profile.role === 'driver' ? <DriverTripsPage /> : <AdminTripsPage />
}
