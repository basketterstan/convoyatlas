'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Timestamp } from 'firebase/firestore'
import { useAuth } from '@/contexts/AuthContext'
import { createTrip, updateTrip, getClients, getTariffs, getDrivers } from '@/lib/firestore'

interface Props { initial?: any }

export function RitForm({ initial }: Props) {
  const router = useRouter()
  const { profile } = useAuth()
  const [clients, setClients] = useState<any[]>([])
  const [tariffs, setTariffs] = useState<any[]>([])
  const [drivers, setDrivers] = useState<any[]>([])
  const [form, setForm] = useState({
    clientId: initial?.clientId ?? '', tariffId: initial?.tariffId ?? '',
    driverId: initial?.driverId ?? '', startAddress: initial?.startAddress ?? '',
    endAddress: initial?.endAddress ?? '',
    startTime: initial?.startTime?.toDate ? initial.startTime.toDate().toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
    endTime: initial?.endTime?.toDate ? initial.endTime.toDate().toISOString().slice(0, 16) : '',
    distanceKm: initial?.distanceKm ?? '', durationMinutes: initial?.durationMinutes ?? '',
    loadingStops: initial?.loadingStops ?? 0, unloadingStops: initial?.unloadingStops ?? 0,
    fuelSurcharge: initial?.fuelSurcharge ?? false, notes: initial?.notes ?? '',
    status: initial?.status ?? 'completed',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!profile?.companyId) return
    Promise.all([getClients(profile.companyId), getTariffs(profile.companyId), getDrivers(profile.companyId)])
      .then(([c, t, d]) => { setClients(c); setTariffs(t); setDrivers(d) })
  }, [profile?.companyId])

  const selectedTariff = tariffs.find(t => t.id === form.tariffId)

  function update(key: string, value: any) {
    setForm(f => {
      const next = { ...f, [key]: value }
      if ((key === 'startTime' || key === 'endTime') && next.startTime && next.endTime) {
        const mins = Math.round((new Date(next.endTime).getTime() - new Date(next.startTime).getTime()) / 60000)
        if (mins > 0) next.durationMinutes = mins
      }
      return next
    })
  }

  const km = Number(form.distanceKm) || 0
  const mins = Number(form.durationMinutes) || 0
  const t = selectedTariff
  const sub = t ? km * t.pricePerKm + (mins / 60) * t.hourlyRate + Number(form.loadingStops) * t.loadingSurcharge + Number(form.unloadingStops) * t.unloadingSurcharge + (form.fuelSurcharge ? t.fuelSurcharge : 0) : 0
  const vatAmt = sub * ((t?.vatRate ?? 21) / 100)
  const total = sub + vatAmt

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    setError('')
    const clientName = clients.find(c => c.id === form.clientId)?.name ?? ''
    const driverName = drivers.find(d => d.id === form.driverId)?.fullName ?? ''
    const tariffSnap = t ? { pricePerKm: t.pricePerKm, hourlyRate: t.hourlyRate, loadingSurcharge: t.loadingSurcharge, unloadingSurcharge: t.unloadingSurcharge, fuelSurcharge: t.fuelSurcharge, vatRate: t.vatRate } : null
    const payload = {
      clientId: form.clientId, clientName, tariffId: form.tariffId, tariff: tariffSnap,
      driverId: form.driverId, driverName,
      startAddress: form.startAddress || null, endAddress: form.endAddress || null,
      startTime: Timestamp.fromDate(new Date(form.startTime)),
      endTime: form.endTime ? Timestamp.fromDate(new Date(form.endTime)) : null,
      distanceKm: form.distanceKm !== '' ? Number(form.distanceKm) : null,
      durationMinutes: form.durationMinutes !== '' ? Number(form.durationMinutes) : null,
      loadingStops: Number(form.loadingStops), unloadingStops: Number(form.unloadingStops),
      fuelSurcharge: form.fuelSurcharge, notes: form.notes || null, status: form.status,
    }
    try {
      if (initial?.id) await updateTrip(profile.companyId, initial.id, payload)
      else await createTrip(profile.companyId, payload)
      router.push('/dashboard/ritten')
    } catch (err: any) { setError(err.message) }
    setLoading(false)
  }

  const sel = (label: string, key: string, options: { value: string; label: string }[], req = false) => (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}{req ? ' *' : ''}</label>
      <select value={(form as any)[key]} onChange={e => update(key, e.target.value)} required={req} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
        <option value="">Selecteer...</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {sel('Klant', 'clientId', clients.map(c => ({ value: c.id, label: c.name })), true)}
        {sel('Tarief', 'tariffId', tariffs.map(t => ({ value: t.id, label: t.name })), true)}
        {sel('Chauffeur', 'driverId', drivers.map(d => ({ value: d.id, label: d.fullName })), true)}
        {sel('Status', 'status', [{ value: 'completed', label: 'Voltooid' }, { value: 'in_progress', label: 'Onderweg' }, { value: 'invoiced', label: 'Gefactureerd' }])}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="block text-sm font-medium text-slate-700 mb-1.5">Vertrektijd *</label><input type="datetime-local" value={form.startTime} onChange={e => update('startTime', e.target.value)} required className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
        <div><label className="block text-sm font-medium text-slate-700 mb-1.5">Aankomsttijd</label><input type="datetime-local" value={form.endTime} onChange={e => update('endTime', e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
      </div>
      <div><label className="block text-sm font-medium text-slate-700 mb-1.5">Vertrekadres</label><input type="text" value={form.startAddress} onChange={e => update('startAddress', e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
      <div><label className="block text-sm font-medium text-slate-700 mb-1.5">Bestemmingsadres</label><input type="text" value={form.endAddress} onChange={e => update('endAddress', e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
      <div className="grid grid-cols-2 gap-4">
        {['distanceKm', 'durationMinutes', 'loadingStops', 'unloadingStops'].map((key, i) => (
          <div key={key}><label className="block text-sm font-medium text-slate-700 mb-1.5">{['Afstand (km)', 'Duur (min)', 'Laadstops', 'Losstops'][i]}</label><input type="number" min="0" step={key === 'distanceKm' ? '0.1' : '1'} value={(form as any)[key]} onChange={e => update(key, e.target.value)} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div>
        ))}
      </div>
      <div className="flex items-center gap-3"><input id="fuel" type="checkbox" checked={form.fuelSurcharge} onChange={e => update('fuelSurcharge', e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-blue-600" /><label htmlFor="fuel" className="text-sm text-slate-700">Brandstoftoeslag{t ? ` (€${t.fuelSurcharge})` : ''}</label></div>
      <div><label className="block text-sm font-medium text-slate-700 mb-1.5">Opmerkingen</label><textarea value={form.notes} onChange={e => update('notes', e.target.value)} rows={3} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" /></div>

      {t && sub > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800 space-y-1">
          <p className="font-semibold mb-2">Voorberekening</p>
          {km > 0 && <div className="flex justify-between"><span>{km} km × €{t.pricePerKm}/km</span><span>€{(km * t.pricePerKm).toFixed(2)}</span></div>}
          {mins > 0 && <div className="flex justify-between"><span>{(mins / 60).toFixed(2)}u × €{t.hourlyRate}/u</span><span>€{((mins / 60) * t.hourlyRate).toFixed(2)}</span></div>}
          <div className="flex justify-between border-t border-blue-200 pt-1"><span>Subtotaal</span><span>€{sub.toFixed(2)}</span></div>
          <div className="flex justify-between"><span>BTW {t.vatRate}%</span><span>€{vatAmt.toFixed(2)}</span></div>
          <div className="flex justify-between font-bold"><span>Totaal</span><span>€{total.toFixed(2)}</span></div>
        </div>
      )}

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
      <div className="flex gap-3 pt-2">
        <button type="button" onClick={() => router.back()} className="px-4 py-2.5 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50">Annuleren</button>
        <button type="submit" disabled={loading} className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg text-sm">{loading ? 'Opslaan...' : 'Rit opslaan'}</button>
      </div>
    </form>
  )
}
