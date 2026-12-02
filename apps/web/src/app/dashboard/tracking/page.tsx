'use client'

import dynamic from 'next/dynamic'

const TrackingClient = dynamic(() => import('./TrackingClient'), { ssr: false })

export default function TrackingPage() {
  return <TrackingClient />
}
