'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Plus, Calendar, Truck, X } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTripsByDateRange, getRegisteredDrivers, updateTrip } from '@/lib/firestore'
import { Timestamp } from 'firebase/firestore'
import { RitForm } from '@/components/forms/RitForm'

const statusBorder: Record<string, string> = {
  planned:     'border-l-slate-300',
  in_progress: 'border-l-yellow-400',
  completed:   'border-l-green-400',
  invoiced:    'border-l-blue-400',
}
const statusBg: Record<string, string> = {
  planned:     'bg-white',
  in_progress: 'bg-yellow-50',
  completed:   'bg-green-50',
  invoiced:    'bg-blue-50',
}
const statusDot: Record<string, string> = {
  planned:     'bg-slate-300',
  in_progress: 'bg-yellow-400',
  completed:   'bg-green-400',
  invoiced:    'bg-blue-400',
}

const DRIVER_COLORS = [
  'bg-blue-500', 'bg-emerald-500', 'bg-violet-500', 'bg-orange-500',
  'bg-pink-500', 'bg-cyan-500', 'bg-amber-500', 'bg-rose-500',
]

function getMonday(d: Date) {
  const copy = new Date(d)
  const day = copy.getDay()
  copy.setDate(copy.getDate() + (day === 0 ? -6 : 1 - day))
  copy.setHours(0, 0, 0, 0)
  return copy
}

function addDays(d: Date, n: number) {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}

function isSameDay(a: Date, b: Date) {
  return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()
}

