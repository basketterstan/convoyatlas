'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, UserCircle, Route, TrendingUp, Clock, MapPin, CheckCircle2, Download } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getRegisteredDriverByUid, getAllDriverTrips } from '@/lib/firestore'
import { formatDate, formatDuration, formatCurrency } from '@/lib/format'

const statusCls: Record<string, string> = {
  in_progress: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-green-100 text-green-700',
  invoiced: 'bg-blue-100 text-blue-700',
}

function calcTripSubtotal(r: any): number {
  const tar = r.tariff
  if (!tar) return 0
  const km = r.distanceKm ?? 0
  const mins = r.durationMinutes ?? 0
  return (
    km * tar.pricePerKm +
    (mins / 60) * tar.hourlyRate +
    (r.loadingStops ?? 0) * tar.loadingSurcharge +
    (r.unloadingStops ?? 0) * tar.unloadingSurcharge +
    (r.fuelSurcharge ? tar.fuelSurcharge : 0)
  )
}

export function DriverDetailClient({
  driverId: propId,
  driverEmail: propEmail,
  driverFullName: propFullName,
  onClose,
}: {
  driverId?: string
  driverEmail?: string
  driverFullName?: string
  onClose?: () => void
} = {}) {
  const params = useParams<{ id: string }>()
  // Static export serves /_/index.html for all IDs — read real ID from URL as fallback
  const [urlId] = useState(() => {
    const paramId = params.id
    if (typeof window !== 'undefined' && paramId === '_') {
      const seg = window.location.pathname.replace(/\/$/, '').split('/').pop()
      if (seg && seg !== '_') return seg
    }
    return paramId
  })
  const id = propId ?? urlId
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [driver, setDriver] = useState<any>(propEmail && propFullName ? { id, email: propEmail, fullName: propFullName } : null)
  const [trips, setTrips] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    setTrips([])
    if (!profile?.companyId || !id) { setLoading(false); return }

    if (propEmail && propFullName) {
      // Driver info already known — only fetch trips
      setDriver({ id, email: propEmail, fullName: propFullName })
      getAllDriverTrips(profile.companyId, id)
        .then(setTrips)
        .catch(() => {})
        .finally(() => setLoading(false))
    } else {
      Promise.all([
        getRegisteredDriverByUid(id),
        getAllDriverTrips(profile.companyId, id),
      ])
        .then(([d, t]) => { setDriver(d); setTrips(t) })
        .catch(() => {})
        .finally(() => setLoading(false))
    }
  }, [profile?.companyId, id])

  if (loading) return <div className="p-8 text-slate-400 text-sm">{t('loading')}</div>
  if (!driver) return (
    <div className="p-8">
      {onClose ? (
        <button onClick={onClose} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-6">
          <ArrowLeft className="w-4 h-4" />{t('backToDrivers')}
        </button>
      ) : (
        <Link href="/dashboard/chauffeurs" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-6">
          <ArrowLeft className="w-4 h-4" />{t('backToDrivers')}
        </Link>
      )}
      <p className="text-slate-500">{t('driverNotFound')}</p>
    </div>
  )

  const totalKm = trips.reduce((s, r) => s + (r.distanceKm ?? 0), 0)
  const totalMins = trips.reduce((s, r) => s + (r.durationMinutes ?? 0), 0)
  const totalRevenue = trips.reduce((s, r) => s + calcTripSubtotal(r), 0)
  const completedCount = trips.filter(r => r.status === 'completed' || r.status === 'invoiced').length

  // Monthly payroll breakdown
  const monthlyMap: Record<string, { km: number; mins: number; revenue: number; count: number }> = {}
  trips.forEach(r => {
    const d = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
    if (!d) return
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    if (!monthlyMap[key]) monthlyMap[key] = { km: 0, mins: 0, revenue: 0, count: 0 }
    monthlyMap[key].km += r.distanceKm ?? 0
    monthlyMap[key].mins += r.durationMinutes ?? 0
    monthlyMap[key].revenue += calcTripSubtotal(r)
    monthlyMap[key].count++
  })
  const months = Object.entries(monthlyMap).sort((a, b) => b[0].localeCompare(a[0]))

  function exportCsv() {
    const header = [t('month'), t('tripsMonth'), t('kmMonth'), t('hoursMonth'), t('revenueMonth')]
    const rows = months.map(([m, v]) => [m, v.count, v.km, (v.mins / 60).toFixed(2), v.revenue.toFixed(2)])
    const csv = [header, ...rows].map(r => r.join(';')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${driver.fullName.replace(/ /g,'_')}_payroll.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const stats = [
    {
      icon: <Route className="w-5 h-5 text-blue-500" />,
      label: t('totalTrips'),
      value: trips.length.toString(),
    },
    {
      icon: <MapPin className="w-5 h-5 text-indigo-500" />,
      label: 'km',
      value: `${totalKm.toLocaleString()} km`,
    },
    {
      icon: <Clock className="w-5 h-5 text-violet-500" />,
      label: t('hoursDriver'),
      value: totalMins > 0 ? formatDuration(totalMins) : '—',
    },
    {
      icon: <TrendingUp className="w-5 h-5 text-emerald-500" />,
      label: t('revenue'),
      value: totalRevenue > 0 ? formatCurrency(totalRevenue) : '—',
    },
    {
      icon: <CheckCircle2 className="w-5 h-5 text-green-500" />,
      label: t('completedTrips'),
      value: `${completedCount} / ${trips.length}`,
    },
    {
      icon: <MapPin className="w-5 h-5 text-slate-400" />,
      label: t('avgPerTrip'),
      value: trips.length > 0 ? `${Math.round(totalKm / trips.length)} km` : '—',
    },
  ]

  return (
    <div className="p-8">
      {onClose ? (
        <button onClick={onClose} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-6">
          <ArrowLeft className="w-4 h-4" />{t('backToDrivers')}
        </button>
      ) : (
        <Link href="/dashboard/chauffeurs" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-6">
          <ArrowLeft className="w-4 h-4" />{t('backToDrivers')}
        </Link>
      )}

      <div className="flex items-center gap-4 mb-8">
        <div className="w-14 h-14 bg-blue-50 rounded-full flex items-center justify-center">
          <UserCircle className="w-9 h-9 text-blue-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{driver.fullName}</h1>
          <p className="text-slate-500 text-sm mt-0.5">{driver.email}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-10">
        {stats.map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center gap-2 mb-2">{s.icon}<span className="text-xs font-medium text-slate-500 uppercase tracking-wide">{s.label}</span></div>
            <div className="text-2xl font-bold text-slate-900">{s.value}</div>
          </div>
        ))}
      </div>

      {months.length > 0 && (
        <div className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-800">{t('monthlyBreakdown')}</h2>
            <button onClick={exportCsv} className="inline-flex items-center gap-1.5 text-sm text-slate-600 border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-slate-50 transition-colors">
              <Download className="w-4 h-4" />{t('exportCsv')}
            </button>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>{[t('month'), t('tripsMonth'), t('kmMonth'), t('hoursMonth'), t('revenueMonth')].map(h => <th key={h} className="px-6 py-3 font-medium text-slate-600 text-left">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {months.map(([m, v]) => (
                  <tr key={m} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-medium text-slate-900">{m}</td>
                    <td className="px-6 py-3.5 text-slate-700">{v.count}</td>
                    <td className="px-6 py-3.5 text-slate-700">{v.km.toLocaleString()} km</td>
                    <td className="px-6 py-3.5 text-slate-700">{formatDuration(v.mins)}</td>
                    <td className="px-6 py-3.5 text-slate-700">{formatCurrency(v.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <h2 className="text-lg font-semibold text-slate-800 mb-4">{t('allTrips')}</h2>

      {trips.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Route className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">{t('noTripsYet')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {[t('date'), t('client'), t('distance'), t('duration'), t('cost'), t('status')].map(h => (
                  <th key={h} className="px-6 py-3 font-medium text-slate-600 text-left">{h}</th>
                ))}
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trips.map(r => {
                const sub = calcTripSubtotal(r)
                const tar = r.tariff
                const total = sub * (1 + ((tar?.vatRate ?? 21) / 100))
                const cls = statusCls[r.status] ?? 'bg-slate-100 text-slate-600'
                const statusLabel =
                  r.status === 'in_progress' ? t('inProgress') :
                  r.status === 'completed' ? t('completed') :
                  r.status === 'invoiced' ? t('invoiced') : r.status
                const date = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 text-slate-700">{date ? formatDate(date) : '—'}</td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{r.clientName ?? '—'}</td>
                    <td className="px-6 py-3.5">{r.distanceKm ? `${r.distanceKm} km` : '—'}</td>
                    <td className="px-6 py-3.5">{r.durationMinutes ? formatDuration(r.durationMinutes) : '—'}</td>
                    <td className="px-6 py-3.5">{sub > 0 ? formatCurrency(total) : '—'}</td>
                    <td className="px-6 py-3.5">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{statusLabel}</span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link href={`/dashboard/ritten/${r.id}`} className="text-blue-600 hover:underline">{t('open')}</Link>
                    </td>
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
