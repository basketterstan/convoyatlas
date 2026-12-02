'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'

export default function LoginPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const { t } = useLang()
  const [email, setEmail] = useState(() => {
    try { return localStorage.getItem('ca_last_email') ?? '' } catch { return '' }
  })
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const [resetLoading, setResetLoading] = useState(false)

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard')
  }, [user, loading, router])

  async function handleReset() {
    if (!email) { setError(t('emailRequired')); return }
    setResetLoading(true)
    try {
      await sendPasswordResetEmail(auth, email)
      setResetSent(true)
    } catch {
      setError(t('resetError'))
    }
    setResetLoading(false)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await signInWithEmailAndPassword(auth, email, password)
      try { localStorage.setItem('ca_last_email', email) } catch {}
      router.replace('/dashboard')
    } catch {
      setError(t('invalidCredentials'))
    }
    setSubmitting(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Image src="/logo.png" alt="ConvoyAtlas" width={100} height={100} className="mx-auto mb-3" />
          <p className="text-slate-500">{t('loginTitle')}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('email')}</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="you@company.com" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">{t('password')}</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="••••••••" required />
            </div>
            {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
            {resetSent && <div className="bg-green-50 border border-green-200 text-green-700 text-sm rounded-lg px-4 py-3">{t('resetSentPrefix')} {email}.</div>}
            <div className="text-right"><button type="button" onClick={handleReset} disabled={resetLoading} className="text-sm text-blue-600 hover:underline disabled:opacity-50">{resetLoading ? t('sending') : t('forgotPassword')}</button></div>
            <button type="submit" disabled={submitting} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg transition-colors">
              {submitting ? t('loggingIn') : t('loginBtn')}
            </button>
          </form>
          <p className="text-center text-sm text-slate-500 mt-6">
            {t('noAccount')}{' '}
            <Link href="/register" className="text-blue-600 hover:underline font-medium">{t('registerHere')}</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
