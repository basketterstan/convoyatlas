'use client'

import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import { updateDriverLocation, clearDriverLocation } from '@/lib/firestore'

// Use Capacitor Geolocation on native (iOS/Android), fallback to browser API on web
async function getGeoAPI() {
  try {
    const { Capacitor } = await import('@capacitor/core')
    if (Capacitor.isNativePlatform()) {
      const { Geolocation } = await import('@capacitor/geolocation')
      await Geolocation.requestPermissions()
      return Geolocation
    }
  } catch {}
  return null
}

interface MapTrackerProps {
  stopAddress: string | null
  // tracking props — provided when trip is active
  companyId?: string
  driverId?: string
  driverName?: string
  tripId?: string
  clientName?: string
  vehicleName?: string
}

function makeDriverEl(): HTMLElement {
  const el = document.createElement('div')
  el.style.cssText = `
    width: 18px; height: 18px;
    background: #3b82f6; border: 3px solid white;
    border-radius: 50%; box-shadow: 0 2px 8px rgba(59,130,246,0.6);
  `
  return el
}

function makeStopEl(): HTMLElement {
  const outer = document.createElement('div')
  outer.style.cssText = `
    width: 24px; height: 24px;
    background: #ef4444; border: 3px solid white;
    border-radius: 50%; box-shadow: 0 2px 8px rgba(239,68,68,0.6);
    display: flex; align-items: center; justify-content: center;
  `
  const inner = document.createElement('div')
  inner.style.cssText = 'width: 8px; height: 8px; background: white; border-radius: 50%;'
  outer.appendChild(inner)
  return outer
}

