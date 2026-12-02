'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { createVehicle, updateVehicle, getRegisteredDrivers } from '@/lib/firestore'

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
    tachographExpiry?: string
    insurancePolicyNumber?: string
    vehicleStatus?: string
    fuelType?: string
    mileage?: string
    maxWeight?: string
    loadVolume?: string
    maxPallets?: string
    currentDriverId?: string
  }
  onSuccess?: () => void
  onCancel?: () => void
}

export function CamionForm({ initial, onSuccess, onCancel }: Props) {
  const router = useRouter()
  const { profile } = useAuth()
  const { t } = useLang()
  const [drivers, setDrivers] = useState<any[]>([])

  const [form, setForm] = useState({
    name: initial?.name ?? '',
    licensePlate: initial?.licensePlate ?? '',
    type: initial?.type ?? 'truck',
    brand: initial?.brand ?? '',
    model: initial?.model ?? '',
    year: initial?.year ?? '',
    notes: initial?.notes ?? '',
    nextInspection: initial?.nextInspection ?? '',
    nextMaintenance: initial?.nextMaintenance ?? '',
    insuranceExpiry: initial?.insuranceExpiry ?? '',
    tachographExpiry: initial?.tachographExpiry ?? '',
    insurancePolicyNumber: initial?.insurancePolicyNumber ?? '',
    vehicleStatus: initial?.vehicleStatus ?? 'available',
    fuelType: initial?.fuelType ?? 'diesel',
    mileage: initial?.mileage ?? '',
    maxWeight: initial?.maxWeight ?? '',
    loadVolume: initial?.loadVolume ?? '',
    maxPallets: initial?.maxPallets ?? '',
    currentDriverId: initial?.currentDriverId ?? '',
  })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!profile?.companyId) return
    getRegisteredDrivers(profile.companyId).then(setDrivers)
  }, [profile?.companyId])

  function upd(key: string, val: string) {
    setForm(f => ({ ...f, [key]: val }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setSaving(true)
    const data = {
      name: form.name,
      licensePlate: form.licensePlate || null,
      type: form.type,
      brand: form.brand || null,
      model: form.model || null,
      year: form.year || null,
      notes: form.notes || null,
      nextInspection: form.nextInspection || null,
      nextMaintenance: form.nextMaintenance || null,
      insuranceExpiry: form.insuranceExpiry || null,
      tachographExpiry: form.tachographExpiry || null,
      insurancePolicyNumber: form.insurancePolicyNumber || null,
      vehicleStatus: form.vehicleStatus,
      fuelType: form.fuelType,
      mileage: form.mileage !== '' ? Number(form.mileage) : null,
      maxWeight: form.maxWeight !== '' ? Number(form.maxWeight) : null,
      loadVolume: form.loadVolume !== '' ? Number(form.loadVolume) : null,
      maxPallets: form.maxPallets !== '' ? Number(form.maxPallets) : null,
      currentDriverId: form.currentDriverId || null,
      currentDriverName: drivers.find(d => d.id === form.currentDriverId)?.fullName ?? null,
    }
    if (initial?.id) {
      await updateVehicle(profile.companyId, initial.id, data)
    } else {
      await createVehicle(profile.companyId, data)
    }
    if (onSuccess) onSuccess()
    else router.push('/dashboard/camions')
    setSaving(false)
  }

  const fi = 'block w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500'
  const lb = 'block text-sm font-medium text-slate-700 mb-1'
  const section = 'text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 mt-1'

  const statusColor: Record<string, string> = {
    available: 'bg-green-100 text-green-700',
    in_use: 'bg-blue-100 text-blue-700',
    maintenance: 'bg-amber-100 text-amber-700',
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">

      {/* ── Basisinfo ── */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={lb}>{t('name')} *</label>
          <input className={fi} value={form.name} onChange={e => upd('name', e.target.value)} required />
        </div>
        <div>
          <label className={lb}>{t('licensePlate')}</label>
          <input className={fi} value={form.licensePlate} onChange={e => upd('licensePlate', e.target.value)} placeholder="1-ABC-234" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={lb}>{t('vehicleType')}</label>
          <select className={fi} value={form.type} onChange={e => upd('type', e.target.value)}>
            <option value="truck">{t('typeTruck')}</option>
            <option value="trailer">{t('typeTrailer')}</option>
          </select>
        </div>
        <div>
          <label className={lb}>{t('vehicleStatus')}</label>
          <select className={`${fi} ${statusColor[form.vehicleStatus] ?? ''}`} value={form.vehicleStatus} onChange={e => upd('vehicleStatus', e.target.value)}>
            <option value="available">{t('statusAvailable')}</option>
            <option value="in_use">{t('statusInUse')}</option>
            <option value="maintenance">{t('statusMaintenance')}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <div>
          <label className={lb}>{t('brand')}</label>
          <input className={fi} value={form.brand} onChange={e => upd('brand', e.target.value)} placeholder="Volvo" />
        </div>
        <div>
          <label className={lb}>{t('model')}</label>
          <input className={fi} value={form.model} onChange={e => upd('model', e.target.value)} placeholder="FH16" />
        </div>
        <div>
          <label className={lb}>{t('year')}</label>
          <input className={fi} type="number" min="1990" max="2030" value={form.year} onChange={e => upd('year', e.target.value)} />
        </div>
        <div>
          <label className={lb}>{t('fuelType')}</label>
          <select className={fi} value={form.fuelType} onChange={e => upd('fuelType', e.target.value)}>
            <option value="diesel">{t('fuelDiesel')}</option>
            <option value="electric">{t('fuelElectric')}</option>
            <option value="hybrid">{t('fuelHybrid')}</option>
            <option value="gas">{t('fuelGas')}</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={lb}>{t('currentDriver')}</label>
          <select className={fi} value={form.currentDriverId} onChange={e => upd('currentDriverId', e.target.value)}>
            <option value="">{t('noDriver')}</option>
            {drivers.map(d => <option key={d.id} value={d.id}>{d.fullName}</option>)}
          </select>
        </div>
        <div>
          <label className={lb}>{t('mileage')}</label>
          <input className={fi} type="number" min="0" value={form.mileage} onChange={e => upd('mileage', e.target.value)} placeholder="0" />
        </div>
      </div>

      <hr className="border-slate-100" />

      {/* ── Capaciteit ── */}
      <p className={section}>{t('vehicleCapacity')}</p>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className={lb}>{t('maxWeight')}</label>
          <input className={fi} type="number" min="0" value={form.maxWeight} onChange={e => upd('maxWeight', e.target.value)} placeholder="24000" />
        </div>
        <div>
          <label className={lb}>{t('loadVolume')}</label>
          <input className={fi} type="number" min="0" step="0.1" value={form.loadVolume} onChange={e => upd('loadVolume', e.target.value)} placeholder="82" />
        </div>
        <div>
          <label className={lb}>{t('maxPallets')}</label>
          <input className={fi} type="number" min="0" value={form.maxPallets} onChange={e => upd('maxPallets', e.target.value)} placeholder="33" />
        </div>
      </div>

      <hr className="border-slate-100" />

      {/* ── Administratief ── */}
      <p className={section}>{t('vehicleAdminSection')}</p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={lb}>{t('nextInspection')} (APK/keuring)</label>
          <input className={fi} type="date" value={form.nextInspection} onChange={e => upd('nextInspection', e.target.value)} />
        </div>
        <div>
          <label className={lb}>{t('tachographExpiry')}</label>
          <input className={fi} type="date" value={form.tachographExpiry} onChange={e => upd('tachographExpiry', e.target.value)} />
        </div>
        <div>
          <label className={lb}>{t('insuranceExpiry')}</label>
          <input className={fi} type="date" value={form.insuranceExpiry} onChange={e => upd('insuranceExpiry', e.target.value)} />
        </div>
        <div>
          <label className={lb}>{t('insurancePolicyNumber')}</label>
          <input className={fi} value={form.insurancePolicyNumber} onChange={e => upd('insurancePolicyNumber', e.target.value)} placeholder="POL-123456" />
        </div>
        <div>
          <label className={lb}>{t('nextMaintenance')}</label>
          <input className={fi} type="date" value={form.nextMaintenance} onChange={e => upd('nextMaintenance', e.target.value)} />
        </div>
      </div>

      <div>
        <label className={lb}>{t('notes')}</label>
        <textarea className={fi} rows={2} value={form.notes} onChange={e => upd('notes', e.target.value)} />
      </div>

      <div className="flex gap-3 pt-1">
        <button
          type="button"
          onClick={() => onCancel ? onCancel() : router.push('/dashboard/camions')}
          className="px-4 py-2 text-sm text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
        >
          {t('cancel')}
        </button>
        <button
          type="submit"
          disabled={saving}
          className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {saving ? t('saving') : t('save')}
        </button>
      </div>
    </form>
  )
}
