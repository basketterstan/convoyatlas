'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Route } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrips } from '@/lib/firestore'
import { formatDate, formatDuration, formatCurrency } from '@/lib/format'

const statusCls: Record<string, string> = {
  in_progress: 'bg-yellow-100 text-yellow-700',
  completed: 'bg-green-100 text-green-700',
  invoiced: 'bg-blue-100 text-blue-700',
}

export default function RittenPage() {
  const { profile } = useAuth()
  const { t } = useLang()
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
        <div><h1 className="text-2xl font-bold text-slate-900">{t('tripsTitle')}</h1><p className="text-slate-500 mt-1">{ritten.length} {t('trips').toLowerCase()}</p></div>
        <Link href="/dashboard/ritten/nieuw" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors text-sm"><Plus className="w-4 h-4" />{t('newTrip')}</Link>
      </div>

      {loading ? <div className="text-slate-400 text-sm">{t('loading')}</div> : !ritten.length ? (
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
                const statusLabel = r.status === 'in_progress' ? t('inProgress') : r.status === 'completed' ? t('completed') : r.status === 'invoiced' ? t('invoiced') : r.status
                const date = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 text-slate-700">{date ? formatDate(date) : '—'}</td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{r.clientName ?? '—'}</td>
                    <td className="px-6 py-3.5 text-slate-500">{r.driverName ?? '—'}</td>
                    <td className="px-6 py-3.5 text-right">{km > 0 ? `${km} km` : '—'}</td>
                    <td className="px-6 py-3.5 text-right">{mins > 0 ? formatDuration(mins) : '—'}</td>
                    <td className="px-6 py-3.5 text-right font-medium">{sub > 0 ? formatCurrency(total) : '—'}</td>
                    <td className="px-6 py-3.5 text-center"><span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{statusLabel}</span></td>
                    <td className="px-6 py-3.5 text-right"><Link href={`/dashboard/ritten/${r.id}`} className="text-blue-600 hover:underline">{t('open')}</Link></td>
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