export function MapTracker({
  stopAddress,
  companyId,
  driverId,
  driverName,
  tripId,
  clientName,
  vehicleName,
}: MapTrackerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const driverMarkerRef = useRef<mapboxgl.Marker | null>(null)
  const stopMarkerRef = useRef<mapboxgl.Marker | null>(null)
  const watchIdRef = useRef<number | null>(null)
  const saveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const mapReadyRef = useRef(false)
  const pendingRouteRef = useRef<string | null>(null)
  const lastPosRef = useRef<{ lat: number; lng: number } | null>(null)

  // Init map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? ''

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [4.4, 51.0],
      zoom: 11,
      attributionControl: false,
    })
    mapRef.current = map
    driverMarkerRef.current = new mapboxgl.Marker({ element: makeDriverEl() })

    map.on('load', () => {
      mapReadyRef.current = true
      if (pendingRouteRef.current) {
        drawRoute(pendingRouteRef.current)
        pendingRouteRef.current = null
      }
    })

    return () => {
      map.remove()
      mapRef.current = null
      mapReadyRef.current = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // GPS watch + Firestore save
  useEffect(() => {
    if (typeof window === 'undefined') return
    let capWatchId: string | null = null
    let browserWatchId: number | null = null

    function savePosition(lat: number, lng: number) {
      lastPosRef.current = { lat, lng }
      if (companyId && driverId && driverName) {
        updateDriverLocation(companyId, driverId, {
          driverId, driverName, lat, lng, tripId, clientName, vehicleName,
        }).catch(() => {})
      }
    }

    function onCoords(lat: number, lng: number) {
      lastPosRef.current = { lat, lng }
      const map = mapRef.current
      if (map) driverMarkerRef.current?.setLngLat([lng, lat]).addTo(map)
    }

    getGeoAPI().then(capGeo => {
      if (capGeo) {
        // Native: use Capacitor Geolocation
        capGeo.watchPosition({ enableHighAccuracy: true }, (pos, err) => {
          if (err || !pos) return
          onCoords(pos.coords.latitude, pos.coords.longitude)
        }).then((id: string) => { capWatchId = id })

        saveIntervalRef.current = setInterval(() => {
          capGeo.getCurrentPosition({ enableHighAccuracy: true })
            .then(pos => savePosition(pos.coords.latitude, pos.coords.longitude))
            .catch(() => {})
        }, 60_000)

        capGeo.getCurrentPosition({ enableHighAccuracy: true, timeout: 10_000 })
          .then(pos => savePosition(pos.coords.latitude, pos.coords.longitude))
          .catch(() => {})
      } else {
        // Web: use browser navigator.geolocation
        browserWatchId = navigator.geolocation.watchPosition(
          pos => onCoords(pos.coords.latitude, pos.coords.longitude),
          undefined,
          { enableHighAccuracy: true, maximumAge: 30_000 }
        )

        saveIntervalRef.current = setInterval(() => {
          navigator.geolocation.getCurrentPosition(
            pos => savePosition(pos.coords.latitude, pos.coords.longitude),
            undefined,
            { enableHighAccuracy: true, maximumAge: 60_000 }
          )
        }, 60_000)

        navigator.geolocation.getCurrentPosition(
          pos => savePosition(pos.coords.latitude, pos.coords.longitude),
          undefined,
          { enableHighAccuracy: true, timeout: 10_000 }
        )
      }
    })

    return () => {
      if (capWatchId) {
        import('@capacitor/geolocation').then(({ Geolocation }) =>
          Geolocation.clearWatch({ id: capWatchId! })
        ).catch(() => {})
      }
      if (browserWatchId != null) navigator.geolocation.clearWatch(browserWatchId)
      if (saveIntervalRef.current != null) clearInterval(saveIntervalRef.current)
      if (companyId && driverId) clearDriverLocation(companyId, driverId).catch(() => {})
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId, driverId, driverName, tripId])

  // Geocode + route when active stop changes
  useEffect(() => {
    if (!stopAddress) return
    if (mapReadyRef.current) {
      drawRoute(stopAddress)
    } else {
      pendingRouteRef.current = stopAddress
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopAddress])

  async function drawRoute(address: string) {
    const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? ''
    const map = mapRef.current
    if (!map) return

    const geoRes = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${token}&limit=1&country=BE,NL,FR,DE,LU`
    ).catch(() => null)
    if (!geoRes?.ok) return
    const geoData = await geoRes.json()
    if (!geoData.features?.length) return
    const [stopLng, stopLat] = geoData.features[0].center as [number, number]

    stopMarkerRef.current?.remove()
    stopMarkerRef.current = new mapboxgl.Marker({ element: makeStopEl() })
      .setLngLat([stopLng, stopLat])
      .addTo(map)

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { longitude, latitude } = pos.coords
        driverMarkerRef.current?.setLngLat([longitude, latitude]).addTo(map)

        const dirRes = await fetch(
          `https://api.mapbox.com/directions/v5/mapbox/driving/${longitude},${latitude};${stopLng},${stopLat}?geometries=geojson&overview=full&access_token=${token}`
        ).catch(() => null)
        if (!dirRes?.ok) return
        const dirData = await dirRes.json()
        if (!dirData.routes?.length) return

        const geometry = dirData.routes[0].geometry
        if (map.getLayer('convoy-route')) map.removeLayer('convoy-route')
        if (map.getSource('convoy-route')) map.removeSource('convoy-route')

        map.addSource('convoy-route', {
          type: 'geojson',
          data: { type: 'Feature', properties: {}, geometry },
        })
        map.addLayer({
          id: 'convoy-route',
          type: 'line',
          source: 'convoy-route',
          paint: { 'line-color': '#3b82f6', 'line-width': 5, 'line-opacity': 0.85 },
          layout: { 'line-join': 'round', 'line-cap': 'round' },
        })

        const bounds = new mapboxgl.LngLatBounds()
        ;(geometry.coordinates as [number, number][]).forEach(c => bounds.extend(c))
        map.fitBounds(bounds, { padding: 60, maxZoom: 16 })
      },
      () => map.flyTo({ center: [stopLng, stopLat], zoom: 13 }),
      { enableHighAccuracy: true, timeout: 5000 }
    )
  }

  return (
    <div ref={containerRef} className="w-full rounded-2xl overflow-hidden" style={{ height: 220 }} />
  )
}
