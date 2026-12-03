'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  Trash2, MapPin, CheckCircle2, Camera, PenLine, X,
  Navigation, Phone, Plus, Minus, ChevronLeft, Package, MessageCircle, Send,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrip, deleteTrip, updateTripStops, updateTrip, sendTripMessage, onTripSnapshot } from '@/lib/firestore'
import { storage } from '@/lib/firebase'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { RitForm } from '@/components/forms/RitForm'
import { formatDate } from '@/lib/format'
import dynamic from 'next/dynamic'

const MapTracker = dynamic(() => import('@/components/driver/MapTracker').then(m => m.MapTracker), { ssr: false })

type StopStatus = 'pending' | 'arrived' | 'done'
interface Stop {
  id: string
  address: string
  type: 'loading' | 'unloading'
  status: StopStatus
  waitingMinutes?: number
  pallets?: number
  receiverName?: string
  cmrPhotoUrls?: string[]
  signatureUrl?: string
  arrivalTime?: string
  doneTime?: string
}

// ─── Signature canvas ────────────────────────────────────────────────────────

function SignatureCanvas({ onCapture }: { onCapture: (dataUrl: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const hasStrokes = useRef(false)
  const { lang } = useLang()

  function getPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = canvasRef.current!.getBoundingClientRect()
    const scaleX = canvasRef.current!.width / rect.width
    const scaleY = canvasRef.current!.height / rect.height
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY }
  }

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    drawing.current = true
    const ctx = canvasRef.current!.getContext('2d')!
    const pos = getPos(e)
    ctx.beginPath(); ctx.moveTo(pos.x, pos.y)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    const ctx = canvasRef.current!.getContext('2d')!
    ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#1e293b'
    const pos = getPos(e)
    ctx.lineTo(pos.x, pos.y); ctx.stroke()
    hasStrokes.current = true
  }

  function onUp() {
    drawing.current = false
    if (hasStrokes.current) onCapture(canvasRef.current!.toDataURL('image/png'))
  }

  function clear() {
    const canvas = canvasRef.current!
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height)
    hasStrokes.current = false; onCapture(null)
  }

  return (
    <div className="border-2 border-dashed border-slate-200 rounded-xl overflow-hidden bg-white">
      <canvas
        ref={canvasRef} width={600} height={180}
        className="w-full touch-none cursor-crosshair"
        style={{ display: 'block' }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
      />
      <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-t border-slate-100">
        <span className="text-xs text-slate-400">{lang === 'nl' ? 'Teken hier' : lang === 'fr' ? 'Signez ici' : 'Sign here'}</span>
        <button type="button" onClick={clear} className="text-xs text-slate-400 hover:text-red-500 font-medium">
          {lang === 'nl' ? 'Wissen' : lang === 'fr' ? 'Effacer' : 'Clear'}
        </button>
      </div>
    </div>
  )
}

// ─── Stop completion modal ────────────────────────────────────────────────────

interface DoneModalProps {
  stop: Stop
  companyId: string
  tripId: string
  onConfirm: (data: Partial<Stop>) => Promise<void>
  onCancel: () => void
}

