'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Wifi, ChevronRight } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTripsByDriver } from '@/lib/firestore'

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

function greet(lang: string) {
  const h = new Date().getHours()
  if (lang === 'nl') return h < 12 ? 'Goedemorgen' : h < 18 ? 'Goedemiddag' : 'Goedenavond'
  if (lang === 'fr') return h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir'
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function fmtTime(ts: any) {
  const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : null
  if (!d) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function totalKm(trips: any[]) {
  return trips.reduce((s, t) => s + (Number(t.distanceKm) || 0), 0)
}
function totalMins(trips: any[]) {
  return trips.reduce((s, t) => s + (Number(t.durationMinutes) || 0), 0)
}
function totalStops(trips: any[]) {
  return trips.reduce((s, t) => s + ((t.stops ?? []).length), 0)
}

export default function VandaagPage() {
  const { profile } = useAuth()
  const { lang } = useLang()
  const router = useRouter()
  const [trips, setTrips] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId || !profile?.id) return
    getTripsByDriver(profile.companyId, profile.id, todayStr())
      .then(setTrips)
      .finally(() => setLoading(false))
  }, [profile?.companyId, profile?.id])

  const activeTrip = trips.find(t => t.status === 'in_progress')
  const nextTrip = trips.find(t => t.status !== 'in_progress' && t.status !== 'completed' && t.status !== 'invoiced') ?? trips[0]

  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  const dayLabel = new Date().toLocaleDateString(
    lang === 'nl' ? 'nl-BE' : lang === 'fr' ? 'fr-BE' : 'en-GB',
    { weekday: 'short', day: 'numeric', month: 'long' }
  )

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <div className="bg-slate-900 text-white px-5 pt-12 pb-6">
        <div className="flex items-center justify-between mb-1">
          <div>
            <h1 className="text-xl font-bold">{greet(lang)}, {profile?.fullName?.split(' ')[0]}</h1>
            <p className="text-slate-400 text-sm mt-0.5">{dayLabel}</p>
          </div>
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
            <span className="text-white font-bold text-sm">CA</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 mt-4">
          <div className="w-2 h-2 rounded-full bg-green-400" />
          <span className="text-xs text-green-400 font-medium">{lbl('Alles gesynchroniseerd', 'Tout synchronisé', 'All synced')}</span>
        </div>

        {/* Stats */}
        {!loading && trips.length > 0 && (
          <div className="flex gap-6 mt-5">
            <div>
              <div className="text-2xl font-bold">{totalStops(trips)}</div>
              <div className="text-xs text-slate-400">{lbl('stops', 'arrêts', 'stops')}</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{totalKm(trips)} km</div>
              <div className="text-xs text-slate-400">{lbl('gepland', 'planifié', 'planned')}</div>
            </div>
            <div>
              <div className="text-2xl font-bold">
                {Math.floor(totalMins(trips) / 60)}u{totalMins(trips) % 60 > 0 ? `${totalMins(trips) % 60}` : ''}
              </div>
              <div className="text-xs text-slate-400">{lbl('rijtijd', 'conduite', 'drive time')}</div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-5 space-y-4">
        {loading ? (
          <div className="text-center text-slate-400 py-12 text-sm">{lbl('Laden...', 'Chargement...', 'Loading...')}</div>
        ) : trips.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
            <CheckCircle2 className="w-10 h-10 text-green-400 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">{lbl('Geen ritten vandaag', 'Pas de trajets aujourd\'hui', 'No trips today')}</p>
            <p className="text-sm text-slate-400 mt-1">{lbl('Geniet van je vrije dag!', 'Profitez de votre journée!', 'Enjoy your day off!')}</p>
          </div>
        ) : (
          <>
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
              {lbl('Opdrachten vandaag', 'Missions d\'aujourd\'hui', 'Today\'s assignments')}
            </h2>

            {trips.map((trip, i) => {
              const isActive = trip.status === 'in_progress'
              const isDone = trip.status === 'completed' || trip.status === 'invoiced'
              const stops = trip.stops ?? []
              return (
                <div
                  key={trip.id}
                  onClick={() => router.push(`/dashboard/ritten/${trip.id}`)}
                  className={`bg-white rounded-2xl shadow-sm overflow-hidden cursor-pointer active:scale-[0.98] transition-transform ${isActive ? 'ring-2 ring-blue-500' : ''}`}
                >
                  <div className="px-4 pt-4 pb-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-slate-900">
                        {lbl('Rit', 'Trajet', 'Trip')} {i + 1} · {lbl('start', 'départ', 'start')} {fmtTime(trip.startTime)}
                      </span>
                      {isActive ? (
                        <span className="text-xs bg-blue-100 text-blue-700 font-semibold px-2 py-0.5 rounded-full">
                          {lbl('Actief', 'Actif', 'Active')}
                        </span>
                      ) : isDone ? (
                        <span className="text-xs bg-green-100 text-green-700 font-semibold px-2 py-0.5 rounded-full">
                          {lbl('Klaar', 'Terminé', 'Done')}
                        </span>
                      ) : (
                        <span className="text-xs bg-slate-100 text-slate-500 font-semibold px-2 py-0.5 rounded-full">
                          {lbl('Gepland', 'Planifié', 'Planned')}
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {stops.slice(0, 3).map((stop: any, j: number) => (
                        <div key={j} className="flex items-start gap-2 text-sm">
                          <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${stop.status === 'done' ? 'bg-green-500' : stop.status === 'arrived' ? 'bg-yellow-400' : 'bg-slate-300'}`} />
                          <div className="text-slate-700 leading-tight">
                            <span className="font-medium">{stop.address}</span>
                            <span className="text-slate-400 text-xs ml-2">
                              {stop.type === 'loading' ? lbl('Laden', 'Chargement', 'Loading') : lbl('Lossen', 'Déchargement', 'Unloading')}
                            </span>
                          </div>
                        </div>
                      ))}
                      {stops.length > 3 && (
                        <p className="text-xs text-slate-400 pl-4">+{stops.length - 3} {lbl('stops', 'arrêts', 'stops')}</p>
                      )}
                      {stops.length === 0 && trip.startAddress && (
                        <div className="text-sm text-slate-600">{trip.startAddress}{trip.endAddress ? ` → ${trip.endAddress}` : ''}</div>
                      )}
                    </div>
                  </div>

                  {!isDone && (
                    <div className="border-t border-slate-100 px-4 py-3 flex items-center justify-between">
                      <span className="text-sm text-blue-600 font-semibold">
                        {isActive ? lbl('Bekijk actieve rit', 'Voir trajet actif', 'View active trip') : lbl('Rit openen', 'Ouvrir trajet', 'Open trip')}
                      </span>
                      <ChevronRight className="w-4 h-4 text-blue-400" />
                    </div>
                  )}
                </div>
              )
            })}

            {/* Start button for next trip */}
            {nextTrip && nextTrip.status !== 'in_progress' && (
              <button
                onClick={() => router.push(`/dashboard/ritten/${nextTrip.id}`)}
                className="w-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-blue-200 transition-colors"
              >
                <span>▶</span>
                {lbl('Rit starten', 'Démarrer trajet', 'Start trip')}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
