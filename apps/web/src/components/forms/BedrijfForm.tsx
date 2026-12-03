'use client'

import { useRef, useState } from 'react'
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { updateCompany } from '@/lib/firestore'
import { storage } from '@/lib/firebase'
import { ImageIcon, Trash2 } from 'lucide-react'

export function BedrijfForm({ initial }: { initial?: any }) {
  const { profile } = useAuth()
  const { t } = useLang()
  const [form, setForm] = useState({
    name: initial?.name ?? '', address: initial?.address ?? '',
    city: initial?.city ?? '', postalCode: initial?.postalCode ?? '',
    country: initial?.country ?? 'België', vatNumber: initial?.vatNumber ?? '',
    iban: initial?.iban ?? '', bic: initial?.bic ?? '', phone: initial?.phone ?? '', email: initial?.email ?? '',
    peppolId: initial?.peppolId ?? '',
    defaultVatRate: initial?.defaultVatRate ?? 21, invoicePrefix: initial?.invoicePrefix ?? 'F',
  })
  const [logoUrl, setLogoUrl] = useState<string | null>(initial?.logoUrl ?? null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !profile?.companyId) return
    if (file.size > 2 * 1024 * 1024) { setUploadError('Max 2 MB'); return }
    setUploadError('')
    setUploadProgress(0)
    const storageRef = ref(storage, `companies/${profile.companyId}/logo`)
    const task = uploadBytesResumable(storageRef, file)
    task.on('state_changed',
      snap => setUploadProgress(Math.round(snap.bytesTransferred / snap.totalBytes * 100)),
      () => { setUploadError('Upload failed'); setUploadProgress(null) },
      async () => {
        const url = await getDownloadURL(task.snapshot.ref)
        setLogoUrl(url)
        setUploadProgress(null)
        await updateCompany(profile.companyId, { logoUrl: url })
      }
    )
  }

  async function handleRemoveLogo() {
    if (!profile?.companyId) return
    try {
      await deleteObject(ref(storage, `companies/${profile.companyId}/logo`))
    } catch { /* ignore if not found */ }
    setLogoUrl(null)
    await updateCompany(profile.companyId, { logoUrl: null })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    await updateCompany(profile.companyId, { ...form, vatNumber: form.vatNumber || null, iban: form.iban || null, bic: form.bic || null, phone: form.phone || null, email: form.email || null, peppolId: form.peppolId || null })
    setSaved(true)
    setLoading(false)
  }

  const f = (label: string, key: string, type = 'text') => (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      <input type={type} value={(form as any)[key]} onChange={e => { setForm(p => ({ ...p, [key]: e.target.value })); setSaved(false) }} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
    </div>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Logo */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">{t('companyLogo')}</p>
        <div className="flex items-start gap-4">
          <div className="w-24 h-24 rounded-lg border-2 border-dashed border-slate-200 flex items-center justify-center overflow-hidden bg-slate-50 flex-shrink-0">
            {logoUrl
              ? <img src={logoUrl} alt="logo" className="w-full h-full object-contain p-1" />
              : <ImageIcon className="w-8 h-8 text-slate-300" />}
          </div>
          <div className="flex-1 space-y-2">
            {uploadProgress !== null
              ? <div className="text-sm text-slate-500">{uploadProgress}%</div>
              : (
                <div className="flex gap-2">
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="text-sm px-3 py-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
                    {t('uploadLogo')}
                  </button>
                  {logoUrl && (
                    <button type="button" onClick={handleRemoveLogo} className="text-sm px-3 py-1.5 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 flex items-center gap-1 transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />{t('removeLogo')}
                    </button>
                  )}
                </div>
              )}
            <p className="text-xs text-slate-400">{t('logoHint')}</p>
            {uploadError && <p className="text-xs text-red-500">{uploadError}</p>}
          </div>
        </div>
        <input ref={fileInputRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleLogoChange} />
      </div>

      <hr className="border-slate-200" />
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{t('companyDetails')}</p>
      {f(`${t('companyNameLabel')} *`, 'name')}
      {f(t('address'), 'address')}
      <div className="grid grid-cols-2 gap-4">{f(t('postalCode'), 'postalCode')}{f(t('city'), 'city')}</div>
      {f(t('country'), 'country')}
      {f(t('vatNumber'), 'vatNumber')}
      {f('IBAN', 'iban')}
      {f('BIC', 'bic')}
      {f(t('phone'), 'phone', 'tel')}
      {f(t('email'), 'email', 'email')}
      <hr className="border-slate-200" />
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{t('invoiceSettings')}</p>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('invoicePrefix')}</label>
          <input type="text" value={form.invoicePrefix} onChange={e => { setForm(p => ({ ...p, invoicePrefix: e.target.value })); setSaved(false) }} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          <p className="text-xs text-slate-400 mt-1">{t('invoicePrefixExample')}</p>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('defaultVat')}</label>
          <input type="number" min="0" max="100" value={form.defaultVatRate} onChange={e => { setForm(p => ({ ...p, defaultVatRate: Number(e.target.value) })); setSaved(false) }} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('peppolId')}</label>
        <input type="text" value={form.peppolId} onChange={e => { setForm(p => ({ ...p, peppolId: e.target.value })); setSaved(false) }} placeholder="0088:1234567890" className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        <p className="text-xs text-slate-400 mt-1">{t('peppolIdHint')}</p>
      </div>
      {saved && <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg px-4 py-3">{t('settingsSaved')}</div>}
      <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg text-sm">{loading ? t('saving') : t('saveSettings')}</button>
    </form>
  )
}
