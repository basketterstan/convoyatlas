'use client'

import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { createInvitation } from '@/lib/firestore'
import { UserPlus, X, Mail } from 'lucide-react'

export function InviteerChauffeur({ onAdded }: { onAdded?: () => void }) {
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'driver' | 'planner'>('driver')
  const [loading, setLoading] = useState(false)
  const [invited, setInvited] = useState(false)
  const [invitedEmail, setInvitedEmail] = useState('')

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!profile?.companyId) return
    setLoading(true)
    try {
      await createInvitation(email.trim().toLowerCase(), profile.companyId, role)
      setInvitedEmail(email.trim().toLowerCase())
      setInvited(true)
      onAdded?.()
    } catch (err: any) {
      alert(`Error: ${err.message}`)
    }
    setLoading(false)
  }

  function handleClose() {
    setOpen(false)
    setEmail('')
    setRole('driver')
    setInvited(false)
    setInvitedEmail('')
  }

  function handleInviteAnother() {
    setEmail('')
    setRole('driver')
    setInvited(false)
    setInvitedEmail('')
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

            {!invited ? (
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
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('role')}</label>
                  <div className="flex gap-2">
                    {(['driver', 'planner'] as const).map(r => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${role === r ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}
                      >
                        {r === 'driver' ? t('driver') : t('planner')}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'nl'
                    ? 'Kopieer de registratielink van de kaart en stuur die naar de persoon.'
                    : lang === 'fr'
                    ? 'Copiez le lien d\'inscription depuis la carte et envoyez-le à la personne.'
                    : 'Copy the registration link from the card and send it to the person.'}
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
                <div className="flex flex-col items-center text-center py-4">
                  <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mb-4">
                    <Mail className="w-7 h-7 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-slate-900 mb-1">
                    {lang === 'nl' ? 'Chauffeur toegevoegd!' : lang === 'fr' ? 'Chauffeur ajouté !' : 'Driver added!'}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {lang === 'nl'
                      ? 'Kopieer de registratielink op de kaart en stuur die naar'
                      : lang === 'fr'
                      ? 'Copiez le lien de registration sur la carte et envoyez-le à'
                      : 'Copy the registration link from the card and send it to'}
                  </p>
                  <p className="text-sm font-medium text-slate-800 mt-0.5">{invitedEmail}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleInviteAnother}
                    className="flex-1 border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium py-2.5 rounded-lg text-sm"
                  >
                    {lang === 'nl' ? 'Nog een uitnodigen' : 'Invite another'}
                  </button>
                  <button
                    onClick={handleClose}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-lg text-sm"
                  >
                    {lang === 'nl' ? 'Klaar' : 'Done'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
