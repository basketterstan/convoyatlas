'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Trash2, MapPin, CheckCircle2, Clock, ArrowRight, Camera, PenLine, X, Navigation } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrip, deleteTrip, updateTripStops } from '@/lib/firestore'
import { storage } from '@/lib/firebase'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { RitForm } from '@/components/forms/RitForm'
import { formatDate } from '@/lib/format'

type StopStatus = 'pending' | 'arrived' | 'done'
interface Stop {
  id: string
  address: string
  type: 'loading' | 'unloading'
  status: StopStatus
  waitingMinutes?: number
  cmrPhotoUrl?: string
  signatureUrl?: string
}

const stopCls: Record<StopStatus, string> = {
  pending: 'bg-slate-100 border-slate-200 text-slate-500',
  arrived: 'bg-yellow-50 border-yellow-300 text-yellow-700',
  done: 'bg-green-50 border-green-300 text-green-700',
}
const stopDot: Record<StopStatus, string> = {
  pending: 'bg-slate-300',
  arrived: 'bg-yellow-400',
  done: 'bg-green-500',
}

// ─── Signature canvas ────────────────────────────────────────────────────────

function SignatureCanvas({ onCapture }: { onCapture: (dataUrl: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const hasStrokes = useRef(false)
  const { t, lang } = useLang()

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
    ctx.beginPath()
    ctx.moveTo(pos.x, pos.y)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    const ctx = canvasRef.current!.getContext('2d')!
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#1e293b'
    const pos = getPos(e)
    ctx.lineTo(pos.x, pos.y)
    ctx.stroke()
    hasStrokes.current = true
  }

  function onUp() {
    drawing.current = false
    if (hasStrokes.current) {
      onCapture(canvasRef.current!.toDataURL('image/png'))
    }
  }

  function clear() {
    const canvas = canvasRef.current!
    canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height)
    hasStrokes.current = false
    onCapture(null)
  }

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
      <canvas
        ref={canvasRef}
        width={400}
        height={160}
        className="w-full touch-none cursor-crosshair"
        style={{ display: 'block' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
      />
      <div className="flex justify-end px-3 py-1.5 bg-slate-50 border-t border-slate-100">
        <button type="button" onClick={clear} className="text-xs text-slate-400 hover:text-slate-700">
          {lang === 'nl' ? 'Wissen' : lang === 'fr' ? 'Effacer' : 'Clear'}
        </button>
      </div>
    </div>
  )
}

// ─── CMR / Done modal ────────────────────────────────────────────────────────

interface DoneModalProps {
  stop: Stop
  companyId: string
  tripId: string
  onConfirm: (cmrUrl: string | null, sigUrl: string | null) => Promise<void>
  onCancel: () => void
}

function DoneModal({ stop, companyId, tripId, onConfirm, onCancel }: DoneModalProps) {
  const { lang } = useLang()
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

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

  async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
    const res = await fetch(dataUrl)
    return res.blob()
  }

  async function handleConfirm() {
    setUploading(true)
    try {
      let cmrUrl: string | null = null
      let sigUrl: string | null = null

      if (photoFile) {
        const path = `companies/${companyId}/trips/${tripId}/stops/${stop.id}/cmr.jpg`
        const ref = storageRef(storage, path)
        await uploadBytes(ref, photoFile, { contentType: 'image/jpeg' })
        cmrUrl = await getDownloadURL(ref)
      }

      if (sigDataUrl) {
        const blob = await dataUrlToBlob(sigDataUrl)
        const path = `companies/${companyId}/trips/${tripId}/stops/${stop.id}/signature.png`
        const ref = storageRef(storage, path)
        await uploadBytes(ref, blob, { contentType: 'image/png' })
        sigUrl = await getDownloadURL(ref)
      }

      await onConfirm(cmrUrl, sigUrl)
    } finally {
      setUploading(false)
    }
  }

  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900">{lbl('Stop afronden', 'Terminer l\'arrêt', 'Complete stop')}</h2>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
        </div>

        <p className="text-sm text-slate-500">{stop.address}</p>

        {/* CMR photo */}
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
            <Camera className="w-4 h-4 text-slate-400" />
            {lbl('CMR-foto (optioneel)', 'Photo CMR (optionnelle)', 'CMR photo (optional)')}
          </label>
          {photoPreview ? (
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoPreview} alt="CMR" className="w-full h-40 object-cover rounded-lg" />
              <button onClick={() => { setPhotoFile(null); setPhotoPreview(null) }} className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-200 rounded-lg h-28 cursor-pointer hover:border-blue-400 transition-colors">
              <Camera className="w-7 h-7 text-slate-300" />
              <span className="text-xs text-slate-400">{lbl('Foto nemen of uploaden', 'Prendre ou importer une photo', 'Take or upload photo')}</span>
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhoto} />
            </label>
          )}
        </div>

        {/* Signature */}
        <div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-2">
            <PenLine className="w-4 h-4 text-slate-400" />
            {lbl('Handtekening (optioneel)', 'Signature (optionnelle)', 'Signature (optional)')}
          </label>
          <SignatureCanvas onCapture={setSigDataUrl} />
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={() => onConfirm(null, null)}
            disabled={uploading}
            className="flex-1 border border-slate-200 text-slate-600 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            {lbl('Overslaan', 'Passer', 'Skip')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={uploading}
            className="flex-1 bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-lg text-sm font-medium disabled:opacity-60"
          >
            {uploading ? '...' : lbl('Bevestigen', 'Confirmer', 'Confirm')}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Driver trip view ─────────────────────────────────────────────────────────

