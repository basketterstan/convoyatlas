'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { createClient, updateClient } from '@/lib/firestore'

interface Props { initial?: any }

export function KlantForm({ initial }: Props) {
  const router = useRouter()
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [form, setForm] = useState({
    name: initial?.name ?? '', address: initial?.address ?? '',
    city: initial?.city ?? '', postalCode: initial?.postalCode ?? '',
    country: initial?.country ?? (lang === 'nl' ? 'België' : 'Belgium'),
    vatNumber: initial?.vatNumber ?? '',
    email: initial?.email ?? '', phone: initial?.phone ?? '',
    peppolId: initial?.peppolId ?? '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    setError('')
    try {
      const payload = { ...form, vatNumber: form.vatNumber || null, email: form.email || null, phone: form.phone || null, peppolId: form.peppolId || null }
      if (initial?.id) await updateClient(profile.companyId, initial.id, payload)
      else await createClient(profile.companyId, payload)
      router.push('/dashboard/klanten')
    } catch (err: any) { setError(err.message) }
    setLoading(false)
  }

  const f = (label: string, key: string, type = 'text', req = false) => (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}{req ? ' *' : ''}</label>
      <input type={type} value={(form as any)[key]} onChange={e => setForm(p => ({ ...p, [key]: e.target.value }))} required={req} className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
    </div>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {f(t('name'), 'name', 'text', true)}
      {f(t('address'), 'address', 'text', true)}
      <div className="grid grid-cols-2 gap-4">{f(t('postalCode'), 'postalCode', 'text', true)}{f(t('city'), 'city', 'text', true)}</div>
      {f(t('country'), 'country', 'text', true)}
      {f(t('vatNumber'), 'vatNumber')}
      {f(t('email'), 'email', 'email')}
      {f(t('phone'), 'phone', 'tel')}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('peppolId')}</label>
        <input type="text" value={form.peppolId} onChange={e => setForm(p => ({ ...p, peppolId: e.target.value }))} placeholder="0088:1234567890" className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        <p className="text-xs text-slate-400 mt-1">{t('peppolIdHint')}</p>
      </div>
      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
      <div className="flex gap-3 pt-2">
        <button type="button" onClick={() => router.back()} className="px-4 py-2.5 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50">{t('cancel')}</button>
        <button type="submit" disabled={loading} className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg text-sm">{loading ? t('saving') : t('save')}</button>
      </div>
    </form>
  )
}
