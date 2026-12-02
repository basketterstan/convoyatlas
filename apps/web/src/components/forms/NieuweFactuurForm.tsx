'use client'

import { useEffect, useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Timestamp } from 'firebase/firestore'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getClients, getCompletedTripsByClient, getCompany, createInvoice, addInvoiceItem, updateTrip } from '@/lib/firestore'
import { formatDate, formatCurrency, formatDuration } from '@/lib/format'

export function NieuweFactuurForm() {
  const router = useRouter()
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [clients, setClients] = useState<any[]>([])
  const [company, setCompany] = useState<any>(null)
  const [clientId, setClientId] = useState('')
  const [clientTrips, setClientTrips] = useState<any[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [dueDate, setDueDate] = useState(() => { const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10) })
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!profile?.companyId) return
    Promise.all([getClients(profile.companyId), getCompany(profile.companyId)]).then(([c, comp]) => { setClients(c); setCompany(comp) })
  }, [profile?.companyId])

  useEffect(() => {
    if (!clientId || !profile?.companyId) return
    setSelectedIds(new Set())
    getCompletedTripsByClient(profile.companyId, clientId).then(setClientTrips)
  }, [clientId, profile?.companyId])

  function toggleTrip(id: string) {
    setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }

  const selectedTrips = clientTrips.filter(trip => selectedIds.has(trip.id))

  function tripWaitingMins(trip: any) {
    return (trip.stops ?? []).reduce((s: number, stop: any) => s + (Number(stop.waitingMinutes) || 0), 0)
  }
  function tripSubtotal(trip: any) {
    const tar = trip.tariff
    if (!tar) return 0
    const km = trip.distanceKm ?? 0, mins = trip.durationMinutes ?? 0
    const waitMins = tripWaitingMins(trip)
    return km * tar.pricePerKm + (mins / 60) * tar.hourlyRate + (trip.loadingStops ?? 0) * tar.loadingSurcharge + (trip.unloadingStops ?? 0) * tar.unloadingSurcharge + (trip.fuelSurcharge ? tar.fuelSurcharge : 0) + (waitMins / 60) * (tar.waitingCostRate ?? 0)
  }

  const totals = useMemo(() => {
    let subtotal = 0, vatAmount = 0
    for (const trip of selectedTrips) {
      const tar = trip.tariff
      if (!tar) continue
      const sub = tripSubtotal(trip)
      subtotal += sub; vatAmount += sub * (tar.vatRate / 100)
    }
    return { subtotal, vatAmount, total: subtotal + vatAmount }
  }, [selectedTrips])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (selectedIds.size === 0) { setError(t('selectClientFirst')); return }
    if (!profile?.companyId || !company) return
    setLoading(true); setError('')
    try {
      const seq = company.invoiceSequence ?? 1
      const invoiceNumber = `${company.invoicePrefix ?? 'F'}${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`
      const clientName = clients.find(c => c.id === clientId)?.name ?? ''
      const invoiceId = await createInvoice(profile.companyId, {
        clientId, clientName, invoiceNumber,
        issueDate: Timestamp.now(),
        dueDate: Timestamp.fromDate(new Date(dueDate)),
        subtotal: totals.subtotal, vatAmount: totals.vatAmount, total: totals.total,
        notes: notes || null, status: 'draft',
      })
      for (const trip of selectedTrips) {
        const tar = trip.tariff
        const km = trip.distanceKm ?? 0, mins = trip.durationMinutes ?? 0
        const waitMins = tripWaitingMins(trip)
        const baseSubtotal = tar ? km * tar.pricePerKm + (mins / 60) * tar.hourlyRate + (trip.loadingStops ?? 0) * tar.loadingSurcharge + (trip.unloadingStops ?? 0) * tar.unloadingSurcharge + (trip.fuelSurcharge ? tar.fuelSurcharge : 0) : 0
        const vatRate = tar?.vatRate ?? 21
        const startDate = trip.startTime?.toDate ? trip.startTime.toDate() : new Date(trip.startTime)
        await addInvoiceItem(profile.companyId, invoiceId, {
          tripId: trip.id,
          description: `${t('tripLabel')} ${formatDate(startDate)} — ${trip.startAddress ?? '?'} → ${trip.endAddress ?? '?'} (${km} km, ${mins ? formatDuration(mins) : '—'})`,
          quantity: 1, unitPrice: baseSubtotal, vatRate, total: baseSubtotal * (1 + vatRate / 100),
        })
        if (waitMins > 0 && tar?.waitingCostRate > 0) {
          const waitCost = (waitMins / 60) * tar.waitingCostRate
          await addInvoiceItem(profile.companyId, invoiceId, {
            tripId: trip.id,
            description: `${t('waitingCostLine')} (${waitMins} min)`,
            quantity: 1, unitPrice: waitCost, vatRate, total: waitCost * (1 + vatRate / 100),
          })
        }
        await updateTrip(profile.companyId, trip.id, { status: 'invoiced', invoiceId })
      }
      router.push(`/dashboard/facturen/${invoiceId}`)
    } catch (err: any) { setError(err.message) }
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('client')} *</label>
          <select value={clientId} onChange={e => setClientId(e.target.value)} required className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">{t('selectClient')}</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('dueDate')} *</label>
          <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} required className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>

      {clientId && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">{t('selectTrips')} <span className="font-normal text-slate-400">({clientTrips.length} {t('available')})</span></label>
          {clientTrips.length === 0 ? (
            <div className="border border-slate-200 rounded-lg p-6 text-center text-slate-400 text-sm">{t('noCompletedTrips')}</div>
          ) : (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {clientTrips.map(trip => {
                const sub = tripSubtotal(trip)
                const km = trip.distanceKm ?? 0; const mins = trip.durationMinutes ?? 0
                const checked = selectedIds.has(trip.id)
                const startDate = trip.startTime?.toDate ? trip.startTime.toDate() : new Date(trip.startTime)
                return (
                  <label key={trip.id} className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 ${checked ? 'bg-blue-50' : ''}`}>
                    <input type="checkbox" checked={checked} onChange={() => toggleTrip(trip.id)} className="w-4 h-4 rounded border-slate-300 text-blue-600" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-800">{formatDate(startDate)}</div>
                      <div className="text-xs text-slate-400">{km} km · {mins ? formatDuration(mins) : '—'}</div>
                    </div>
                    <div className="text-sm font-semibold">{formatCurrency(sub)}</div>
                  </label>
                )
              })}
            </div>
          )}
          {clientTrips.length > 0 && <button type="button" onClick={() => setSelectedIds(new Set(clientTrips.map(trip => trip.id)))} className="mt-2 text-xs text-blue-600 hover:underline">{t('allSelect')}</button>}
        </div>
      )}

      {selectedTrips.length > 0 && (
        <div className="bg-slate-50 rounded-lg p-4 border border-slate-200 text-sm space-y-1">
          <div className="flex justify-between text-slate-600"><span>{t('subtotal')}</span><span>{formatCurrency(totals.subtotal)}</span></div>
          <div className="flex justify-between text-slate-600"><span>{t('vat')}</span><span>{formatCurrency(totals.vatAmount)}</span></div>
          <div className="flex justify-between font-bold text-slate-900 text-base pt-1 border-t border-slate-200"><span>{t('totalIncl')}</span><span>{formatCurrency(totals.total)}</span></div>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('notes')}</label>
        <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
      </div>
      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
      <div className="flex gap-3">
        <button type="button" onClick={() => router.back()} className="px-4 py-2.5 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50">{t('cancel')}</button>
        <button type="submit" disabled={loading} className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg text-sm">{loading ? t('creating') : t('createInvoice')}</button>
      </div>
    </form>
  )
}
