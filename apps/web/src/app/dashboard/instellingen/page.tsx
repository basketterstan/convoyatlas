'use client'

import { useEffect, useState } from 'react'
import { signOut } from 'firebase/auth'
import { useRouter } from 'next/navigation'
import { auth, app } from '@/lib/firebase'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getCompany, getVehicles } from '@/lib/firestore'
import { BedrijfForm } from '@/components/forms/BedrijfForm'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { LogOut, User, Truck, Globe, CreditCard, ExternalLink, CheckCircle2 } from 'lucide-react'

function DriverProfile() {
  const { profile } = useAuth()
  const { lang, setLang } = useLang()
  const router = useRouter()
  const lbl = (nl: string, fr: string, en: string) => lang === 'nl' ? nl : lang === 'fr' ? fr : en

  async function handleSignOut() {
    await signOut(auth)
    router.replace('/login')
  }

  const initials = profile?.fullName
    ?.split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) ?? '?'

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Header */}
      <div className="bg-slate-900 text-white px-5 pt-12 pb-8">
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-3">
            <span className="text-white font-bold text-xl">{initials}</span>
          </div>
          <h1 className="text-lg font-bold">{profile?.fullName}</h1>
          <p className="text-slate-400 text-sm mt-0.5">{profile?.email}</p>
          <span className="mt-2 text-xs bg-slate-700 text-slate-300 px-2.5 py-1 rounded-full font-medium">
            {lbl('Chauffeur', 'Chauffeur', 'Driver')}
          </span>
        </div>
      </div>

      <div className="px-4 py-5 space-y-3">
        {/* Language */}
        <div className="bg-white rounded-2xl shadow-sm px-4 py-3">
          <div className="flex items-center gap-3 mb-3">
            <Globe className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-semibold text-slate-700">{lbl('Taal', 'Langue', 'Language')}</span>
          </div>
          <div className="flex gap-2">
            {(['nl', 'fr', 'en'] as const).map(l => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`flex-1 py-2 rounded-xl text-sm font-semibold border-2 transition-colors ${
                  lang === l ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'
                }`}
              >
                {l === 'nl' ? 'NL' : l === 'fr' ? 'FR' : 'EN'}
              </button>
            ))}
          </div>
        </div>

        {/* Info */}
        <div className="bg-white rounded-2xl shadow-sm divide-y divide-slate-100">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <User className="w-4 h-4 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">{lbl('Naam', 'Nom', 'Name')}</p>
              <p className="text-sm font-semibold text-slate-900">{profile?.fullName}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <Truck className="w-4 h-4 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">{lbl('Rol', 'Rôle', 'Role')}</p>
              <p className="text-sm font-semibold text-slate-900">{lbl('Chauffeur', 'Chauffeur', 'Driver')}</p>
            </div>
          </div>
        </div>

        {/* Sign out */}
        <button
          onClick={handleSignOut}
          className="w-full flex items-center justify-center gap-2 bg-white text-red-600 font-semibold py-4 rounded-2xl shadow-sm active:bg-red-50 border border-red-100"
        >
          <LogOut className="w-4 h-4" />
          {lbl('Uitloggen', 'Se déconnecter', 'Sign out')}
        </button>
      </div>
    </div>
  )
}

