'use client'

import { useState } from 'react'
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { setProfile } from '@/lib/firestore'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { UserPlus, X } from 'lucide-react'

export function InviteerChauffeur({ onAdded }: { onAdded?: () => void }) {
  const { profile } = useAuth()
  const { t } = useLang()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    setMsg('')

    const tempPassword = Math.random().toString(36).slice(-10) + 'A1!'

    try {
      const { user } = await createUserWithEmailAndPassword(auth, email, tempPassword)
      await setProfile(user.uid, {
        fullName: name,
        email,
        companyId: profile.companyId,
        role: 'driver',
      })
      setMsg(`${t('inviteSuccess')} Temp password: ${tempPassword}`)
      setEmail('')
      setName('')
      onAdded?.()
    } catch (err: any) {
      setMsg(`Error: ${err.message}`)
    }
    setLoading(false)
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors text-sm"
      >
        <UserPlus className="w-4 h-4" />
        {t('inviteDriver')}
      </button>

      {open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg text-slate-900">{t('inviteDriver')}</h2>
              <button onClick={() => { setOpen(false); setMsg('') }} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('driverName')}</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} required className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('driverEmail')}</label>
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              {msg && <div className="bg-blue-50 border border-blue-200 text-blue-800 text-sm rounded-lg px-4 py-3 break-all">{msg}</div>}
              <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-lg text-sm">
                {loading ? t('inviting') : t('invite')}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
