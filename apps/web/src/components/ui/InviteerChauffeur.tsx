'use client'

import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { createInvitation } from '@/lib/firestore'
import { UserPlus, X, Copy, Check } from 'lucide-react'

export function InviteerChauffeur({ onAdded }: { onAdded?: () => void }) {
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [inviteLink, setInviteLink] = useState('')
  const [copied, setCopied] = useState(false)

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    try {
      await createInvitation(email.trim().toLowerCase(), profile.companyId)
      const link = `https://convoyatlas.com/register?invite=${encodeURIComponent(email.trim().toLowerCase())}`
      setInviteLink(link)
      onAdded?.()
    } catch (err: any) {
      alert(`Error: ${err.message}`)
    }
    setLoading(false)
  }

  async function copyLink() {
    await navigator.clipboard.writeText(inviteLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleClose() {
    setOpen(false)
    setEmail('')
    setInviteLink('')
    setCopied(false)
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
              <button onClick={handleClose} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {!inviteLink ? (
              <form onSubmit={handleInvite} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('driverEmail')}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    placeholder="chauffeur@bedrijf.be"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'nl'
                    ? 'De chauffeur krijgt een persoonlijke registratielink. Zij maken zelf een wachtwoord aan.'
                    : 'The driver gets a personal registration link and creates their own password.'}
                </p>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 rounded-lg text-sm"
                >
                  {loading ? t('inviting') : t('invite')}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-sm text-green-800">
                  ✓ {t('inviteSuccess')}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-700 mb-2">
                    {lang === 'nl' ? 'Stuur deze link naar de chauffeur:' : 'Send this link to the driver:'}
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 break-all">
                      {inviteLink}
                    </code>
                    <button
                      onClick={copyLink}
                      className="flex-shrink-0 p-2 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                    >
                      {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4 text-slate-600" />}
                    </button>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="w-full border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium py-2.5 rounded-lg text-sm"
                >
                  {t('cancel')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
