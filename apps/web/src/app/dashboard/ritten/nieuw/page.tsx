'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { RitForm } from '@/components/forms/RitForm'

function NieuweRitContent() {
  const searchParams = useSearchParams()
  const preDriverId = searchParams.get('driverId') ?? undefined
  const preDate = searchParams.get('date') ?? undefined

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Rit toevoegen</h1>
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <RitForm preDriverId={preDriverId} preDate={preDate} />
      </div>
    </div>
  )
}

export default function NieuweRitPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-400 text-sm">Laden…</div>}>
      <NieuweRitContent />
    </Suspense>
  )
}
