'use client'

import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { updateCompany } from '@/lib/firestore'

export function BedrijfForm({ initial }: { initial?: any }) {
  const { profile } = useAuth()
  const { t } = useLang()
  const [form, setForm] = useState({
    name: initial?.name ?? '', address: initial?.address ?? '',
    city: initial?.city ?? '', postalCode: initial?.postalCode ?? '',
    country: initial?.country ?? 'België', vatNumber: initial?.vatNumber ?? '',
    iban: initial?.iban ?? '', phone: initial?.phone ?? '', email: initial?.email ?? '',
    defaultVatRate: initial?.defaultVatRate ?? 21, invoicePrefix: initial?.invoicePrefix ?? 'F',
  })
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    await updateCompany(profile.companyId, { ...form, vatNumber: form.vatNumber || null, iban: form.iban || null, phone: form.phone || null, email: form.email || null })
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
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{t('companyDetails')}</p>
      {f(`${t('companyNameLabel')} *`, 'name')}
      {f(t('address'), 'address')}
      <div className="grid grid-cols-2 gap-4">{f(t('postalCode'), 'postalCode')}{f(t('city'), 'city')}</div>
      {f(t('country'), 'country')}
      {f(t('vatNumber'), 'vatNumber')}
      {f('IBAN', 'iban')}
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
      {saved && <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg px-4 py-3">{t('settingsSaved')}</div>}
      <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg text-sm">{loading ? t('saving') : t('saveSettings')}</button>
    </form>
  )
}
