'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createUserWithEmailAndPassword } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { createCompany, setProfile } from '@/lib/firestore'
import { Truck } from 'lucide-react'

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', companyName: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function update(key: string, value: string) {
    setForm(f => ({ ...f, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { user } = await createUserWithEmailAndPassword(auth, form.email, form.password)
      const companyId = await createCompany({ name: form.companyName })
      await setProfile(user.uid, {
        fullName: form.fullName,
        email: form.email,
        companyId,
        role: 'admin',
      })
      router.replace('/dashboard')
    } catch (err: any) {
      setError(err.message ?? 'Registratie mislukt.')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-blue-600 rounded-2xl mb-4">
            <Truck className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">VrachtFactuur</h1>
          <p className="text-slate-500 mt-1">Nieuw account aanmaken</p>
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
