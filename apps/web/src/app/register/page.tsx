'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { createCompany, setProfile, getProfile, getInvitation, deleteInvitation, markInvitationRegistered } from '@/lib/firestore'
import { useLang } from '@/contexts/LanguageContext'
import { useAuth, saveProfileCache } from '@/contexts/AuthContext'

function RegisterForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t, lang } = useLang()
  const { user, profile, loading } = useAuth()

  const inviteEmail = searchParams.get('invite') ?? ''
  const isInvite = !!inviteEmail

  const [form, setForm] = useState({ fullName: '', email: inviteEmail, password: '', companyName: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [inviteValid, setInviteValid] = useState<boolean | null>(null)

  // Only redirect if the user is logged in AND has a profile
  useEffect(() => {
    if (!loading && user && profile) router.replace('/dashboard')
  }, [user, profile, loading, router])

  useEffect(() => {
    if (!inviteEmail) return
    getInvitation(inviteEmail).then(inv => {
      setInviteValid(!!inv)
      if (!inv) setError(isInvite ? (lang === 'nl' ? 'Uitnodiging niet gevonden of al gebruikt.' : 'Invitation not found or already used.') : '')
    })
  }, [inviteEmail])

  function update(key: string, value: string) {
    setForm(f => ({ ...f, [key]: value }))
  }

  async function completeSetup(uid: string) {
    if (isInvite) {
      const inv = await getInvitation(form.email.toLowerCase())
      if (!inv) throw new Error('Invitation not found')
      const role = (inv.role ?? 'driver') as 'driver' | 'planner'
      const driverProfile = { id: uid, fullName: form.fullName, email: form.email, companyId: inv.companyId, role }
      await setProfile(uid, driverProfile)
      saveProfileCache(uid, driverProfile)
      await markInvitationRegistered(form.email.toLowerCase(), uid, form.fullName, inv.companyId, role)
    } else {
      const companyId = await createCompany({ name: form.companyName })
      const adminProfile = { id: uid, fullName: form.fullName, email: form.email, companyId, role: 'admin' as const }
      await setProfile(uid, adminProfile)
      saveProfileCache(uid, adminProfile)
    }
    router.replace('/dashboard')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const { user } = await createUserWithEmailAndPassword(auth, form.email, form.password)
      await completeSetup(user.uid)
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use') {
        try {
          const { user } = await signInWithEmailAndPassword(auth, form.email, form.password)
          const existing = await getProfile(user.uid)
          if ((existing as any)?.companyId) {
            // Profile exists — but if this is an invite, the invitation may not have been
            // marked as registered yet (happens when a previous attempt created the auth
            // account and profile but crashed before markInvitationRegistered finished).
            if (isInvite) {
              const inv = await getInvitation(form.email.toLowerCase())
              if (inv?.status === 'pending') {
                await markInvitationRegistered(form.email.toLowerCase(), user.uid, (existing as any).fullName || form.fullName, (existing as any).companyId)
              }
            }
            router.replace('/dashboard')
          } else {
            await completeSetup(user.uid)
          }
        } catch {
          setError(t('emailInUse'))
        }
      } else {
        setError(err.message ?? t('registrationFailed'))
      }
    }
    setSubmitting(false)
  }

  const fields = isInvite
    ? [
        { label: t('yourName'), key: 'fullName', type: 'text', placeholder: 'Jan Janssen' },
        { label: t('email'), key: 'email', type: 'email', placeholder: 'you@company.com', readOnly: true },
        { label: t('passwordMin'), key: 'password', type: 'password', placeholder: '••••••••' },
      ]
    : [
        { label: t('yourName'), key: 'fullName', type: 'text', placeholder: 'Jan Janssen' },
        { label: t('companyName'), key: 'companyName', type: 'text', placeholder: 'Transport Janssen BV' },
        { label: t('email'), key: 'email', type: 'email', placeholder: 'you@company.com' },
        { label: t('passwordMin'), key: 'password', type: 'password', placeholder: '••••••••' },
      ]

  if (loading) return null

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Image src="/logo.png" alt="ConvoyAtlas" width={100} height={100} className="mx-auto mb-3" />
          <p className="text-slate-500">
            {isInvite
              ? (lang === 'nl' ? 'Maak uw chauffeursprofiel aan' : 'Create your driver profile')
              : t('registerTitle')}
          </p>
        </div>

        {isInvite && inviteValid === false ? (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
            <p className="text-red-600 text-sm mb-4">{error}</p>
            <Link href="/login" className="text-blue-600 hover:underline text-sm font-medium">{t('loginLink')}</Link>
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
            {isInvite && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-800 mb-5">
                {lang === 'nl'
                  ? '✓ U bent uitgenodigd door uw werkgever. Maak uw eigen wachtwoord aan.'
                  : '✓ You have been invited by your employer. Create your own password.'}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-5">
              {fields.map(f => (
                <div key={f.key}>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">{f.label}</label>
                  <input
                    type={f.type}
                    value={(form as any)[f.key]}
                    onChange={e => update(f.key, e.target.value)}
                    readOnly={'readOnly' in f && f.readOnly}
                    className={`w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${'readOnly' in f && f.readOnly ? 'bg-slate-50 text-slate-500' : ''}`}
                    placeholder={f.placeholder}
                    required
                    minLength={f.key === 'password' ? 8 : undefined}
                  />
                </div>
              ))}
              {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
              <button
                type="submit"
                disabled={submitting || (isInvite && inviteValid === false)}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg transition-colors"
              >
                {submitting ? t('registering') : t('registerBtn')}
              </button>
            </form>
            <p className="text-center text-sm text-slate-500 mt-6">
              {t('haveAccount')} <Link href="/login" className="text-blue-600 hover:underline font-medium">{t('loginLink')}</Link>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  )
}

