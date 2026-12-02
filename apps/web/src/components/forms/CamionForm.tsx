'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { createVehicle, updateVehicle } from '@/lib/firestore'

interface Props {
  initial?: {
    id?: string
    name?: string
    licensePlate?: string
    type?: string
    brand?: string
    model?: string
    year?: string
    notes?: string
    nextInspection?: string
    nextMaintenance?: string
    insuranceExpiry?: string
  }
}

export function CamionForm({ initial }: Props) {
  const router = useRouter()
  const { profile } = useAuth()
  const { t } = useLang()
  const [name, setName] = useState(initial?.name ?? '')
  const [licensePlate, setLicensePlate] = useState(initial?.licensePlate ?? '')
  const [type, setType] = useState(initial?.type ?? 'truck')
  const [brand, setBrand] = useState(initial?.brand ?? '')
  const [model, setModel] = useState(initial?.model ?? '')
  const [year, setYear] = useState(initial?.year ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [nextInspection, setNextInspection] = useState(initial?.nextInspection ?? '')
  const [nextMaintenance, setNextMaintenance] = useState(initial?.nextMaintenance ?? '')
  const [insuranceExpiry, setInsuranceExpiry] = useState(initial?.insuranceExpiry ?? '')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setSaving(true)
    const data = {
      name, licensePlate, type, brand, model, year, notes,
      nextInspection: nextInspection || null,
      nextMaintenance: nextMaintenance || null,
      insuranceExpiry: insuranceExpiry || null,
    }
    if (initial?.id) {
      await updateVehicle(profile.companyId, initial.id, data)
    } else {
      await createVehicle(profile.companyId, data)
    }
    router.push('/dashboard/camions')
  }

  const field = 'block w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500'
  const label = 'block text-sm font-medium text-slate-700 mb-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={label}>{t('name')}</label>
          <input className={field} value={name} onChange={e => setName(e.target.value)} required />
        </div>
        <div>
          <label className={label}>{t('licensePlate')}</label>
          <input className={field} value={licensePlate} onChange={e => setLicensePlate(e.target.value)} />
        </div>
      </div>

      <div>
        <label className={label}>{t('vehicleType')}</label>
        <select className={field} value={type} onChange={e => setType(e.target.value)}>
          <option value="truck">{t('typeTruck')}</option>
          <option value="trailer">{t('typeTrailer')}</option>
        </select>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className={label}>{t('brand')}</label>
          <input className={field} value={brand} onChange={e => setBrand(e.target.value)} />
        </div>
        <div>
          <label className={label}>{t('model')}</label>
          <input className={field} value={model} onChange={e => setModel(e.target.value)} />
        </div>
        <div>
          <label className={label}>{t('year')}</label>
          <input className={field} type="number" min="1990" max="2030" value={year} onChange={e => setYear(e.target.value)} />
        </div>
      </div>

      <hr className="border-slate-200" />
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{t('maintenanceAlerts')}</p>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className={label}>{t('nextInspection')}</label>
          <input className={field} type="date" value={nextInspection} onChange={e => setNextInspection(e.target.value)} />
        </div>
        <div>
          <label className={label}>{t('nextMaintenance')}</label>
          <input className={field} type="date" value={nextMaintenance} onChange={e => setNextMaintenance(e.target.value)} />
        </div>
        <div>
          <label className={label}>{t('insuranceExpiry')}</label>
          <input className={field} type="date" value={insuranceExpiry} onChange={e => setInsuranceExpiry(e.target.value)} />
        </div>
      </div>

      <div>
        <label className={label}>{t('notes')}</label>
        <textarea className={field} rows={3} value={notes} onChange={e => setNotes(e.target.value)} />
      </div>

      <div className="flex gap-3">
        <button type="button" onClick={() => router.push('/dashboard/camions')} className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
          {t('cancel')}
        </button>
        <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
          {saving ? t('saving') : t('save')}
        </button>
      </div>
    </form>
  )
}
