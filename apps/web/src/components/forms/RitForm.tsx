'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Timestamp } from 'firebase/firestore'
import { Plus, Trash2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { createTrip, updateTrip, getClients, getTariffs, getRegisteredDrivers, getCompany, createInvoice, addInvoiceItem } from '@/lib/firestore'

interface ExtraCost { description: string; amount: number }
interface Stop { id: string; address: string; type: 'loading' | 'unloading'; status: 'pending' | 'arrived' | 'done' }
interface Props { initial?: any; preDriverId?: string; preDate?: string; onSuccess?: () => void; onCancel?: () => void }

export function RitForm({ initial, preDriverId, preDate, onSuccess, onCancel }: Props) {
  const router = useRouter()
  const { profile } = useAuth()
  const { t } = useLang()
  const [clients, setClients] = useState<any[]>([])
  const [tariffs, setTariffs] = useState<any[]>([])
  const [drivers, setDrivers] = useState<any[]>([])
  const [form, setForm] = useState({
    clientId: initial?.clientId ?? '', tariffId: initial?.tariffId ?? '',
    driverId: initial?.driverId ?? preDriverId ?? '', startAddress: initial?.startAddress ?? '',
    endAddress: initial?.endAddress ?? '',
    startDate: initial?.startTime?.toDate ? initial.startTime.toDate().toISOString().slice(0, 10) : (preDate ?? new Date().toISOString().slice(0, 10)),
    startTimeVal: initial?.startTime?.toDate ? initial.startTime.toDate().toISOString().slice(11, 16) : new Date().toTimeString().slice(0, 5),
    endDate: initial?.endTime?.toDate ? initial.endTime.toDate().toISOString().slice(0, 10) : '',
    endTimeVal: initial?.endTime?.toDate ? initial.endTime.toDate().toISOString().slice(11, 16) : '',
    distanceKm: initial?.distanceKm ?? '', durationMinutes: initial?.durationMinutes ?? '',
    loadingStops: initial?.loadingStops ?? 0, unloadingStops: initial?.unloadingStops ?? 0,
    fuelSurcharge: initial?.fuelSurcharge ?? false, notes: initial?.notes ?? '',
    status: initial?.status ?? 'completed',
  })
  const [extraCosts, setExtraCosts] = useState<ExtraCost[]>(initial?.extraCosts ?? [])
  const [stops, setStops] = useState<Stop[]>(initial?.stops ?? [])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!profile?.companyId) return
    Promise.all([getClients(profile.companyId), getTariffs(profile.companyId), getRegisteredDrivers(profile.companyId)])
      .then(([c, tar, d]) => { setClients(c); setTariffs(tar); setDrivers(d) })
  }, [profile?.companyId])

  const selectedTariff = tariffs.find(tar => tar.id === form.tariffId)

  function update(key: string, value: any) {
    setForm(f => {
      const next = { ...f, [key]: value }
      const startStr = `${next.startDate}T${next.startTimeVal}`
      const endStr = next.endDate && next.endTimeVal ? `${next.endDate}T${next.endTimeVal}` : ''
      if (endStr) {
        const mins = Math.round((new Date(endStr).getTime() - new Date(startStr).getTime()) / 60000)
        if (mins > 0) next.durationMinutes = mins
      }
      return next
    })
  }

  function combinedStart() { return `${form.startDate}T${form.startTimeVal}` }
  function combinedEnd() { return form.endDate && form.endTimeVal ? `${form.endDate}T${form.endTimeVal}` : '' }

  const km = Number(form.distanceKm) || 0
  const mins = Number(form.durationMinutes) || 0
  const tar = selectedTariff
  const extraTotal = extraCosts.reduce((s, c) => s + (Number(c.amount) || 0), 0)
  const sub = (tar ? km * tar.pricePerKm + (mins / 60) * tar.hourlyRate + Number(form.loadingStops) * tar.loadingSurcharge + Number(form.unloadingStops) * tar.unloadingSurcharge + (form.fuelSurcharge ? tar.fuelSurcharge : 0) : 0) + extraTotal
  const vatAmt = sub * ((tar?.vatRate ?? 21) / 100)
  const total = sub + vatAmt

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    setError('')
    const clientName = clients.find(c => c.id === form.clientId)?.name ?? ''
    const driverName = drivers.find(d => d.id === form.driverId)?.fullName ?? ''
    const tariffSnap = tar ? { pricePerKm: tar.pricePerKm, hourlyRate: tar.hourlyRate, loadingSurcharge: tar.loadingSurcharge, unloadingSurcharge: tar.unloadingSurcharge, fuelSurcharge: tar.fuelSurcharge, vatRate: tar.vatRate } : null
    const payload = {
      clientId: form.clientId, clientName, tariffId: form.tariffId, tariff: tariffSnap,
      driverId: form.driverId, driverName,
      startAddress: form.startAddress || null, endAddress: form.endAddress || null,
      startTime: Timestamp.fromDate(new Date(combinedStart())),
      endTime: combinedEnd() ? Timestamp.fromDate(new Date(combinedEnd())) : null,
      distanceKm: form.distanceKm !== '' ? Number(form.distanceKm) : null,
      durationMinutes: form.durationMinutes !== '' ? Number(form.durationMinutes) : null,
      loadingStops: Number(form.loadingStops), unloadingStops: Number(form.unloadingStops),
      fuelSurcharge: form.fuelSurcharge, notes: form.notes || null, status: form.status,
      extraCosts: extraCosts.filter(c => c.description || c.amount),
      stops: stops.filter(s => s.address),
    }
    try {
      let tripId: string
      if (initial?.id) {
        await updateTrip(profile.companyId, initial.id, payload)
        tripId = initial.id
      } else {
        tripId = await createTrip(profile.companyId, payload)
      }

      // Auto-create draft invoice when trip is completed for the first time
      const wasAlreadyCompleted = initial?.status === 'completed' || initial?.status === 'invoiced'
      if (payload.status === 'completed' && !wasAlreadyCompleted && tar && sub > 0) {
        try {
          const company = await getCompany(profile.companyId) as any
          const seq: number = company?.invoiceSequence ?? 1
          const prefix = company?.invoicePrefix ?? 'F'
          const year = new Date().getFullYear()
          const invoiceNumber = `${prefix}-${year}-${String(seq).padStart(4, '0')}`
          const vatRate = tar.vatRate ?? 21
          const vatAmt2 = sub * (vatRate / 100)
          const issueDate = Timestamp.now()
          const due = new Date(); due.setDate(due.getDate() + 30)

          const invoiceId = await createInvoice(profile.companyId, {
            invoiceNumber, clientId: form.clientId, clientName,
            issueDate, dueDate: Timestamp.fromDate(due),
            subtotal: sub, vatAmount: vatAmt2, total: sub + vatAmt2,
            status: 'draft', tripIds: [tripId],
          })

          const items: { description: string; unitPrice: number; vatRate: number; total: number }[] = []
          if (km > 0) items.push({ description: `${km} km × €${tar.pricePerKm}/km`, unitPrice: km * tar.pricePerKm, vatRate, total: km * tar.pricePerKm })
          if (mins > 0) items.push({ description: `${(mins / 60).toFixed(2)}u × €${tar.hourlyRate}/u`, unitPrice: (mins / 60) * tar.hourlyRate, vatRate, total: (mins / 60) * tar.hourlyRate })
          if (Number(form.loadingStops) > 0) items.push({ description: `${form.loadingStops}× ${t('loadingStops')}`, unitPrice: tar.loadingSurcharge, vatRate, total: Number(form.loadingStops) * tar.loadingSurcharge })
          if (Number(form.unloadingStops) > 0) items.push({ description: `${form.unloadingStops}× ${t('unloadingStops')}`, unitPrice: tar.unloadingSurcharge, vatRate, total: Number(form.unloadingStops) * tar.unloadingSurcharge })
          if (form.fuelSurcharge) items.push({ description: t('fuelSurcharge'), unitPrice: tar.fuelSurcharge, vatRate, total: tar.fuelSurcharge })
          for (const c of extraCosts.filter(c => c.amount > 0)) items.push({ description: c.description || t('extraCosts'), unitPrice: Number(c.amount), vatRate, total: Number(c.amount) })

          await Promise.all(items.map(item => addInvoiceItem(profile.companyId, invoiceId, item)))
        } catch {}
      }

      if (onSuccess) onSuccess()
      else router.push('/dashboard/ritten')
    } catch (err: any) { setError(err.message) }
    setLoading(false)
  }

  const sel = (label: string, key: string, options: { value: string; label: string }[], req = false) => (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}{req ? ' *' : ''}</label>
      <select value={(form as any)[key]} onChange={e => update(key, e.target.value)} required={req} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
        <option value="">{t('select')}</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )

  const statusOptions = [
    { value: 'completed', label: t('completed') },
    { value: 'in_progress', label: t('inProgress') },
    { value: 'invoiced', label: t('invoiced') },
  ]

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {sel(t('client'), 'clientId', clients.map(c => ({ value: c.id, label: c.name })), true)}
        {sel(t('selectRate'), 'tariffId', tariffs.map(t => ({ value: t.id, label: t.name })), true)}
        {sel(t('driver'), 'driverId', drivers.map(d => ({ value: d.id, label: d.fullName })), true)}
        {sel(t('status'), 'status', statusOptions)}
      </div>
      {/* Departure */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('departureTime')} *</label>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={form.startDate} onChange={e => update('startDate', e.target.value)} required className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input type="time" value={form.startTimeVal} onChange={e => update('startTimeVal', e.target.value)} required className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      {/* Arrival */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('arrivalTime')}</label>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={form.endDate} onChange={e => update('endDate', e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <input type="time" value={form.endTimeVal} onChange={e => update('endTimeVal', e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      <div><label className="block text-sm font-medium text-slate-700 mb-1.5">{t('departureAddress')}</label><input type="text" value={form.startAddress} onChange={e => update('startAddress', e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
      <div><label className="block text-sm font-medium text-slate-700 mb-1.5">{t('destinationAddress')}</label><input type="text" value={form.endAddress} onChange={e => update('endAddress', e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
      <div className="grid grid-cols-2 gap-4">
        {(['distanceKm', 'durationMinutes', 'loadingStops', 'unloadingStops'] as const).map((key, i) => (
          <div key={key}><label className="block text-sm font-medium text-slate-700 mb-1.5">{[t('distanceKm'), t('durationMin'), t('loadingStops'), t('unloadingStops')][i]}</label><input type="number" min="0" step={key === 'distanceKm' ? '0.1' : '1'} value={(form as any)[key]} onChange={e => update(key, e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <input id="fuel" type="checkbox" checked={form.fuelSurcharge} onChange={e => update('fuelSurcharge', e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-blue-600" />
        <label htmlFor="fuel" className="text-sm text-slate-700">{t('fuelSurcharge')}{tar ? ` (€${tar.fuelSurcharge})` : ''}</label>
      </div>
      {/* Extra costs */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-medium text-slate-700">{t('extraCosts')}</label>
          <button type="button" onClick={() => setExtraCosts(c => [...c, { description: '', amount: 0 }])} className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700">
            <Plus className="w-3.5 h-3.5" />{t('addCost')}
          </button>
        </div>
        {extraCosts.length === 0 ? (
          <p className="text-xs text-slate-400">{t('noExtraCosts')}</p>
        ) : (
          <div className="space-y-2">
            {extraCosts.map((cost, i) => (
              <div key={i} className="flex gap-2 items-center">
                <input type="text" placeholder={t('costDescription')} value={cost.description} onChange={e => setExtraCosts(c => c.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <input type="number" min="0" step="0.01" placeholder="0.00" value={cost.amount || ''} onChange={e => setExtraCosts(c => c.map((x, j) => j === i ? { ...x, amount: Number(e.target.value) } : x))} className="w-28 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <button type="button" onClick={() => setExtraCosts(c => c.filter((_, j) => j !== i))} className="p-2 text-slate-400 hover:text-red-500 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stops */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="block text-sm font-medium text-slate-700">{t('stops')}</label>
          <button type="button" onClick={() => setStops(s => [...s, { id: crypto.randomUUID(), address: '', type: 'loading', status: 'pending' }])} className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700">
            <Plus className="w-3.5 h-3.5" />{t('addStop')}
          </button>
        </div>
        {stops.length === 0 ? (
          <p className="text-xs text-slate-400">{t('noStops')}</p>
        ) : (
          <div className="space-y-2">
            {stops.map((stop, i) => (
              <div key={stop.id} className="flex gap-2 items-center">
                <select value={stop.type} onChange={e => setStops(s => s.map((x, j) => j === i ? { ...x, type: e.target.value as Stop['type'] } : x))} className="w-32 px-2 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="loading">{t('stopLoading')}</option>
                  <option value="unloading">{t('stopUnloading')}</option>
                </select>
                <input type="text" placeholder={t('stopAddress')} value={stop.address} onChange={e => setStops(s => s.map((x, j) => j === i ? { ...x, address: e.target.value } : x))} className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <button type="button" onClick={() => setStops(s => s.filter((_, j) => j !== i))} className="p-2 text-slate-400 hover:text-red-500 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div><label className="block text-sm font-medium text-slate-700 mb-1.5">{t('notes')}</label><textarea value={form.notes} onChange={e => update('notes', e.target.value)} rows={3} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" /></div>

      {tar && sub > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800 space-y-1">
          <p className="font-semibold mb-2">{t('estimate')}</p>
          {km > 0 && <div className="flex justify-between"><span>{km} km × €{tar.pricePerKm}/km</span><span>€{(km * tar.pricePerKm).toFixed(2)}</span></div>}
          {mins > 0 && <div className="flex justify-between"><span>{(mins / 60).toFixed(2)}u × €{tar.hourlyRate}/u</span><span>€{((mins / 60) * tar.hourlyRate).toFixed(2)}</span></div>}
          {extraCosts.filter(c => c.amount > 0).map((c, i) => <div key={i} className="flex justify-between"><span>{c.description || t('extraCosts')}</span><span>€{Number(c.amount).toFixed(2)}</span></div>)}
          <div className="flex justify-between border-t border-blue-200 pt-1"><span>{t('subtotal')}</span><span>€{sub.toFixed(2)}</span></div>
          <div className="flex justify-between"><span>{t('vat')} {tar.vatRate}%</span><span>€{vatAmt.toFixed(2)}</span></div>
          <div className="flex justify-between font-bold"><span>{t('total')}</span><span>€{total.toFixed(2)}</span></div>
        </div>
      )}

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
      <div className="flex gap-3 pt-2">
        <button type="button" onClick={() => onCancel ? onCancel() : router.back()} className="px-4 py-2.5 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50">{t('cancel')}</button>
        <button type="submit" disabled={loading} className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg text-sm">{loading ? t('saving') : t('save')}</button>
      </div>
    </form>
  )
}