function DriverTripView({ rit, companyId }: { rit: any; companyId: string }) {
  const { t, lang } = useLang()
  const [stops, setStops] = useState<Stop[]>(rit.stops ?? [])
  const [saving, setSaving] = useState<string | null>(null)
  const [doneModal, setDoneModal] = useState<Stop | null>(null)

  const date = rit.startTime?.toDate ? rit.startTime.toDate() : rit.startTime ? new Date(rit.startTime) : null

  async function markStop(stopId: string, newStatus: StopStatus, extra: Partial<Stop> = {}) {
    setSaving(stopId)
    const updated = stops.map(s => s.id === stopId ? { ...s, status: newStatus, ...extra } : s)
    await updateTripStops(companyId, rit.id, updated)
    setStops(updated)
    setSaving(null)
  }

  async function handleDoneConfirm(cmrUrl: string | null, sigUrl: string | null) {
    if (!doneModal) return
    const extra: Partial<Stop> = {}
    if (cmrUrl) extra.cmrPhotoUrl = cmrUrl
    if (sigUrl) extra.signatureUrl = sigUrl
    await markStop(doneModal.id, 'done', extra)
    setDoneModal(null)
  }

  async function updateWaiting(stopId: string, mins: number) {
    const updated = stops.map(s => s.id === stopId ? { ...s, waitingMinutes: mins } : s)
    await updateTripStops(companyId, rit.id, updated)
    setStops(updated)
  }

  return (
    <div className="p-6 max-w-lg mx-auto">
      {/* Trip header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 mb-5">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">{t('tripDetails')}</p>
        <div className="space-y-2 text-sm text-slate-700">
          {date && <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" />{formatDate(date)}</div>}
          {rit.clientName && <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-slate-400" />{rit.clientName}</div>}
          {rit.startAddress && (
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <span>{rit.startAddress}</span>
              {rit.endAddress && <><ArrowRight className="w-3 h-3 text-slate-300" /><span>{rit.endAddress}</span></>}
            </div>
          )}
          {(rit.distanceKm || rit.durationMinutes) && (
            <div className="flex items-center gap-4 text-slate-500">
              {rit.distanceKm && <span>{rit.distanceKm} km</span>}
              {rit.durationMinutes && (
                <span>
                  {Math.floor(rit.durationMinutes / 60) > 0 && `${Math.floor(rit.durationMinutes / 60)}h `}{rit.durationMinutes % 60 > 0 && `${rit.durationMinutes % 60}min`}
                  {date && (() => {
                    const eta = new Date(date.getTime() + rit.durationMinutes * 60_000)
                    return <span className="ml-2 text-blue-600 font-medium">→ ETA {eta.getHours().toString().padStart(2, '0')}:{eta.getMinutes().toString().padStart(2, '0')}</span>
                  })()}
                </span>
              )}
            </div>
          )}
          {rit.notes && <div className="text-slate-500 italic">{rit.notes}</div>}
        </div>
      </div>

      {/* Stops */}
      <div>
        <h2 className="text-base font-semibold text-slate-800 mb-3">{t('myStops')}</h2>
        {stops.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-slate-400 text-sm">{t('noStops')}</div>
        ) : (
          <div className="space-y-3">
            {stops.map((stop, i) => (
              <div key={stop.id} className={`rounded-xl border p-4 ${stopCls[stop.status]}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <div className={`w-3 h-3 rounded-full flex-shrink-0 mt-1 ${stopDot[stop.status]}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide mb-0.5">
                        {stop.type === 'loading' ? t('stopLoading') : t('stopUnloading')} {i + 1}
                      </p>
                      <p className="text-sm font-medium text-slate-800">{stop.address}</p>
                      <p className="text-xs mt-0.5 capitalize">
                        {stop.status === 'pending' ? t('stopPending') : stop.status === 'arrived' ? t('stopArrived') : t('stopDone')}
                      </p>

                      {/* Navigate link */}
                      <a
                        href={`https://maps.google.com/?q=${encodeURIComponent(stop.address)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 mt-1"
                      >
                        <Navigation className="w-3 h-3" />
                        {t('navigateTo')}
                      </a>

                      {/* Waiting minutes */}
                      {stop.status !== 'pending' && (
                        <div className="mt-2 flex items-center gap-2">
                          <label className="text-xs text-slate-500">{t('waitingTime')}</label>
                          <input
                            type="number"
                            min={0}
                            defaultValue={stop.waitingMinutes ?? 0}
                            onBlur={e => updateWaiting(stop.id, Number(e.target.value))}
                            className="w-16 text-xs px-2 py-1 border border-slate-200 rounded bg-white text-slate-700"
                          />
                        </div>
                      )}

                      {/* CMR photo thumbnail */}
                      {stop.cmrPhotoUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={stop.cmrPhotoUrl} alt="CMR" className="mt-2 h-16 w-24 object-cover rounded-lg border border-slate-200" />
                      )}

                      {/* Signature thumbnail */}
                      {stop.signatureUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={stop.signatureUrl} alt="Signature" className="mt-1 h-10 w-24 object-contain rounded border border-slate-200 bg-white" />
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 flex-shrink-0">
                    {stop.status === 'pending' && (
                      <button onClick={() => markStop(stop.id, 'arrived')} disabled={saving === stop.id} className="text-xs px-2.5 py-1.5 bg-yellow-400 hover:bg-yellow-500 text-yellow-900 rounded-lg font-medium disabled:opacity-50 transition-colors">
                        {saving === stop.id ? '...' : t('markArrived')}
                      </button>
                    )}
                    {stop.status === 'arrived' && (
                      <button onClick={() => setDoneModal(stop)} disabled={saving === stop.id} className="text-xs px-2.5 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg font-medium disabled:opacity-50 transition-colors">
                        {saving === stop.id ? '...' : t('markDone')}
                      </button>
                    )}
                    {stop.status === 'done' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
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
    return <DriverTripView rit={rit} companyId={profile.companyId} />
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