export default function InstellingenPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const [company, setCompany] = useState<any>(null)
  const [vehicleCount, setVehicleCount] = useState(0)
  const [subLoading, setSubLoading] = useState(false)
  const [connectLoading, setConnectLoading] = useState(false)

  useEffect(() => {
    if (!profile?.companyId) return
    getCompany(profile.companyId).then(setCompany)
    getVehicles(profile.companyId).then(v => setVehicleCount(v.length))
  }, [profile?.companyId])

  if (profile?.role === 'driver') {
    return <DriverProfile />
  }

  async function handleSubscribe() {
    if (!profile?.companyId) return
    setSubLoading(true)
    try {
      const fns = getFunctions(app, 'europe-west1')
      const fn = httpsCallable(fns, 'createCheckoutSession')
      const res: any = await fn({ companyId: profile.companyId })
      window.location.href = res.data.url
    } catch {
      setSubLoading(false)
    }
  }

  async function handleManageSubscription() {
    if (!profile?.companyId) return
    setSubLoading(true)
    try {
      const fns = getFunctions(app, 'europe-west1')
      const fn = httpsCallable(fns, 'stripeCustomerPortal')
      const res: any = await fn({ companyId: profile.companyId })
      window.location.href = res.data.url
    } catch {
      setSubLoading(false)
    }
  }

  async function handleConnectStripe() {
    if (!profile?.companyId) return
    setConnectLoading(true)
    try {
      const fns = getFunctions(app, 'europe-west1')
      const fn = httpsCallable(fns, 'createConnectOnboarding')
      const res: any = await fn({ companyId: profile.companyId })
      window.location.href = res.data.url
    } catch {
      setConnectLoading(false)
    }
  }

  const subStatus = company?.subscription?.status
  const isSubscribed = subStatus === 'active' || subStatus === 'trialing'
  const isConnected = company?.stripeConnectOnboarded === true

  return (
    <div className="p-8 max-w-xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 mb-2">{t('settingsTitle')}</h1>
        <p className="text-slate-500 mb-6">{t('settingsSubtitle')}</p>
        {!company ? <div className="text-slate-400 text-sm">{t('loading')}</div> : (
          <div className="bg-white rounded-xl border border-slate-200 p-6"><BedrijfForm initial={company} /></div>
        )}
      </div>

      {/* Subscription */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-1">{t('subscriptionTitle')}</h2>
        <p className="text-slate-500 text-sm mb-4">{t('subscriptionSubtitle')}</p>
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-3">
            <CreditCard className="w-5 h-5 text-slate-400" />
            <span className={`text-sm font-medium ${isSubscribed ? 'text-green-700' : 'text-slate-500'}`}>
              {isSubscribed ? t('planActive') : t('planInactive')}
            </span>
          </div>
          {/* Pricing breakdown */}
          <div className="mb-4 text-sm text-slate-600 space-y-1 bg-slate-50 rounded-lg px-4 py-3">
            <div className="flex justify-between">
              <span>Platform</span>
              <span className="font-medium">€79/maand</span>
            </div>
            <div className="flex justify-between">
              <span>Per voertuig ({vehicleCount})</span>
              <span className="font-medium">€{vehicleCount * 25}/maand</span>
            </div>
            <div className="flex justify-between font-semibold text-slate-900 border-t border-slate-200 pt-1 mt-1">
              <span>Totaal</span>
              <span>€{79 + vehicleCount * 25}/maand excl. BTW</span>
            </div>
          </div>
          {isSubscribed ? (
            <button
              onClick={handleManageSubscription}
              disabled={subLoading}
              className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50 disabled:opacity-60"
            >
              <ExternalLink className="w-4 h-4" />
              {subLoading ? '...' : t('manageSubscription')}
            </button>
          ) : (
            <button
              onClick={handleSubscribe}
              disabled={subLoading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm disabled:opacity-60"
            >
              <CreditCard className="w-4 h-4" />
              {subLoading ? '...' : `Abonneren — €${79 + vehicleCount * 25}/maand`}
            </button>
          )}
        </div>
      </div>

      {/* Stripe Connect */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900 mb-1">{t('stripeConnectTitle')}</h2>
        <p className="text-slate-500 text-sm mb-4">{t('stripeConnectSubtitle')}</p>
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          {isConnected ? (
            <div className="flex items-center gap-2 text-green-700">
              <CheckCircle2 className="w-5 h-5" />
              <span className="text-sm font-medium">{t('stripeConnectActive')}</span>
            </div>
          ) : (
            <button
              onClick={handleConnectStripe}
              disabled={connectLoading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm disabled:opacity-60"
            >
              <ExternalLink className="w-4 h-4" />
              {connectLoading ? t('stripeConnecting') : t('stripeConnectBtn')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
