'use client'

import { useEffect, useRef, useState } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { watchDriverLocations, type DriverLocation } from '@/lib/firestore'
import { Truck, Radio } from 'lucide-react'

const DRIVER_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444',
  '#8b5cf6', '#06b6d4', '#f97316', '#ec4899',
]

function makeMarkerEl(color: string, label: string): HTMLElement {
  const el = document.createElement('div')
  el.style.cssText = `
    position: relative;
    width: 36px; height: 36px;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer;
  `
  const dot = document.createElement('div')
  dot.style.cssText = `
    width: 36px; height: 36px;
    background: ${color}; border: 3px solid white;
    border-radius: 50%; box-shadow: 0 2px 10px ${color}80;
    display: flex; align-items: center; justify-content: center;
  `
  const initials = document.createElement('span')
  initials.style.cssText = 'color: white; font-size: 11px; font-weight: 700; font-family: system-ui;'
  initials.textContent = label.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
  dot.appendChild(initials)

  const pulse = document.createElement('div')
  pulse.style.cssText = `
    position: absolute; inset: -6px;
    border: 2px solid ${color}; border-radius: 50%;
    animation: pulse-ring 2s ease-out infinite; opacity: 0.5;
  `
  el.appendChild(pulse)
  el.appendChild(dot)
  return el
}

export default function TrackingPage() {
  const { profile } = useAuth()
  const { lang } = useLang()
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map())
  const colorMapRef = useRef<Map<string, string>>(new Map())
  const colorIdxRef = useRef(0)
  const [locations, setLocations] = useState<DriverLocation[]>([])
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)

  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  // Init map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? ''
    if (!token) return
    mapboxgl.accessToken = token

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [4.4, 51.0],
      zoom: 8,
      attributionControl: false,
    })
    mapRef.current = map

    // Add pulse animation style
    const style = document.createElement('style')
    style.textContent = `
      @keyframes pulse-ring {
        0% { transform: scale(0.8); opacity: 0.6; }
        100% { transform: scale(1.6); opacity: 0; }
      }
    `
    document.head.appendChild(style)

    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Real-time listener
  useEffect(() => {
    if (!profile?.companyId) return

    const unsub = watchDriverLocations(profile.companyId, (locs) => {
      setLocations(locs)
      setLastUpdate(new Date())

      const map = mapRef.current
      if (!map) return

      const activeIds = new Set(locs.map(l => l.driverId))

      // Remove stale markers
      markersRef.current.forEach((marker, driverId) => {
        if (!activeIds.has(driverId)) {
          marker.remove()
          markersRef.current.delete(driverId)
        }
      })

      // Add/update markers
      locs.forEach(loc => {
        if (!colorMapRef.current.has(loc.driverId)) {
          colorMapRef.current.set(loc.driverId, DRIVER_COLORS[colorIdxRef.current % DRIVER_COLORS.length])
          colorIdxRef.current++
        }
        const color = colorMapRef.current.get(loc.driverId)!

        const existing = markersRef.current.get(loc.driverId)
        if (existing) {
          existing.setLngLat([loc.lng, loc.lat])
        } else {
          const el = makeMarkerEl(color, loc.driverName)
          const popup = new mapboxgl.Popup({ offset: 20, closeButton: false, maxWidth: '220px' })

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([loc.lng, loc.lat])
            .setPopup(popup)
            .addTo(map)

          markersRef.current.set(loc.driverId, marker)
        }

        // Update popup content
        const marker = markersRef.current.get(loc.driverId)!
        const popup = marker.getPopup()
        popup?.setHTML(`
          <div style="font-family: system-ui; padding: 4px 0;">
            <div style="font-weight: 700; color: #0f172a; font-size: 13px;">${loc.driverName}</div>
            ${loc.vehicleName ? `<div style="color: #64748b; font-size: 11px; margin-top: 2px;">🚛 ${loc.vehicleName}</div>` : ''}
            ${loc.clientName ? `<div style="color: #64748b; font-size: 11px;">📦 ${loc.clientName}</div>` : ''}
            <div style="color: #94a3b8; font-size: 10px; margin-top: 4px;">
              ${loc.updatedAt?.toDate ? loc.updatedAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
            </div>
          </div>
        `)
      })

      // Fit map if we have locations
      if (locs.length > 0) {
        const bounds = new mapboxgl.LngLatBounds()
        locs.forEach(l => bounds.extend([l.lng, l.lat]))
        map.fitBounds(bounds, { padding: 80, maxZoom: 14, duration: 1000 })
      }
    })

    return unsub
  }, [profile?.companyId])

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white flex-shrink-0">
        <div>
          <h1 className="text-xl font-bold text-slate-900">{lbl('Live tracking', 'Suivi en direct', 'Live tracking')}</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {locations.length === 0
              ? lbl('Geen actieve chauffeurs', 'Aucun chauffeur actif', 'No active drivers')
              : `${locations.length} ${lbl('actieve chauffeur(s)', 'chauffeur(s) actif(s)', 'active driver(s)')}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdate && (
            <span className="text-xs text-slate-400">
              {lbl('Bijgewerkt', 'Mis à jour', 'Updated')} {lastUpdate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-green-600 font-medium">Live</span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Map */}
        <div ref={containerRef} className="flex-1" />

        {/* Driver list panel */}
        {locations.length > 0 && (
          <div className="w-64 border-l border-slate-200 bg-white overflow-y-auto flex-shrink-0">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {lbl('Chauffeurs', 'Chauffeurs', 'Drivers')}
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {locations.map(loc => {
                const color = colorMapRef.current.get(loc.driverId) ?? '#3b82f6'
                const updatedAt = loc.updatedAt?.toDate ? loc.updatedAt.toDate() : null
                const ageMinutes = updatedAt ? Math.floor((Date.now() - updatedAt.getTime()) / 60_000) : null
                return (
                  <button
                    key={loc.driverId}
                    onClick={() => {
                      mapRef.current?.flyTo({ center: [loc.lng, loc.lat], zoom: 14 })
                      markersRef.current.get(loc.driverId)?.togglePopup()
                    }}
                    className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background: color }}
                      >
                        <span className="text-white text-xs font-bold">
                          {loc.driverName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{loc.driverName}</p>
                        {loc.vehicleName && (
                          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                            <Truck className="w-3 h-3" />
                            {loc.vehicleName}
                          </p>
                        )}
                        {loc.clientName && (
                          <p className="text-xs text-slate-400 truncate">{loc.clientName}</p>
                        )}
                      </div>
                      {ageMinutes !== null && (
                        <span className="text-[10px] text-slate-400 flex-shrink-0">
                          {ageMinutes < 2 ? lbl('nu', 'maintenant', 'now') : `${ageMinutes}m`}
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Empty state overlay */}
        {locations.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-white rounded-2xl shadow-lg px-8 py-6 text-center">
              <Radio className="w-10 h-10 text-slate-200 mx-auto mb-3" />
              <p className="font-semibold text-slate-700">
                {lbl('Geen actieve chauffeurs', 'Aucun chauffeur actif', 'No active drivers')}
              </p>
              <p className="text-sm text-slate-400 mt-1">
                {lbl('Verschijnt hier zodra een rit gestart is', 'Apparaît ici quand un trajet démarre', 'Appears here when a trip starts')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
