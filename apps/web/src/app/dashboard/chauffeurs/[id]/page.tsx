'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, UserCircle, Route, TrendingUp, Clock, MapPin, CheckCircle2 } from 'lucide-react'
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

export default function DriverDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [driver, setDriver] = useState<any>(null)
  const [trips, setTrips] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId || !id) return
    Promise.all([
      getRegisteredDriverByUid(id),
      getAllDriverTrips(profile.companyId, id),
    ])
      .then(([d, t]) => { setDriver(d); setTrips(t) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [profile?.companyId, id])

  if (loading) return <div className="p-8 text-slate-400 text-sm">{t('loading')}</div>
  if (!driver) return (
    <div className="p-8">
      <Link href="/dashboard/chauffeurs" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-6">
        <ArrowLeft className="w-4 h-4" />
        {lang === 'nl' ? 'Terug naar chauffeurs' : 'Back to drivers'}
      </Link>
      <p className="text-slate-500">{lang === 'nl' ? 'Chauffeur niet gevonden.' : 'Driver not found.'}</p>
    </div>
  )

  const totalKm = trips.reduce((s, r) => s + (r.distanceKm ?? 0), 0)
  const totalMins = trips.reduce((s, r) => s + (r.durationMinutes ?? 0), 0)
  const totalRevenue = trips.reduce((s, r) => s + calcTripSubtotal(r), 0)
  const completedCount = trips.filter(r => r.status === 'completed' || r.status === 'invoiced').length

  const stats = [
    {
      icon: <Route className="w-5 h-5 text-blue-500" />,
      label: lang === 'nl' ? 'Ritten' : 'Trips',
      value: trips.length.toString(),
    },
    {
      icon: <MapPin className="w-5 h-5 text-indigo-500" />,
      label: 'km',
      value: `${totalKm.toLocaleString()} km`,
    },
    {
      icon: <Clock className="w-5 h-5 text-violet-500" />,
      label: lang === 'nl' ? 'Uren gereden' : 'Hours driven',
      value: totalMins > 0 ? formatDuration(totalMins) : '—',
    },
    {
      icon: <TrendingUp className="w-5 h-5 text-emerald-500" />,
      label: lang === 'nl' ? 'Omzet' : 'Revenue',
      value: totalRevenue > 0 ? formatCurrency(totalRevenue) : '—',
    },
    {
      icon: <CheckCircle2 className="w-5 h-5 text-green-500" />,
      label: lang === 'nl' ? 'Voltooid' : 'Completed',
      value: `${completedCount} / ${trips.length}`,
    },
    {
      icon: <MapPin className="w-5 h-5 text-slate-400" />,
      label: lang === 'nl' ? 'Gem. per rit' : 'Avg. per trip',
      value: trips.length > 0 ? `${Math.round(totalKm / trips.length)} km` : '—',
    },
  ]

  return (
    <div className="p-8">
      <Link href="/dashboard/chauffeurs" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-6">
        <ArrowLeft className="w-4 h-4" />
        {lang === 'nl' ? 'Terug naar chauffeurs' : 'Back to drivers'}
      </Link>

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

      <h2 className="text-lg font-semibold text-slate-800 mb-4">
        {lang === 'nl' ? 'Alle ritten' : 'All trips'}
      </h2>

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
