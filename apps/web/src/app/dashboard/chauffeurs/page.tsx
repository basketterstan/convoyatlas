'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getRegisteredDrivers, getPendingInvitations, deleteInvitation, getProfileByEmail, markInvitationRegistered } from '@/lib/firestore'
import { InviteerChauffeur } from '@/components/ui/InviteerChauffeur'
import { DriverDetailClient } from './[id]/client'
import { UserCircle, Mail, X, Copy, Check } from 'lucide-react'

function CopyLinkButton({ email, lang }: { email: string; lang: string }) {
  const [copied, setCopied] = useState(false)
  const link = `${typeof window !== 'undefined' ? window.location.origin : 'https://convoyatlas.com'}/register?invite=${encodeURIComponent(email)}`

  async function handleCopy() {
    await navigator.clipboard.writeText(link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 mt-2 transition-colors"
      title={link}
    >
      {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
      {copied
        ? (lang === 'nl' ? 'Gekopieerd!' : lang === 'fr' ? 'Copié !' : 'Copied!')
        : (lang === 'nl' ? 'Kopieer registratielink' : lang === 'fr' ? 'Copier le lien' : 'Copy registration link')}
    </button>
  )
}

export default function ChauffeursPage() {
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [chauffeurs, setChauffeurs] = useState<any[]>([])
  const [invites, setInvites] = useState<any[]>([])
  const [panel, setPanel] = useState<{ id: string; email: string; fullName: string } | null>(null)

  async function load() {
    if (!profile?.companyId) return
    const [drivers, pending] = await Promise.all([
      getRegisteredDrivers(profile.companyId),
      getPendingInvitations(profile.companyId),
    ])
    const repairs = pending.filter(inv => !drivers.find(d => d.email === inv.email))
    for (const inv of repairs) {
      const userProfile = await getProfileByEmail(inv.email).catch(() => null)
      if (userProfile && (userProfile as any).companyId === profile.companyId) {
        await markInvitationRegistered(inv.email, (userProfile as any).id, (userProfile as any).fullName ?? '', profile.companyId).catch(() => {})
      }
    }
    if (repairs.length > 0) {
      const [fixedDrivers, fixedPending] = await Promise.all([
        getRegisteredDrivers(profile.companyId),
        getPendingInvitations(profile.companyId),
      ])
      setChauffeurs(fixedDrivers)
      setInvites(fixedPending)
    } else {
      setChauffeurs(drivers)
      setInvites(pending)
    }
  }

  useEffect(() => { load() }, [profile?.companyId])

  async function cancelInvite(email: string) {
    await deleteInvitation(email)
    setInvites(prev => prev.filter(i => i.email !== email))
  }

  const totalCount = chauffeurs.length + invites.length

  return (
    <div className="flex h-full overflow-hidden">
      {/* Main list */}
      <div className="flex-1 overflow-y-auto p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t('driversTitle')}</h1>
            <p className="text-slate-500 mt-1">{totalCount} {t('drivers').toLowerCase()}</p>
          </div>
          <InviteerChauffeur onAdded={load} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {chauffeurs.map(c => {
            const isActive = panel?.id === c.id
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setPanel(isActive ? null : { id: c.id, email: c.email, fullName: c.fullName })}
                className={`text-left bg-white rounded-xl border p-5 hover:shadow-sm transition-all w-full ${isActive ? 'border-blue-500 ring-1 ring-blue-400' : 'border-slate-200 hover:border-blue-300'}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isActive ? 'bg-blue-50' : 'bg-slate-100'}`}>
                      <UserCircle className={`w-6 h-6 ${isActive ? 'text-blue-500' : 'text-slate-500'}`} />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">{c.fullName || `(${t('driverName').toLowerCase()})`}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{c.email}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${c.role === 'admin' ? 'bg-purple-100 text-purple-700' : c.role === 'planner' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                          {c.role === 'admin' ? 'Admin' : c.role === 'planner' ? t('planner') : t('driver')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            )
          })}

          {invites.map(inv => (
            <div key={inv.email} className="bg-white rounded-xl border border-dashed border-amber-300 p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-amber-50 rounded-full flex items-center justify-center flex-shrink-0">
                    <Mail className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 text-sm">{inv.email}</div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                        {lang === 'nl' ? 'Uitgenodigd' : lang === 'fr' ? 'Invité' : 'Invited'}
                      </span>
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${inv.role === 'planner' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'}`}>
                        {inv.role === 'planner' ? t('planner') : t('driver')}
                      </span>
                    </div>
                    <CopyLinkButton email={inv.email} lang={lang} />
                  </div>
                </div>
                <button
                  onClick={() => cancelInvite(inv.email)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors flex-shrink-0"
                  title={lang === 'nl' ? 'Uitnodiging annuleren' : 'Cancel invitation'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Side panel */}
      {panel && (
        <div className="w-[560px] flex-shrink-0 border-l border-slate-200 bg-white flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 flex-shrink-0">
            <h2 className="text-base font-semibold text-slate-900">{panel.fullName}</h2>
            <button onClick={() => setPanel(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <DriverDetailClient driverId={panel.id} driverEmail={panel.email} driverFullName={panel.fullName} onClose={() => setPanel(null)} />
          </div>
        </div>
      )}
    </div>
  )
}