function DoneModal({ stop, companyId, tripId, onConfirm, onCancel }: DoneModalProps) {
  const { lang } = useLang()
  const [photoFiles, setPhotoFiles] = useState<File[]>([])
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([])
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null)
  const [pallets, setPallets] = useState(stop.pallets ?? 0)
  const [receiverName, setReceiverName] = useState(stop.receiverName ?? '')
  const [uploading, setUploading] = useState(false)

  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  function addPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    setPhotoFiles(f => [...f, file])
    const reader = new FileReader()
    reader.onload = ev => setPhotoPreviews(p => [...p, ev.target?.result as string])
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  function removePhoto(i: number) {
    setPhotoFiles(f => f.filter((_, j) => j !== i))
    setPhotoPreviews(p => p.filter((_, j) => j !== i))
  }

  async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
    return (await fetch(dataUrl)).blob()
  }

  async function handleConfirm() {
    setUploading(true)
    try {
      const cmrPhotoUrls: string[] = [...(stop.cmrPhotoUrls ?? [])]

      for (let i = 0; i < photoFiles.length; i++) {
        const path = `companies/${companyId}/trips/${tripId}/stops/${stop.id}/cmr_${Date.now()}_${i}.jpg`
        const ref = storageRef(storage, path)
        await uploadBytes(ref, photoFiles[i], { contentType: 'image/jpeg' })
        cmrPhotoUrls.push(await getDownloadURL(ref))
      }

      let signatureUrl: string | undefined
      if (sigDataUrl) {
        const blob = await dataUrlToBlob(sigDataUrl)
        const path = `companies/${companyId}/trips/${tripId}/stops/${stop.id}/signature.png`
        const ref = storageRef(storage, path)
        await uploadBytes(ref, blob, { contentType: 'image/png' })
        signatureUrl = await getDownloadURL(ref)
      }

      await onConfirm({
        pallets,
        receiverName: receiverName.trim() || undefined,
        cmrPhotoUrls: cmrPhotoUrls.length > 0 ? cmrPhotoUrls : undefined,
        signatureUrl: signatureUrl ?? stop.signatureUrl,
        doneTime: new Date().toISOString(),
      })
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-end justify-center z-50">
      <div className="bg-white rounded-t-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto">
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 bg-slate-200 rounded-full" />
        </div>

        <div className="px-5 pb-8 space-y-5">
          <div className="flex items-center justify-between pt-1">
            <div>
              <h2 className="font-bold text-slate-900 text-lg">{lbl('Stop afronden', "Terminer l'arrêt", 'Complete stop')}</h2>
              <p className="text-sm text-slate-500 mt-0.5 truncate max-w-[260px]">{stop.address}</p>
            </div>
            <button onClick={onCancel} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100">
              <X className="w-4 h-4 text-slate-500" />
            </button>
          </div>

          {/* Pallet counter */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
              <Package className="w-4 h-4 text-slate-400" />
              {lbl('Pallets', 'Palettes', 'Pallets')}
            </label>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setPallets(p => Math.max(0, p - 1))}
                className="w-11 h-11 rounded-2xl bg-slate-100 flex items-center justify-center active:bg-slate-200"
              >
                <Minus className="w-5 h-5 text-slate-600" />
              </button>
              <span className="text-3xl font-bold text-slate-900 w-10 text-center">{pallets}</span>
              <button
                type="button"
                onClick={() => setPallets(p => p + 1)}
                className="w-11 h-11 rounded-2xl bg-blue-600 flex items-center justify-center active:bg-blue-700"
              >
                <Plus className="w-5 h-5 text-white" />
              </button>
            </div>
          </div>

          {/* Receiver name */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              {lbl('Naam ontvanger', 'Nom du destinataire', 'Receiver name')}
            </label>
            <input
              type="text"
              value={receiverName}
              onChange={e => setReceiverName(e.target.value)}
              placeholder={lbl('Optioneel', 'Optionnel', 'Optional')}
              className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50"
            />
          </div>

          {/* CMR photos */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
              <Camera className="w-4 h-4 text-slate-400" />
              {lbl('CMR-foto\'s', 'Photos CMR', 'CMR photos')}
              {photoPreviews.length > 0 && (
                <span className="text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-medium">
                  {photoPreviews.length}
                </span>
              )}
            </label>
            <div className="flex gap-2 flex-wrap">
              {photoPreviews.map((src, i) => (
                <div key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`CMR ${i + 1}`} className="w-20 h-20 object-cover rounded-xl border border-slate-200" />
                  <button
                    onClick={() => removePhoto(i)}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  <span className="absolute bottom-1 left-1 text-[10px] bg-black/50 text-white px-1 rounded">p.{i + 1}</span>
                </div>
              ))}
              <label className="w-20 h-20 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-blue-400 transition-colors active:bg-slate-50">
                <Camera className="w-5 h-5 text-slate-300" />
                <span className="text-[10px] text-slate-400">{lbl('Toevoegen', 'Ajouter', 'Add')}</span>
                <input type="file" accept="image/*" capture="environment" className="hidden" onChange={addPhoto} />
              </label>
            </div>
          </div>

          {/* Signature */}
          <div>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 mb-3">
              <PenLine className="w-4 h-4 text-slate-400" />
              {lbl('Handtekening', 'Signature', 'Signature')}
              <span className="text-xs text-slate-400 font-normal">{lbl('(optioneel)', '(optionnelle)', '(optional)')}</span>
            </label>
            <SignatureCanvas onCapture={setSigDataUrl} />
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => onConfirm({ doneTime: new Date().toISOString() })}
              disabled={uploading}
              className="flex-1 border border-slate-200 text-slate-600 py-3.5 rounded-2xl text-sm font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              {lbl('Overslaan', 'Passer', 'Skip')}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={uploading}
              className="flex-[2] bg-green-600 hover:bg-green-700 text-white py-3.5 rounded-2xl text-sm font-bold disabled:opacity-60"
            >
              {uploading ? '...' : lbl('Stop bevestigen', 'Confirmer', 'Confirm stop')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Driver trip view ─────────────────────────────────────────────────────────

function DriverTripView({ rit, companyId, profile }: { rit: any; companyId: string; profile: any }) {
  const { lang } = useLang()
  const router = useRouter()
  const [stops, setStops] = useState<Stop[]>(rit.stops ?? [])
  const [saving, setSaving] = useState<string | null>(null)
  const [doneModal, setDoneModal] = useState<Stop | null>(null)
  const [tripStatus, setTripStatus] = useState(rit.status ?? 'planned')
  const [tripError, setTripError] = useState<string | null>(null)
  const [incomingMsg, setIncomingMsg] = useState<any>(null)
  const seenMsgIds = useRef(new Set<string>((rit.messages ?? []).map((m: any) => m.id)))

  // Sync realtime snapshot updates to local state
  useEffect(() => { setStops(rit.stops ?? []) }, [rit.stops])
  useEffect(() => { setTripStatus(rit.status ?? 'planned') }, [rit.status])
  useEffect(() => {
    for (const msg of (rit.messages ?? []) as any[]) {
      if (!seenMsgIds.current.has(msg.id)) {
        seenMsgIds.current.add(msg.id)
        setIncomingMsg(msg)
      }
    }
  }, [rit.messages])

  const date = rit.startTime?.toDate ? rit.startTime.toDate() : rit.startTime ? new Date(rit.startTime) : null
  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  const doneCount = stops.filter(s => s.status === 'done').length
  const totalStops = stops.length
  const remaining = totalStops - doneCount
  const activeStop = stops.find(s => s.status === 'arrived') ?? stops.find(s => s.status === 'pending')
  const allDone = stops.length > 0 && stops.every(s => s.status === 'done')

  async function markStop(stopId: string, newStatus: StopStatus, extra: Partial<Stop> = {}) {
    setSaving(stopId)
    const extra2: Partial<Stop> = { ...extra }
    if (newStatus === 'arrived' && !extra2.arrivalTime) extra2.arrivalTime = new Date().toISOString()
    const updated = stops.map(s => s.id === stopId ? { ...s, status: newStatus, ...extra2 } : s)
    try {
      await updateTripStops(companyId, rit.id, updated)
      setStops(updated)
    } catch {
      setTripError(lbl('Kon stop niet bijwerken. Probeer opnieuw.', 'Impossible de mettre à jour. Réessayez.', 'Could not update stop. Try again.'))
    } finally {
      setSaving(null)
    }
  }

  async function handleDoneConfirm(data: Partial<Stop>) {
    if (!doneModal) return
    await markStop(doneModal.id, 'done', data)
    setDoneModal(null)
  }

  async function startTrip() {
    setSaving('trip')
    setTripError(null)
    try {
      await updateTrip(companyId, rit.id, { status: 'in_progress', actualStartTime: new Date().toISOString() })
      setTripStatus('in_progress')
    } catch {
      setTripError(lbl('Kon rit niet starten. Probeer opnieuw.', 'Impossible de démarrer. Réessayez.', 'Could not start trip. Try again.'))
    } finally {
      setSaving(null)
    }
  }

  async function finishTrip() {
    if (!confirm(lbl('Rit afsluiten?', 'Terminer le trajet?', 'Finish trip?'))) return
    setSaving('trip')
    setTripError(null)
    try {
      await updateTrip(companyId, rit.id, { status: 'completed' })
      setTripStatus('completed')
      router.push('/dashboard/vandaag')
    } catch {
      setTripError(lbl('Kon rit niet afsluiten. Probeer opnieuw.', 'Impossible de terminer. Réessayez.', 'Could not finish trip. Try again.'))
    } finally {
      setSaving(null)
    }
  }

  const isActive = tripStatus === 'in_progress'
  const headerBg = isActive ? 'bg-gradient-to-b from-blue-700 to-blue-600' : 'bg-slate-900'

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <div className={`${headerBg} text-white px-5 pt-10 pb-6 transition-colors`}>
        <div className="flex items-center gap-3 mb-5">
          <button onClick={() => router.push('/dashboard/vandaag')} className="w-9 h-9 flex items-center justify-center rounded-full bg-white/10 active:bg-white/20 flex-shrink-0">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            {isActive && (
              <div className="flex items-center gap-1.5 mb-0.5">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <span className="text-[11px] font-bold text-blue-200 uppercase tracking-widest">
                  {lbl('Rit actief', 'Trajet actif', 'Trip active')}
                </span>
              </div>
            )}
            <h1 className="font-bold text-lg truncate leading-tight">
              {rit.clientName ?? lbl('Rit details', 'Détails trajet', 'Trip details')}
            </h1>
            {date && !isActive && (
              <p className="text-slate-400 text-xs mt-0.5">
                {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                {rit.durationMinutes && (() => {
                  const eta = new Date(date.getTime() + rit.durationMinutes * 60_000)
                  return ` → ${eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                })()}
              </p>
            )}
          </div>
          {!isActive && (
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full flex-shrink-0 ${
              tripStatus === 'completed' ? 'bg-green-500/20 text-green-300' : 'bg-slate-700 text-slate-400'
            }`}>
              {tripStatus === 'completed' ? lbl('Klaar', 'Terminé', 'Done') : lbl('Niet gestart', 'Pas commencé', 'Not started')}
            </span>
          )}
        </div>

        {/* Active trip: big stops counter */}
        {isActive && totalStops > 0 && (
          <div className="bg-white/10 rounded-2xl p-4">
            <div className="flex items-end justify-between mb-3">
              <div>
                <div className="text-5xl font-black leading-none">{remaining}</div>
                <div className="text-blue-200 text-sm mt-1">
                  {lbl('stops resterend', 'arrêts restants', 'stops remaining')}
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold">{doneCount}<span className="text-blue-300 font-normal text-lg">/{totalStops}</span></div>
                <div className="text-blue-200 text-sm">{lbl('afgerond', 'terminés', 'done')}</div>
              </div>
            </div>
            <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-green-400 rounded-full transition-all duration-500"
                style={{ width: `${(doneCount / totalStops) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Active trip: no stops */}
        {isActive && totalStops === 0 && (
          <div className="bg-white/10 rounded-2xl px-4 py-3 flex items-center gap-3">
            <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse flex-shrink-0" />
            <div>
              <div className="font-bold">{lbl('Onderweg', 'En route', 'On the way')}</div>
              {rit.distanceKm && <div className="text-blue-200 text-sm">{rit.distanceKm} km</div>}
            </div>
          </div>
        )}

        {/* Not started: compact progress bar if stops */}
        {!isActive && totalStops > 0 && (
          <div>
            <div className="flex justify-between text-xs text-slate-400 mb-1.5">
              <span>{doneCount}/{totalStops} {lbl('stops', 'arrêts', 'stops')}</span>
              {rit.distanceKm && <span>{rit.distanceKm} km</span>}
            </div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${(doneCount / totalStops) * 100}%` }} />
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-4 space-y-3">
        {/* Start trip button */}
        {(tripStatus === 'planned' || tripStatus === 'pending') && (
          <button
            onClick={startTrip}
            disabled={saving === 'trip'}
            className="w-full bg-blue-600 text-white font-bold py-5 rounded-2xl flex items-center justify-center gap-3 shadow-lg shadow-blue-200 active:bg-blue-700 disabled:opacity-60 text-lg"
          >
            <span className="text-xl">▶</span>
            {saving === 'trip' ? '...' : lbl('Rit starten', 'Démarrer trajet', 'Start trip')}
          </button>
        )}
        {tripError && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">{tripError}</div>
        )}

        {/* Route info */}
        {(rit.startAddress || rit.notes) && (
          <div className="bg-white rounded-2xl px-4 py-3 shadow-sm space-y-1.5">
            {rit.startAddress && (
              <div className="flex items-start gap-2 text-sm text-slate-700">
                <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                <span className="leading-tight">
                  {rit.startAddress}
                  {rit.endAddress && <span className="text-slate-400"> → {rit.endAddress}</span>}
                </span>
              </div>
            )}
            {rit.notes && <p className="text-xs text-slate-400 pl-6">{rit.notes}</p>}
          </div>
        )}

        {/* Live map — always shown when trip is active so location is tracked */}
        {isActive && (
          <MapTracker
            stopAddress={activeStop?.address ?? null}
            companyId={companyId}
            driverId={profile?.id}
            driverName={profile?.fullName}
            tripId={rit.id}
            clientName={rit.clientName}
            vehicleName={rit.vehicleName}
          />
        )}

        {/* Stops */}
        {totalStops > 0 && (
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
            {lbl('Stoppunten', 'Arrêts', 'Stops')}
          </h2>
        )}

        {stops.length === 0 && tripStatus !== 'pending' && tripStatus !== 'planned' && (
          <div className="bg-white rounded-2xl p-6 text-center text-slate-400 text-sm shadow-sm">
            {lbl('Geen stops', 'Pas d\'arrêts', 'No stops')}
          </div>
        )}

        {stops.map((stop, i) => {
          const isStopActive = stop.status === 'arrived'
          const isDone = stop.status === 'done'
          const isNext = !isDone && !isStopActive && stops.slice(0, i).every(s => s.status === 'done')

          return (
            <div
              key={stop.id}
              className={`bg-white rounded-2xl shadow-sm overflow-hidden transition-all ${
                isStopActive ? 'ring-2 ring-blue-500' : ''
              } ${isDone ? 'opacity-60' : ''}`}
            >
              <div className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    isDone ? 'bg-green-100' : isStopActive ? 'bg-blue-100' : 'bg-slate-100'
                  }`}>
                    {isDone
                      ? <CheckCircle2 className="w-4 h-4 text-green-600" />
                      : <span className={`text-xs font-bold ${isStopActive ? 'text-blue-600' : 'text-slate-400'}`}>{i + 1}</span>
                    }
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={`text-xs font-semibold uppercase tracking-wide ${
                        stop.type === 'loading' ? 'text-orange-500' : 'text-blue-500'
                      }`}>
                        {stop.type === 'loading' ? lbl('Laden', 'Chargement', 'Loading') : lbl('Lossen', 'Déchargement', 'Unloading')}
                      </span>
                      {isStopActive && (
                        <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 rounded-full font-semibold">
                          {lbl('Huidig', 'Actuel', 'Current')}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 leading-tight">{stop.address}</p>

                    {isDone && (
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-400">
                        {stop.pallets != null && stop.pallets > 0 && <span>{stop.pallets} {lbl('pallets', 'palettes', 'pallets')}</span>}
                        {stop.receiverName && <span>{stop.receiverName}</span>}
                        {stop.cmrPhotoUrls && stop.cmrPhotoUrls.length > 0 && <span>{stop.cmrPhotoUrls.length} CMR</span>}
                      </div>
                    )}

                    {!isDone && (
                      <a
                        href={`https://maps.google.com/?q=${encodeURIComponent(stop.address)}`}
                        target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium mt-1.5"
                      >
                        <Navigation className="w-3 h-3" />
                        {lbl('Navigeer', 'Naviguer', 'Navigate')}
                      </a>
                    )}
                  </div>
                </div>

                {isStopActive && (
                  <div className="mt-3">
                    <button
                      onClick={() => setDoneModal(stop)}
                      disabled={saving === stop.id}
                      className="w-full bg-green-600 text-white font-bold py-3.5 rounded-xl text-sm active:bg-green-700 disabled:opacity-50"
                    >
                      {saving === stop.id ? '...' : lbl('Stop afronden', "Terminer l'arrêt", 'Complete stop')}
                    </button>
                  </div>
                )}

                {isNext && isActive && (
                  <div className="mt-3">
                    <button
                      onClick={() => markStop(stop.id, 'arrived')}
                      disabled={saving === stop.id}
                      className="w-full border-2 border-blue-500 text-blue-600 font-bold py-3 rounded-xl text-sm active:bg-blue-50 disabled:opacity-50"
                    >
                      {saving === stop.id ? '...' : lbl('Aangekomen', 'Arrivé', 'Arrived')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}

        {/* Finish trip / Contact */}
        <div className="space-y-2 pb-6">
          {rit.phone && (
            <a
              href={`tel:${rit.phone}`}
              className="flex items-center justify-center gap-2 w-full border border-slate-200 bg-white text-slate-700 font-semibold py-3.5 rounded-2xl text-sm active:bg-slate-50"
            >
              <Phone className="w-4 h-4 text-slate-400" />
              {lbl('Bel kantoor', 'Appeler bureau', 'Call office')}
            </a>
          )}

          {(allDone || stops.length === 0) && isActive && (
            <button
              onClick={finishTrip}
              disabled={saving === 'trip'}
              className="w-full bg-green-600 text-white font-bold py-5 rounded-2xl text-lg shadow-lg shadow-green-200 active:bg-green-700 disabled:opacity-50"
            >
              {saving === 'trip' ? '...' : lbl('✓  Rit afsluiten', '✓  Terminer le trajet', '✓  Finish trip')}
            </button>
          )}
        </div>
      </div>

      {/* Done modal */}
      {doneModal && (
        <DoneModal
          stop={doneModal}
          companyId={companyId}
          tripId={rit.id}
          onConfirm={handleDoneConfirm}
          onCancel={() => setDoneModal(null)}
        />
      )}

      {/* Incoming message overlay */}
      {incomingMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/70">
          <div className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl">
            <div className="text-center mb-5">
              <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <MessageCircle className="w-8 h-8 text-blue-600" />
              </div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                {lbl('Bericht van kantoor', 'Message du bureau', 'Message from office')}
              </div>
              <div className="text-sm text-slate-500 font-medium">{incomingMsg.fromName}</div>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-2xl px-5 py-4 mb-5">
              <p className="text-slate-900 font-semibold text-center text-xl leading-snug">{incomingMsg.text}</p>
            </div>
            <button
              onClick={() => setIncomingMsg(null)}
              className="w-full bg-blue-600 text-white font-bold py-4 rounded-2xl text-base active:bg-blue-700"
            >
              {lbl('Gelezen ✓', 'Lu ✓', 'Read ✓')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function RitDetailClient() {
  const { id: paramId } = useParams<{ id: string }>()
  // Static export serves /_/index.html for all IDs — read real ID from URL as fallback
  const id = useState(() => {
    if (typeof window !== 'undefined' && paramId === '_') {
      const urlId = window.location.pathname.replace(/\/$/, '').split('/').pop()
      if (urlId && urlId !== '_') return urlId
    }
    return paramId
  })[0]
  const router = useRouter()
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [rit, setRit] = useState<any>(null)
  const [deleting, setDeleting] = useState(false)
  const [msgText, setMsgText] = useState('')
  const [msgSending, setMsgSending] = useState(false)

  useEffect(() => {
    if (!profile?.companyId) return
    // realtime for all — driver gets message overlays, admin sees live status
    return onTripSnapshot(profile.companyId, id, setRit)
  }, [profile?.companyId, id])

  async function handleDelete() {
    const msg = lang === 'nl' ? 'Rit verwijderen? Dit kan niet ongedaan worden gemaakt.'
      : lang === 'fr' ? 'Supprimer ce trajet ? Cette action est irréversible.'
      : 'Delete this trip? This cannot be undone.'
    if (!confirm(msg)) return
    setDeleting(true)
    await deleteTrip(profile!.companyId, id)
    router.push('/dashboard/ritten')
  }

  async function handleSendMessage() {
    if (!msgText.trim() || !profile?.companyId) return
    setMsgSending(true)
    try {
      await sendTripMessage(profile.companyId, id, msgText.trim(), profile.fullName ?? 'Admin')
      setMsgText('')
    } finally {
      setMsgSending(false)
    }
  }

  if (!rit) return <div className="p-8 text-slate-400">{t('loading')}</div>

  if (profile?.role === 'driver') {
    return <DriverTripView rit={rit} companyId={profile.companyId} profile={profile} />
  }

  return (
    <div className="p-8 max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">{t('editTrip')}</h1>
        <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-2 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors">
          <Trash2 className="w-4 h-4" />
          {t('deleteVehicle')}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><RitForm initial={rit} /></div>

      {/* Message section — only for active trips */}
      {rit.status === 'in_progress' && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <MessageCircle className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              {lang === 'nl' ? 'Bericht sturen naar chauffeur' : lang === 'fr' ? 'Envoyer un message au chauffeur' : 'Send message to driver'}
            </h2>
          </div>

          {/* Message history */}
          {(rit.messages ?? []).length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3 space-y-2 max-h-48 overflow-y-auto">
              {(rit.messages ?? []).map((msg: any) => (
                <div key={msg.id} className="bg-blue-50 rounded-lg px-3 py-2">
                  <div className="text-xs text-slate-400 mb-0.5">
                    {msg.fromName} · {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <div className="text-sm font-medium text-slate-900">{msg.text}</div>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={msgText}
              onChange={e => setMsgText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !msgSending && handleSendMessage()}
              placeholder={lang === 'nl' ? 'Typ een bericht...' : lang === 'fr' ? 'Tapez un message...' : 'Type a message...'}
              className="flex-1 border border-slate-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleSendMessage}
              disabled={!msgText.trim() || msgSending}
              className="px-4 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              {msgSending ? '...' : lang === 'nl' ? 'Stuur' : lang === 'fr' ? 'Envoyer' : 'Send'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
