'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Plus, Calendar } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTripsByDateRange, getRegisteredDrivers } from '@/lib/firestore'

const statusCls: Record<string, string> = {
  in_progress: 'border-l-yellow-400 bg-yellow-50',
  completed: 'border-l-green-400 bg-green-50',
  invoiced: 'border-l-blue-400 bg-blue-50',
}
const statusDot: Record<string, string> = {
  in_progress: 'bg-yellow-400',
  completed: 'bg-green-400',
  invoiced: 'bg-blue-400',
}

function getMonday(d: Date) {
  const copy = new Date(d)
  const day = copy.getDay()
  const diff = (day === 0 ? -6 : 1 - day)
  copy.setDate(copy.getDate() + diff)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function addDays(d: Date, n: number) {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

export default function PlanbordPage() {
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [trips, setTrips] = useState<any[]>([])
  const [drivers, setDrivers] = useState<any[]>([])
  const [selectedDriver, setSelectedDriver] = useState('')
  const [loading, setLoading] = useState(true)

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  const load = useCallback(async () => {
    if (!profile?.companyId) return
    setLoading(true)
    const to = addDays(weekStart, 6)
    to.setHours(23, 59, 59, 999)
    const [ts, ds] = await Promise.all([
      getTripsByDateRange(profile.companyId, weekStart, to),
      getRegisteredDrivers(profile.companyId),
    ])
    setTrips(ts)
    setDrivers(ds)
    setLoading(false)
  }, [profile?.companyId, weekStart])

  useEffect(() => { load() }, [load])

  const locale = lang === 'nl' ? 'nl-NL' : lang === 'fr' ? 'fr-FR' : 'en-GB'

  function formatDayHeader(d: Date) {
    return d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })
  }

  function isToday(d: Date) {
    const now = new Date()
    return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }

  function tripsForDay(d: Date) {
    return trips.filter(r => {
      const dt = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
      if (!dt) return false
      if (selectedDriver && r.driverId !== selectedDriver) return false
      return dt.getDate() === d.getDate() && dt.getMonth() === d.getMonth() && dt.getFullYear() === d.getFullYear()
    })
  }

  const weekLabel = `${weekStart.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${addDays(weekStart, 6).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}`

  return (
    <div className="p-6 h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Calendar className="w-6 h-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-slate-900">{t('planningTitle')}</h1>
        </div>
        <div className="flex items-center gap-3">
          {drivers.length > 0 && (
            <select value={selectedDriver} onChange={e => setSelectedDriver(e.target.value)} className="text-sm border border-slate-200 rounded-lg px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">{t('allDrivers')}</option>
              {drivers.map(d => <option key={d.id} value={d.id}>{d.fullName}</option>)}
            </select>
          )}
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-1 py-1">
            <button onClick={() => setWeekStart(w => addDays(w, -7))} className="p-1.5 rounded hover:bg-slate-100 transition-colors" title={t('prevWeek')}>
              <ChevronLeft className="w-4 h-4 text-slate-600" />
            </button>
            <span className="px-2 text-sm font-medium text-slate-700 min-w-48 text-center">{weekLabel}</span>
            <button onClick={() => setWeekStart(w => addDays(w, 7))} className="p-1.5 rounded hover:bg-slate-100 transition-colors" title={t('nextWeek')}>
              <ChevronRight className="w-4 h-4 text-slate-600" />
            </button>
          </div>
          <button onClick={() => setWeekStart(getMonday(new Date()))} className="text-sm px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors text-slate-600">
            {t('today')}
          </button>
          <Link href="/dashboard/ritten/nieuw" className="inline-flex items-center gap-1.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg transition-colors">
            <Plus className="w-4 h-4" />{t('newTrip')}
          </Link>
        </div>
      </div>

      {/* Board */}
      {loading ? (
        <div className="text-slate-400 text-sm">{t('loading')}</div>
      ) : (
        <div className="flex gap-3 flex-1 overflow-x-auto pb-2">
          {days.map(day => {
            const dayTrips = tripsForDay(day)
            const today = isToday(day)
            return (
              <div key={day.toISOString()} className="flex flex-col flex-shrink-0 w-48 min-w-0">
                {/* Day header */}
                <div className={`text-center px-2 py-2 rounded-t-lg text-xs font-semibold uppercase tracking-wide mb-2 ${today ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {formatDayHeader(day)}
                </div>
                {/* Trip cards */}
                <div className="flex-1 space-y-2">
                  {dayTrips.length === 0 ? (
                    <div className="text-xs text-slate-300 text-center py-4">{t('noTripsDay')}</div>
                  ) : (
                    dayTrips.map(r => {
                      const startTime = r.startTime?.toDate ? r.startTime.toDate() : null
                      const cls = statusCls[r.status] ?? 'border-l-slate-300 bg-slate-50'
                      const dot = statusDot[r.status] ?? 'bg-slate-300'
                      return (
                        <Link key={r.id} href={`/dashboard/ritten/${r.id}`} className={`block border-l-4 rounded-r-lg p-2.5 hover:shadow-sm transition-shadow cursor-pointer ${cls}`}>
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-xs font-semibold text-slate-800 leading-tight">{r.clientName ?? '—'}</span>
                            <span className={`flex-shrink-0 w-2 h-2 rounded-full mt-0.5 ${dot}`} />
                          </div>
                          {startTime && (
                            <div className="text-xs text-slate-500 mt-0.5">
                              {startTime.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          )}
                          {r.driverName && <div className="text-xs text-slate-500 mt-0.5 truncate">{r.driverName}</div>}
                          {(r.startAddress || r.endAddress) && (
                            <div className="text-xs text-slate-400 mt-1 truncate">
                              {[r.startAddress, r.endAddress].filter(Boolean).join(' → ')}
                            </div>
                          )}
                          {r.distanceKm && <div className="text-xs text-slate-400 mt-0.5">{r.distanceKm} km</div>}
                        </Link>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
