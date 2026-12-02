'use client'

import { useEffect, useState } from 'react'
import { Camera, Plus, Trash2, X, Receipt } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getCostsByDriver, createCost, deleteCost, getTripsByDriver } from '@/lib/firestore'
import { storage } from '@/lib/firebase'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'

type CostType = 'tol' | 'parking' | 'brandstof' | 'overig'

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

const COST_TYPES: CostType[] = ['tol', 'parking', 'brandstof', 'overig']

function costTypeLabel(type: CostType, lang: string) {
  const map: Record<CostType, [string, string, string]> = {
    tol:       ['Tol',      'Péage',       'Toll'],
    parking:   ['Parking',  'Parking',     'Parking'],
    brandstof: ['Brandstof','Carburant',   'Fuel'],
    overig:    ['Overig',   'Autre',       'Other'],
  }
  const [nl, fr, en] = map[type]
  return lang === 'nl' ? nl : lang === 'fr' ? fr : en
}

const TYPE_COLORS: Record<CostType, string> = {
  tol:       'bg-red-100 text-red-700',
  parking:   'bg-orange-100 text-orange-700',
  brandstof: 'bg-yellow-100 text-yellow-700',
  overig:    'bg-slate-100 text-slate-700',
}

export default function KostenPage() {
  const { profile } = useAuth()
  const { lang } = useLang()
  const [costs, setCosts] = useState<any[]>([])
  const [trips, setTrips] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  // Form state
  const [type, setType] = useState<CostType>('tol')
  const [amount, setAmount] = useState('')
  const [tripId, setTripId] = useState('')
  const [note, setNote] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  useEffect(() => {
    if (!profile?.companyId || !profile?.id) return
    const today = todayStr()
    Promise.all([
      getCostsByDriver(profile.companyId, profile.id, today),
      getTripsByDriver(profile.companyId, profile.id, today),
    ]).then(([c, t]) => {
      setCosts(c)
      setTrips(t)
      if (t.length > 0) setTripId(t[0].id)
    }).finally(() => setLoading(false))
  }, [profile?.companyId, profile?.id])

  function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    setPhotoFile(file)
    if (file) {
      const reader = new FileReader()
      reader.onload = ev => setPhotoPreview(ev.target?.result as string)
      reader.readAsDataURL(file)
    } else {
      setPhotoPreview(null)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!amount || !profile?.companyId || !profile?.id) return
    setSaving(true)
    try {
      let ticketUrl: string | undefined
      if (photoFile) {
        const path = `companies/${profile.companyId}/costs/${Date.now()}_ticket.jpg`
        const ref = storageRef(storage, path)
        await uploadBytes(ref, photoFile, { contentType: 'image/jpeg' })
        ticketUrl = await getDownloadURL(ref)
      }
      const id = await createCost(profile.companyId, {
        driverId: profile.id,
        date: todayStr(),
        type,
        amount: parseFloat(amount),
        tripId: tripId || undefined,
        note: note.trim() || undefined,
        ticketUrl,
      })
      setCosts(c => [{ id, type, amount: parseFloat(amount), note: note.trim() || undefined, tripId: tripId || undefined, ticketUrl }, ...c])
      setAmount(''); setNote(''); setPhotoFile(null); setPhotoPreview(null); setShowForm(false)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(costId: string) {
    if (!profile?.companyId) return
    await deleteCost(profile.companyId, costId)
    setCosts(c => c.filter(x => x.id !== costId))
  }

  const totalToday = costs.reduce((s, c) => s + (Number(c.amount) || 0), 0)

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <div className="bg-slate-900 text-white px-5 pt-12 pb-6">
        <h1 className="text-xl font-bold">{lbl('Kosten', 'Frais', 'Expenses')}</h1>
        <p className="text-slate-400 text-sm mt-0.5">
          {new Date().toLocaleDateString(
            lang === 'nl' ? 'nl-BE' : lang === 'fr' ? 'fr-BE' : 'en-GB',
            { weekday: 'short', day: 'numeric', month: 'long' }
          )}
        </p>
        {costs.length > 0 && (
          <div className="mt-4">
            <div className="text-3xl font-bold">€{totalToday.toFixed(2)}</div>
            <div className="text-xs text-slate-400 mt-0.5">{lbl('Totaal vandaag', "Total aujourd'hui", 'Total today')}</div>
          </div>
        )}
      </div>

      <div className="px-4 py-4 space-y-3">
        {/* Add button */}
        <button
          onClick={() => setShowForm(true)}
          className="w-full bg-blue-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-blue-200 active:bg-blue-700"
        >
          <Plus className="w-5 h-5" />
          {lbl('Kost toevoegen', 'Ajouter un frais', 'Add expense')}
        </button>

        {/* Cost list */}
        {loading ? (
          <div className="text-center text-slate-400 py-12 text-sm">{lbl('Laden...', 'Chargement...', 'Loading...')}</div>
        ) : costs.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
            <Receipt className="w-10 h-10 text-slate-200 mx-auto mb-3" />
            <p className="font-semibold text-slate-700">{lbl('Geen kosten vandaag', 'Pas de frais aujourd\'hui', 'No expenses today')}</p>
          </div>
        ) : (
          <>
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
              {lbl('Vandaag', "Aujourd'hui", 'Today')} · {costs.length} {costs.length === 1 ? lbl('kost', 'frais', 'expense') : lbl('kosten', 'frais', 'expenses')}
            </h2>
            {costs.map(cost => (
              <div key={cost.id} className="bg-white rounded-2xl shadow-sm px-4 py-3 flex items-center gap-3">
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${TYPE_COLORS[cost.type as CostType] ?? TYPE_COLORS.overig}`}>
                  {costTypeLabel(cost.type, lang)}
                </span>
                <div className="flex-1 min-w-0">
                  {cost.note && <p className="text-sm text-slate-700 truncate">{cost.note}</p>}
                  {cost.ticketUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cost.ticketUrl} alt="ticket" className="mt-1 h-10 w-14 object-cover rounded-lg border border-slate-100" />
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="font-bold text-slate-900">€{Number(cost.amount).toFixed(2)}</div>
                </div>
                <button
                  onClick={() => handleDelete(cost.id)}
                  className="w-7 h-7 flex items-center justify-center rounded-full bg-slate-100 active:bg-red-100 flex-shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Add cost sheet */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-end justify-center z-50">
          <div className="bg-white rounded-t-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 bg-slate-200 rounded-full" />
            </div>
            <form onSubmit={handleSubmit} className="px-5 pb-10 space-y-5">
              <div className="flex items-center justify-between pt-1">
                <h2 className="font-bold text-lg text-slate-900">{lbl('Kost toevoegen', 'Ajouter frais', 'Add expense')}</h2>
                <button type="button" onClick={() => setShowForm(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100">
                  <X className="w-4 h-4 text-slate-500" />
                </button>
              </div>

              {/* Type selector */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{lbl('Type', 'Type', 'Type')}</label>
                <div className="grid grid-cols-4 gap-2">
                  {COST_TYPES.map(t => (
                    <button
                      key={t} type="button"
                      onClick={() => setType(t)}
                      className={`py-2.5 rounded-xl text-xs font-semibold border-2 transition-colors ${
                        type === t ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 bg-white'
                      }`}
                    >
                      {costTypeLabel(t, lang)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{lbl('Bedrag', 'Montant', 'Amount')}</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-medium">€</span>
                  <input
                    type="number" step="0.01" min="0" required
                    value={amount} onChange={e => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full border border-slate-200 rounded-xl pl-8 pr-4 py-3.5 text-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                  />
                </div>
              </div>

              {/* Trip selector */}
              {trips.length > 0 && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">{lbl('Rit', 'Trajet', 'Trip')}</label>
                  <select
                    value={tripId} onChange={e => setTripId(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                  >
                    <option value="">{lbl('Geen rit', 'Aucun trajet', 'No trip')}</option>
                    {trips.map(tr => (
                      <option key={tr.id} value={tr.id}>
                        {tr.clientName ?? tr.startAddress ?? `Rit ${tr.id.slice(-4)}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Note */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">{lbl('Notitie', 'Note', 'Note')}</label>
                <input
                  type="text"
                  value={note} onChange={e => setNote(e.target.value)}
                  placeholder={lbl('Optioneel', 'Optionnel', 'Optional')}
                  className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
                />
              </div>

              {/* Ticket photo */}
              <div>
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-2">
                  <Camera className="w-4 h-4 text-slate-400" />
                  {lbl('Ticket foto', 'Photo ticket', 'Ticket photo')}
                  <span className="text-xs font-normal text-slate-400">{lbl('(optioneel)', '(optionnel)', '(optional)')}</span>
                </label>
                {photoPreview ? (
                  <div className="relative inline-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoPreview} alt="Ticket" className="h-28 w-auto object-cover rounded-xl border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => { setPhotoFile(null); setPhotoPreview(null) }}
                      className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-xl h-24 cursor-pointer hover:border-blue-400 transition-colors active:bg-slate-50">
                    <Camera className="w-6 h-6 text-slate-300" />
                    <span className="text-xs text-slate-400">{lbl('Foto nemen', 'Prendre photo', 'Take photo')}</span>
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhoto} />
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={saving || !amount}
                className="w-full bg-blue-600 text-white font-bold py-4 rounded-2xl active:bg-blue-700 disabled:opacity-50"
              >
                {saving ? '...' : lbl('Opslaan', 'Enregistrer', 'Save')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
