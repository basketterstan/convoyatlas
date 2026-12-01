'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { createCompany, setProfile, getProfile } from '@/lib/firestore'

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', companyName: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function update(key: string, value: string) {
    setForm(f => ({ ...f, [key]: value }))
  }

  async function completeSetup(uid: string) {
    const companyId = await createCompany({ name: form.companyName })
    await setProfile(uid, {
      fullName: form.fullName,
      email: form.email,
      companyId,
      role: 'admin',
    })
    router.replace('/dashboard')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { user } = await createUserWithEmailAndPassword(auth, form.email, form.password)
      await completeSetup(user.uid)
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use') {
        // Account bestaat al — probeer in te loggen en setup af te ronden
        try {
          const { user } = await signInWithEmailAndPassword(auth, form.email, form.password)
          const existing = await getProfile(user.uid)
          if (existing?.companyId) {
            router.replace('/dashboard')
          } else {
            await completeSetup(user.uid)
          }
        } catch {
          setError('E-mailadres is al in gebruik. Probeer in te loggen.')
        }
      } else {
        setError(err.message ?? 'Registratie mislukt.')
      }
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Image src="/logo.png" alt="ConvoyAtlas" width={100} height={100} className="mx-auto mb-3" />
          <p className="text-slate-500">Nieuw account aanmaken</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {[
              { label: 'Uw naam', key: 'fullName', type: 'text', placeholder: 'Jan Janssen' },
              { label: 'Bedrijfsnaam', key: 'companyName', type: 'text', placeholder: 'Transport Janssen BV' },
              { label: 'E-mailadres', key: 'email', type: 'email', placeholder: 'u@bedrijf.be' },
              { label: 'Wachtwoord (min. 8 tekens)', key: 'password', type: 'password', placeholder: '••••••••' },
            ].map(f => (
              <div key={f.key}>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">{f.label}</label>
                <input type={f.type} value={(form as any)[f.key]} onChange={e => update(f.key, e.target.value)} className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder={f.placeholder} required minLength={f.key === 'password' ? 8 : undefined} />
              </div>
            ))}
            {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}
            <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-lg transition-colors">
              {loading ? 'Account aanmaken...' : 'Account aanmaken'}
            </button>
          </form>
          <p className="text-center text-sm text-slate-500 mt-6">
            Al een account? <Link href="/login" className="text-blue-600 hover:underline font-medium">Inloggen</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