export default function PlanbordPage() {
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [trips, setTrips] = useState<any[]>([])
  const [drivers, setDrivers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<'grid' | 'week'>('grid')
  const [panel, setPanel] = useState<{ driverId: string; driverName: string; date: string } | null>(null)
  const [dragTrip, setDragTrip] = useState<any>(null)
  const [dropTarget, setDropTarget] = useState<{ driverId: string; day: string } | null>(null)
  const dragRef = useRef<any>(null)

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const locale = lang === 'nl' ? 'nl-NL' : lang === 'fr' ? 'fr-FR' : 'en-GB'
  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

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

  async function handleDrop(driverId: string, day: Date) {
    const trip = dragRef.current
    if (!trip || !profile?.companyId) return
    setDropTarget(null)
    setDragTrip(null)
    dragRef.current = null

    const originalDate: Date = trip.startTime?.toDate ? trip.startTime.toDate() : trip.startTime ? new Date(trip.startTime) : new Date()
    const newDate = new Date(day)
    newDate.setHours(originalDate.getHours(), originalDate.getMinutes(), originalDate.getSeconds(), 0)

    const isSameDriver = trip.driverId === driverId
    const isSameDate = isSameDay(originalDate, newDate)
    if (isSameDriver && isSameDate) return

    const driver = drivers.find(d => d.id === driverId)
    const updates: any = { startTime: Timestamp.fromDate(newDate) }
    if (!isSameDriver) {
      updates.driverId = driverId
      updates.driverName = driver?.fullName ?? ''
    }

    setTrips(prev => prev.map(r => r.id === trip.id ? { ...r, ...updates, startTime: { toDate: () => newDate } } : r))
    await updateTrip(profile.companyId, trip.id, updates)
  }

  const weekLabel = `${weekStart.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${addDays(weekStart, 6).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}`

  function tripsFor(driverId: string, day: Date) {
    return trips.filter(r => {
      const dt = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
      return dt && r.driverId === driverId && isSameDay(dt, day)
    })
  }

  function tripsForDay(day: Date) {
    return trips.filter(r => {
      const dt = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
      return dt && isSameDay(dt, day)
    })
  }

  function TripCard({ r }: { r: any }) {
    const startTime = r.startTime?.toDate ? r.startTime.toDate() : null
    const border = statusBorder[r.status] ?? statusBorder.planned
    const bg = statusBg[r.status] ?? statusBg.planned
    const dot = statusDot[r.status] ?? statusDot.planned
    const isDragging = dragTrip?.id === r.id
    return (
      <div
        draggable
        onDragStart={e => {
          dragRef.current = r
          setDragTrip(r)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragEnd={() => { setDragTrip(null); setDropTarget(null); dragRef.current = null }}
        className={`border-l-4 rounded-r-lg px-2 py-1.5 transition-all cursor-grab active:cursor-grabbing ${border} ${bg} ${isDragging ? 'opacity-40 scale-95' : 'hover:shadow-sm'}`}
      >
        <Link href={`/dashboard/ritten/${r.id}`} onClick={e => { if (dragTrip) e.preventDefault() }} className="block">
          <div className="flex items-start justify-between gap-1">
            <span className="text-xs font-semibold text-slate-800 leading-tight truncate">{r.clientName ?? '—'}</span>
            <span className={`flex-shrink-0 w-2 h-2 rounded-full mt-0.5 ${dot}`} />
          </div>
          {startTime && (
            <div className="text-[11px] text-slate-500 mt-0.5">
              {startTime.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
              {r.distanceKm ? ` · ${r.distanceKm} km` : ''}
            </div>
          )}
          {r.stops?.length > 0 && (
            <div className="text-[11px] text-slate-400 mt-0.5">{r.stops.length} {lbl('stops', 'arrêts', 'stops')}</div>
          )}
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white flex-shrink-0 gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <Calendar className="w-5 h-5 text-blue-600" />
          <h1 className="text-xl font-bold text-slate-900">{t('planningTitle')}</h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View toggle */}
          <div className="flex border border-slate-200 rounded-lg overflow-hidden text-xs font-medium">
            <button
              onClick={() => setView('grid')}
              className={`px-3 py-1.5 transition-colors ${view === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Truck className="w-3.5 h-3.5 inline mr-1" />
              {lbl('Per chauffeur', 'Par chauffeur', 'Per driver')}
            </button>
            <button
              onClick={() => setView('week')}
              className={`px-3 py-1.5 transition-colors ${view === 'week' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Calendar className="w-3.5 h-3.5 inline mr-1" />
              {lbl('Per dag', 'Par jour', 'Per day')}
            </button>
          </div>

          {/* Week nav */}
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-1 py-1">
            <button onClick={() => setWeekStart(w => addDays(w, -7))} className="p-1.5 rounded hover:bg-slate-100">
              <ChevronLeft className="w-4 h-4 text-slate-600" />
            </button>
            <span className="px-2 text-sm font-medium text-slate-700 min-w-44 text-center">{weekLabel}</span>
            <button onClick={() => setWeekStart(w => addDays(w, 7))} className="p-1.5 rounded hover:bg-slate-100">
              <ChevronRight className="w-4 h-4 text-slate-600" />
            </button>
          </div>
          <button onClick={() => setWeekStart(getMonday(new Date()))} className="text-sm px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600">
            {lbl('Vandaag', "Aujourd'hui", 'Today')}
          </button>
          <Link href="/dashboard/ritten/nieuw" className="inline-flex items-center gap-1.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg">
            <Plus className="w-4 h-4" />{t('newTrip')}
          </Link>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
      {loading ? (
        <div className="p-8 text-slate-400 text-sm flex-1">{t('loading')}</div>
      ) : view === 'grid' ? (
        /* ── GRID VIEW: drivers × days ──────────────────────────────── */
        <div className="flex-1 overflow-auto">
          <table className="w-full border-collapse min-w-[700px]">
            <thead className="sticky top-0 z-10 bg-white">
              <tr>
                <th className="w-36 min-w-[9rem] border-b border-r border-slate-200 px-3 py-2.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
                  {lbl('Chauffeur', 'Chauffeur', 'Driver')}
                </th>
                {days.map(day => {
                  const today = isSameDay(day, new Date())
                  return (
                    <th key={day.toISOString()} className={`border-b border-r border-slate-200 px-2 py-2.5 text-center min-w-[120px] ${today ? 'bg-blue-50' : 'bg-slate-50'}`}>
                      <div className={`text-xs font-bold uppercase tracking-wide ${today ? 'text-blue-600' : 'text-slate-500'}`}>
                        {day.toLocaleDateString(locale, { weekday: 'short' })}
                      </div>
                      <div className={`text-sm font-semibold mt-0.5 ${today ? 'text-blue-700' : 'text-slate-700'}`}>
                        {day.toLocaleDateString(locale, { day: 'numeric', month: 'short' })}
                      </div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {drivers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-16 text-slate-400 text-sm">
                    {lbl('Geen chauffeurs gevonden', 'Aucun chauffeur trouvé', 'No drivers found')}
                  </td>
                </tr>
              ) : (
                drivers.map((driver, idx) => {
                  const color = DRIVER_COLORS[idx % DRIVER_COLORS.length]
                  const initials = driver.fullName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)
                  const driverTrips = trips.filter(r => r.driverId === driver.id)

                  return (
                    <tr key={driver.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                      {/* Driver cell */}
                      <td className="border-r border-slate-200 align-top bg-white sticky left-0 z-[1] p-0">
                        <button
                          type="button"
                          className="w-full h-full px-3 py-3 text-left hover:bg-blue-50 transition-colors cursor-pointer"
                          onClick={() => setPanel({ driverId: driver.id, driverName: driver.fullName, date: new Date().toISOString().slice(0, 10) })}
                        >
                          <div className="flex items-center gap-2">
                            <div className={`w-7 h-7 ${color} rounded-full flex items-center justify-center flex-shrink-0`}>
                              <span className="text-white text-[10px] font-bold">{initials}</span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-800 leading-tight truncate">{driver.fullName}</p>
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                {driverTrips.length} {lbl('ritten', 'trajets', 'trips')}
                              </p>
                            </div>
                          </div>
                        </button>
                      </td>

                      {/* Day cells */}
                      {days.map(day => {
                        const dayTrips = tripsFor(driver.id, day)
                        const today = isSameDay(day, new Date())
                        const dropKey = `${driver.id}:${day.toISOString().slice(0, 10)}`
                        const isDropTarget = dropTarget?.driverId === driver.id && dropTarget?.day === day.toISOString().slice(0, 10)
                        return (
                          <td
                            key={day.toISOString()}
                            className={`border-r border-slate-200 px-2 py-2 align-top min-w-[120px] transition-colors ${isDropTarget ? 'bg-blue-100 border-blue-300' : today ? 'bg-blue-50/30' : ''}`}
                            onDragOver={e => { if (dragTrip) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropTarget({ driverId: driver.id, day: day.toISOString().slice(0, 10) }) } }}
                            onDragLeave={e => { if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) setDropTarget(null) }}
                            onDrop={e => { e.preventDefault(); handleDrop(driver.id, day) }}
                            data-drop={dropKey}
                          >
                            <div className="space-y-1.5">
                              {dayTrips.map(r => <TripCard key={r.id} r={r} />)}
                              {isDropTarget && dragTrip && (
                                <div className="border-2 border-dashed border-blue-400 rounded-r-lg px-2 py-2 text-[11px] text-blue-500 text-center bg-blue-50">
                                  {lbl('Loslaten', 'Déposer', 'Drop here')}
                                </div>
                              )}
                              <button
                                onClick={() => setPanel({ driverId: driver.id, driverName: driver.fullName, date: day.toISOString().slice(0, 10) })}
                                className="flex items-center justify-center w-full py-1 text-[11px] text-slate-300 hover:text-blue-500 hover:bg-blue-50 rounded transition-colors border border-dashed border-slate-200 hover:border-blue-300"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* ── WEEK VIEW: days as columns ─────────────────────────────── */
        <div className="flex gap-3 flex-1 overflow-x-auto p-4">
          {days.map(day => {
            const dayTrips = tripsForDay(day)
            const today = isSameDay(day, new Date())
            return (
              <div key={day.toISOString()} className="flex flex-col flex-shrink-0 w-44">
                <div className={`text-center px-2 py-2 rounded-t-lg text-xs font-semibold uppercase tracking-wide mb-2 ${today ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {day.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })}
                </div>
                <div className="flex-1 space-y-2">
                  {dayTrips.length === 0 ? (
                    <div className="text-xs text-slate-300 text-center py-4">{t('noTripsDay')}</div>
                  ) : (
                    dayTrips.map(r => (
                      <div key={r.id}>
                        <TripCard r={r} />
                        {r.driverName && <p className="text-[10px] text-slate-400 mt-0.5 pl-2">{r.driverName}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Side panel (naast het planbord) ──────────────────────── */}
      {panel && (
        <div className="w-[480px] flex-shrink-0 border-l border-slate-200 bg-white flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 flex-shrink-0">
            <div>
              <h2 className="text-base font-semibold text-slate-900">{lbl('Rit toevoegen', 'Ajouter trajet', 'Add trip')}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{panel.driverName}</p>
            </div>
            <button onClick={() => setPanel(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-6">
            <RitForm
              preDriverId={panel.driverId}
              preDate={panel.date}
              onSuccess={() => { setPanel(null); load() }}
              onCancel={() => setPanel(null)}
            />
          </div>
        </div>
      )}
      </div>
    </div>
  )
}
