'use client'

import { useEffect, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

interface MapTrackerProps {
  stopAddress: string | null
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

export function MapTracker({ stopAddress }: MapTrackerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const driverMarkerRef = useRef<mapboxgl.Marker | null>(null)
  const stopMarkerRef = useRef<mapboxgl.Marker | null>(null)
  const watchIdRef = useRef<number | null>(null)
  const mapReadyRef = useRef(false)
  const pendingRouteRef = useRef<string | null>(null)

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
      if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // GPS watch — moves marker, no API call
  useEffect(() => {
    if (typeof navigator === 'undefined') return

    function onPosition(pos: GeolocationPosition) {
      const { longitude, latitude } = pos.coords
      const lngLat: [number, number] = [longitude, latitude]
      const map = mapRef.current
      if (!map) return
      driverMarkerRef.current?.setLngLat(lngLat).addTo(map)
    }

    watchIdRef.current = navigator.geolocation.watchPosition(onPosition, undefined, {
      enableHighAccuracy: true,
      maximumAge: 60_000,
    })

    return () => {
      if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current)
    }
  }, [])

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

    // Geocode stop address
    const geoRes = await fetch(
      `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${token}&limit=1&country=BE,NL,FR,DE,LU`
    ).catch(() => null)
    if (!geoRes?.ok) return
    const geoData = await geoRes.json()
    if (!geoData.features?.length) return
    const [stopLng, stopLat] = geoData.features[0].center as [number, number]

    // Place stop marker
    stopMarkerRef.current?.remove()
    stopMarkerRef.current = new mapboxgl.Marker({ element: makeStopEl() })
      .setLngLat([stopLng, stopLat])
      .addTo(map)

    // Get driver position, then fetch route (1 Directions call per stop)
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

        // Remove old route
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

        // Fit both markers
        const bounds = new mapboxgl.LngLatBounds()
        ;(geometry.coordinates as [number, number][]).forEach(c => bounds.extend(c))
        map.fitBounds(bounds, { padding: 60, maxZoom: 16 })
      },
      () => {
        // No GPS: just center on stop
        map.flyTo({ center: [stopLng, stopLat], zoom: 13 })
      },
      { enableHighAccuracy: true, timeout: 5000 }
    )
  }

  return (
    <div
      ref={containerRef}
      className="w-full rounded-2xl overflow-hidden"
      style={{ height: 220 }}
    />
  )
}
