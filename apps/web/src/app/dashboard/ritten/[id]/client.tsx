'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  Trash2, MapPin, CheckCircle2, Clock, ArrowRight, Camera, PenLine, X,
  Navigation, Phone, Plus, Minus, ChevronLeft, Package,
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrip, deleteTrip, updateTripStops, updateTrip } from '@/lib/firestore'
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

  const date = rit.startTime?.toDate ? rit.startTime.toDate() : rit.startTime ? new Date(rit.startTime) : null
  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  const doneCount = stops.filter(s => s.status === 'done').length
  const totalStops = stops.length
  const activeStop = stops.find(s => s.status === 'arrived') ?? stops.find(s => s.status === 'pending')

  async function markStop(stopId: string, newStatus: StopStatus, extra: Partial<Stop> = {}) {
    setSaving(stopId)
    const extra2: Partial<Stop> = { ...extra }
    if (newStatus === 'arrived' && !extra2.arrivalTime) extra2.arrivalTime = new Date().toISOString()
    const updated = stops.map(s => s.id === stopId ? { ...s, status: newStatus, ...extra2 } : s)
    await updateTripStops(companyId, rit.id, updated)
    setStops(updated)
    setSaving(null)
  }

  async function handleDoneConfirm(data: Partial<Stop>) {
    if (!doneModal) return
    await markStop(doneModal.id, 'done', data)
    setDoneModal(null)
  }

  async function startTrip() {
    setSaving('trip')
    await updateTrip(companyId, rit.id, { status: 'in_progress' })
    setTripStatus('in_progress')
    setSaving(null)
  }

  async function finishTrip() {
    if (!confirm(lbl('Rit afsluiten?', 'Terminer le trajet?', 'Finish trip?'))) return
    setSaving('trip')
    await updateTrip(companyId, rit.id, { status: 'completed' })
    setTripStatus('completed')
    setSaving(null)
    router.push('/dashboard/vandaag')
  }

  const allDone = stops.length > 0 && stops.every(s => s.status === 'done')

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <div className="bg-slate-900 text-white px-5 pt-10 pb-5">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={() => router.push('/dashboard/vandaag')} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 active:bg-white/20">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-base truncate">{rit.clientName ?? lbl('Rit details', 'Détails trajet', 'Trip details')}</h1>
            {date && <p className="text-slate-400 text-xs mt-0.5">
              {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              {rit.durationMinutes && (() => {
                const eta = new Date(date.getTime() + rit.durationMinutes * 60_000)
                return ` → ${eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              })()}
            </p>}
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
            tripStatus === 'in_progress' ? 'bg-blue-500/20 text-blue-300' :
            tripStatus === 'completed' ? 'bg-green-500/20 text-green-300' :
            'bg-slate-700 text-slate-400'
          }`}>
            {tripStatus === 'in_progress' ? lbl('Actief', 'Actif', 'Active') :
             tripStatus === 'completed' ? lbl('Klaar', 'Terminé', 'Done') :
             lbl('Niet gestart', 'Pas commencé', 'Not started')}
          </span>
        </div>

        {/* Progress bar */}
        {totalStops > 0 && (
          <div>
            <div className="flex justify-between text-xs text-slate-400 mb-1.5">
              <span>{doneCount}/{totalStops} {lbl('stops', 'arrêts', 'stops')}</span>
              {rit.distanceKm && <span>{rit.distanceKm} km</span>}
            </div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all"
                style={{ width: `${totalStops > 0 ? (doneCount / totalStops) * 100 : 0}%` }}
              />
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
            className="w-full bg-blue-600 text-white font-bold py-4 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-blue-200 active:bg-blue-700"
          >
            <span>▶</span>
            {saving === 'trip' ? '...' : lbl('Rit starten', 'Démarrer trajet', 'Start trip')}
          </button>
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

        {/* Live map */}
        {tripStatus === 'in_progress' && activeStop && (
          <MapTracker
            stopAddress={activeStop.address}
            companyId={companyId}
            driverId={profile?.id}
            driverName={profile?.fullName}
            tripId={rit.id}
            clientName={rit.clientName}
            vehicleName={rit.vehicleName}
          />
        )}

        {/* Stops */}
        <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
          {lbl('Stoppunten', 'Arrêts', 'Stops')}
        </h2>

        {stops.length === 0 && (
          <div className="bg-white rounded-2xl p-6 text-center text-slate-400 text-sm shadow-sm">
            {lbl('Geen stops', 'Pas d\'arrêts', 'No stops')}
          </div>
        )}

        {stops.map((stop, i) => {
          const isActive = stop.status === 'arrived'
          const isDone = stop.status === 'done'
          const isNext = !isDone && !isActive && stops.slice(0, i).every(s => s.status === 'done')

          return (
            <div
              key={stop.id}
              className={`bg-white rounded-2xl shadow-sm overflow-hidden transition-all ${
                isActive ? 'ring-2 ring-blue-500' : ''
              } ${isDone ? 'opacity-60' : ''}`}
            >
              <div className="px-4 py-3">
                <div className="flex items-start gap-3">
                  {/* Status dot */}
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    isDone ? 'bg-green-100' : isActive ? 'bg-blue-100' : 'bg-slate-100'
                  }`}>
                    {isDone
                      ? <CheckCircle2 className="w-4 h-4 text-green-600" />
                      : <span className={`text-xs font-bold ${isActive ? 'text-blue-600' : 'text-slate-400'}`}>{i + 1}</span>
                    }
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={`text-xs font-semibold uppercase tracking-wide ${
                        stop.type === 'loading' ? 'text-orange-500' : 'text-blue-500'
                      }`}>
                        {stop.type === 'loading' ? lbl('Laden', 'Chargement', 'Loading') : lbl('Lossen', 'Déchargement', 'Unloading')}
                      </span>
                      {isActive && (
                        <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 rounded-full font-semibold">
                          {lbl('Huidig', 'Actuel', 'Current')}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 leading-tight">{stop.address}</p>

                    {/* Done metadata */}
                    {isDone && (
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-400">
                        {stop.pallets != null && stop.pallets > 0 && (
                          <span>{stop.pallets} {lbl('pallets', 'palettes', 'pallets')}</span>
                        )}
                        {stop.receiverName && <span>{stop.receiverName}</span>}
                        {stop.cmrPhotoUrls && stop.cmrPhotoUrls.length > 0 && (
                          <span>{stop.cmrPhotoUrls.length} CMR</span>
                        )}
                      </div>
                    )}

                    {/* Navigate button */}
                    {!isDone && (
                      <a
                        href={`https://maps.google.com/?q=${encodeURIComponent(stop.address)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium mt-1.5"
                      >
                        <Navigation className="w-3 h-3" />
                        {lbl('Navigeer', 'Naviguer', 'Navigate')}
                      </a>
                    )}
                  </div>
                </div>

                {/* Action buttons for active stop */}
                {isActive && (
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => setDoneModal(stop)}
                      disabled={saving === stop.id}
                      className="flex-1 bg-green-600 text-white font-bold py-3 rounded-xl text-sm active:bg-green-700 disabled:opacity-50"
                    >
                      {saving === stop.id ? '...' : lbl('Stop afronden', "Terminer l'arrêt", 'Complete stop')}
                    </button>
                  </div>
                )}

                {/* Arrive button for next pending stop */}
                {isNext && tripStatus === 'in_progress' && (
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
        <div className="space-y-2 pb-4">
          {rit.phone && (
            <a
              href={`tel:${rit.phone}`}
              className="flex items-center justify-center gap-2 w-full border border-slate-200 bg-white text-slate-700 font-semibold py-3.5 rounded-2xl text-sm active:bg-slate-50"
            >
              <Phone className="w-4 h-4 text-slate-400" />
              {lbl('Bel kantoor', 'Appeler bureau', 'Call office')}
            </a>
          )}

          {allDone && tripStatus === 'in_progress' && (
            <button
              onClick={finishTrip}
              disabled={saving === 'trip'}
              className="w-full bg-green-600 text-white font-bold py-4 rounded-2xl text-sm shadow-lg shadow-green-200 active:bg-green-700 disabled:opacity-50"
            >
              {saving === 'trip' ? '...' : lbl('Rit afsluiten', 'Terminer le trajet', 'Finish trip')}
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
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function RitDetailClient() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [rit, setRit] = useState<any>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!profile?.companyId) return
    getTrip(profile.companyId, id).then(r => setRit(r ? { ...r, id } : null))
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

  if (!rit) return <div className="p-8 text-slate-400">{t('loading')}</div>

  if (profile?.role === 'driver') {
    return <DriverTripView rit={rit} companyId={profile.companyId} profile={profile} />
  }

  return (
    <div className="p-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t('editTrip')}</h1>
        <button onClick={handleDelete} disabled={deleting} className="inline-flex items-center gap-2 px-3 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 transition-colors">
          <Trash2 className="w-4 h-4" />
          {t('deleteVehicle')}
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 p-6"><RitForm initial={rit} /></div>
    </div>
  )
}
