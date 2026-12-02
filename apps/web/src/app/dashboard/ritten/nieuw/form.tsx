'use client'

import { useSearchParams } from 'next/navigation'
import { RitForm } from '@/components/forms/RitForm'

export default function NieuweRitForm() {
  const searchParams = useSearchParams()
  return (
    <RitForm
      preDriverId={searchParams.get('driverId') ?? undefined}
      preDate={searchParams.get('date') ?? undefined}
    />
  )
}
