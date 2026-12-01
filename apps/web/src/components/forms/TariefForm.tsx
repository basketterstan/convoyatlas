'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { createTariff, updateTariff } from '@/lib/firestore'

interface Props { initial?: any; clients: { id: string; name: string }[] }

export function TariefForm({ initial, clients }: Props) {
  const router = useRouter()
  const { profile } = useAuth()
  const [form, setForm] = useState({
    name: initial?.name ?? '', clientId: initial?.clientId ?? '',
    pricePerKm: initial?.pricePerKm ?? 0, hourlyRate: initial?.hourlyRate ?? 0,
    loadingSurcharge: initial?.loadingSurcharge ?? 0, unloadingSurcharge: initial?.unloadingSurcharge ?? 0,
    fuelSurcharge: initial?.fuelSurcharge ?? 0, vatRate: initial?.vatRate ?? 21,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    setError('')
    const payload = { ...form, clientId: form.clientId || null, pricePerKm: Number(form.pricePerKm), hourlyRate: Number(form.hourlyRate), loadingSurcharge: Number(form.loadingSurcharge), unloadingSurcharge: Number(form.unloadingSurcharge), fuelSurcharge: Number(form.fuelSurcharge), vatRate: Number(form.vatRate) }
    try {
      if (initial?.id) await updateTariff(profile.companyId, initial.id, payload)
      else await createTariff(profile.companyId, payload)
      router.push('/dashboard/tarieven')
    } catch (err: any) { setError(err.message) }
    setLoading(false)
  }

  const num = (label: string, key: string, suffix = '€') => (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">{suffix}</span>
        <input type="number" step="0.0001" min="0" value={(form as any)[key]} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} className="w-full pl-8 pr-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
    </div>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Naam *</label>
        <input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Klant (optioneel)</label>
        <select value={form.clientId} onChange={e => setForm(p => ({ ...p, clientId: e.target.value }))} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">— Geldt voor alle klanten —</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <hr className="border-slate-200" />
      <div className="grid grid-cols-2 gap-4">
        {num('€/km', 'pricePerKm')}
        {num('€/uur', 'hourlyRate')}
        {num('Laadtoeslag', 'loadingSurcharge')}
        {num('Lostoeslag', 'unloadingSurcharge')}
        {num('Brandstoftoeslag', 'fuelSurcharge')}
        {num('BTW %', 'vatRate', '%')}
      </div>
      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
      <div className="flex gap-3 pt-2">
        <button type="button" onClick={() => router.back()} className="px-4 py-2.5 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50">Annuleren</button>
        <button type="submit" disabled={loading} className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg text-sm">{loading ? 'Opslaan...' : 'Opslaan'}</button>
      </div>
    </form>
  )
}
