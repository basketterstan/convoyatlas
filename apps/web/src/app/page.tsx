'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { MapPin, FileText, Calendar, Truck, Radio, CheckCircle, ArrowRight, Star, Check, Mail, User, MessageSquare, Send } from 'lucide-react'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { app } from '@/lib/firebase'

const features = [
  {
    icon: Radio,
    title: 'Live GPS Tracking',
    desc: 'See every driver\'s position in real time. Dispatchers always know where each truck is.',
    color: 'bg-blue-50 text-blue-600',
  },
  {
    icon: FileText,
    title: 'Automatic Invoicing',
    desc: 'Invoices are generated automatically when a trip is completed — no manual work needed.',
    color: 'bg-green-50 text-green-600',
  },
  {
    icon: Calendar,
    title: 'Planning Board',
    desc: 'Assign trips to drivers with a weekly overview. Drag, plan, and dispatch in seconds.',
    color: 'bg-purple-50 text-purple-600',
  },
  {
    icon: Truck,
    title: 'Driver App',
    desc: 'iOS and Android app for drivers. Navigate stops, capture CMR photos, collect signatures.',
    color: 'bg-orange-50 text-orange-600',
  },
  {
    icon: MapPin,
    title: 'Stop Management',
    desc: 'Loading and unloading stops with pallet counts, waiting time, and delivery confirmations.',
    color: 'bg-red-50 text-red-600',
  },
  {
    icon: CheckCircle,
    title: 'Fleet & Clients',
    desc: 'Manage your vehicles, clients, and rate cards all in one place.',
    color: 'bg-slate-50 text-slate-600',
  },
]

const steps = [
  { step: '1', title: 'Create a trip', desc: 'Add a client, driver, and stops. Set your rate.' },
  { step: '2', title: 'Driver executes', desc: 'The driver gets the trip on their phone, navigates stops, captures proof.' },
  { step: '3', title: 'Invoice sent', desc: 'Once completed, a draft invoice is ready to send to your client.' },
]

const included = [
  'Live GPS tracking for all drivers',
  'Automatic invoices on trip completion',
  'Weekly planning board',
  'iOS & Android driver app',
  'CMR photo capture & signatures',
  'Multi-language (EN · NL · FR)',
  'Unlimited trips & invoices',
  'Client & vehicle management',
]

function ContactForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    setError('')
    try {
      const fns = getFunctions(app, 'europe-west1')
      await httpsCallable(fns, 'sendContactForm')({ name, email, message })
      setSent(true)
    } catch {
      setError('Something went wrong. Please email us directly at contact@convoyatlas.com')
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center">
          <Check className="w-7 h-7 text-green-600" />
        </div>
        <p className="text-slate-700 font-semibold text-lg">Message sent! We'll be in touch soon.</p>
        <p className="text-slate-500 text-sm">Or email us directly at <a href="mailto:contact@convoyatlas.com" className="text-blue-600 underline">contact@convoyatlas.com</a></p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="relative">
        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Your name"
          required
          value={name}
          onChange={e => setName(e.target.value)}
          className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
      <div className="relative">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="email"
          placeholder="Your email"
          required
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>
      <div className="relative">
        <MessageSquare className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" />
        <textarea
          placeholder="Tell us about your fleet — number of trucks, what you need..."
          required
          rows={4}
          value={message}
          onChange={e => setMessage(e.target.value)}
          className="w-full pl-10 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={sending}
        className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-3.5 rounded-xl transition-colors"
      >
        {sending ? 'Sending...' : <> Send message <Send className="w-4 h-4" /> </>}
      </button>
    </form>
  )
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/90 backdrop-blur border-b border-slate-100">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Image src="/logo.png" alt="ConvoyAtlas" width={36} height={36} className="rounded-lg" />
            <span className="font-bold text-slate-900 text-lg">ConvoyAtlas</span>
          </div>
          <div className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition-colors">Features</a>
            <a href="#pricing" className="hover:text-slate-900 transition-colors">Pricing</a>
            <a href="#contact" className="hover:text-slate-900 transition-colors">Contact</a>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-slate-600 hover:text-slate-900 font-medium transition-colors hidden sm:block">
              Log in
            </Link>
            <a href="#contact" className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
              Book a demo <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-20 px-6 bg-gradient-to-b from-slate-50 to-white">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
            <Star className="w-3.5 h-3.5" /> Transport management made simple
          </div>
          <h1 className="text-5xl sm:text-6xl font-extrabold text-slate-900 leading-tight mb-6">
            Run your trucking<br />
            <span className="text-blue-600">business on autopilot</span>
          </h1>
          <p className="text-xl text-slate-500 max-w-2xl mx-auto mb-10 leading-relaxed">
            ConvoyAtlas handles live GPS tracking, planning, and invoicing for transport companies.
            Your drivers get a mobile app. You get automatic invoices.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/register" className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-3.5 rounded-xl text-base transition-colors shadow-lg shadow-blue-200">
              Start for free <ArrowRight className="w-4 h-4" />
            </Link>
            <a href="#contact" className="inline-flex items-center justify-center gap-2 border border-slate-200 hover:border-slate-300 text-slate-700 font-semibold px-8 py-3.5 rounded-xl text-base transition-colors">
              Book a demo
            </a>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="py-16 px-6 bg-slate-900">
        <div className="max-w-5xl mx-auto text-center">
          <div className="bg-slate-800 rounded-2xl p-8 border border-slate-700">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              {[
                { label: 'Live tracking', value: '100%', sub: 'real-time' },
                { label: 'Invoices', value: 'Auto', sub: 'on completion' },
                { label: 'Driver app', value: 'iOS', sub: '& Android' },
                { label: 'Languages', value: '3', sub: 'EN · NL · FR' },
              ].map(stat => (
                <div key={stat.label} className="text-center">
                  <div className="text-3xl font-bold text-white mb-1">{stat.value}</div>
                  <div className="text-xs text-blue-400 font-semibold uppercase tracking-wide">{stat.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{stat.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">Everything your fleet needs</h2>
            <p className="text-lg text-slate-500 max-w-xl mx-auto">One platform for dispatchers, drivers, and invoicing. No more spreadsheets or separate tools.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map(f => (
              <div key={f.title} className="bg-white border border-slate-200 rounded-2xl p-6 hover:shadow-md hover:border-slate-300 transition-all">
                <div className={`inline-flex p-3 rounded-xl ${f.color} mb-4`}>
                  <f.icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 px-6 bg-slate-50">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">How it works</h2>
            <p className="text-lg text-slate-500">From trip creation to invoice in three steps.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {steps.map((s, i) => (
              <div key={s.step} className="text-center">
                <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center text-xl font-bold mx-auto mb-4">
                  {s.step}
                </div>
                {i < steps.length - 1 && (
                  <div className="hidden sm:block absolute translate-x-[calc(100%+2rem)] top-6">
                    <ArrowRight className="w-5 h-5 text-slate-300" />
                  </div>
                )}
                <h3 className="font-bold text-slate-900 mb-2">{s.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-24 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">Simple, transparent pricing</h2>
            <p className="text-lg text-slate-500">One plan. Everything included. No hidden fees.</p>
          </div>
          <div className="max-w-md mx-auto">
            <div className="bg-white border-2 border-blue-500 rounded-2xl p-8 shadow-xl shadow-blue-100 relative">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                <span className="bg-blue-600 text-white text-xs font-bold px-4 py-1.5 rounded-full">Most popular</span>
              </div>
              <div className="text-center mb-8">
                <div className="text-sm text-slate-500 font-medium mb-1">Starting from</div>
                <div className="flex items-end justify-center gap-1">
                  <span className="text-5xl font-extrabold text-slate-900">€79</span>
                  <span className="text-slate-500 text-lg mb-2">/month</span>
                </div>
                <p className="text-sm text-slate-500 mt-2">Per company · Cancel anytime</p>
              </div>
              <ul className="space-y-3 mb-8">
                {included.map(item => (
                  <li key={item} className="flex items-center gap-3 text-sm text-slate-700">
                    <div className="w-5 h-5 bg-blue-50 rounded-full flex items-center justify-center flex-shrink-0">
                      <Check className="w-3 h-3 text-blue-600" />
                    </div>
                    {item}
                  </li>
                ))}
              </ul>
              <Link href="/register" className="w-full inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 rounded-xl transition-colors">
                Get started <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="text-center text-xs text-slate-400 mt-4">Questions? <a href="#contact" className="text-blue-600 hover:underline">Contact us</a></p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-24 px-6 bg-slate-50">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">Book a free demo</h2>
              <p className="text-lg text-slate-500 mb-8 leading-relaxed">
                We&apos;ll walk you through ConvoyAtlas and set up your account together.
                No commitment, no sales pressure — just a 30-minute call.
              </p>
              <div className="space-y-4">
                {[
                  { icon: CheckCircle, text: 'Live walkthrough of all features' },
                  { icon: CheckCircle, text: 'We help onboard your first driver' },
                  { icon: CheckCircle, text: 'Answer all your questions' },
                  { icon: CheckCircle, text: 'Get started the same day' },
                ].map(item => (
                  <div key={item.text} className="flex items-center gap-3">
                    <item.icon className="w-5 h-5 text-blue-600 flex-shrink-0" />
                    <span className="text-slate-700">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
              <h3 className="font-bold text-slate-900 mb-6 text-lg">Send us a message</h3>
              <ContactForm />
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 px-6 bg-blue-600">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Ready to streamline your transport business?
          </h2>
          <p className="text-blue-100 text-lg mb-10">
            Join transport companies already using ConvoyAtlas to manage their fleet and invoicing.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/register" className="inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-blue-600 font-bold px-10 py-4 rounded-xl text-lg transition-colors shadow-xl">
              Get started for free <ArrowRight className="w-5 h-5" />
            </Link>
            <a href="#contact" className="inline-flex items-center justify-center gap-2 border-2 border-white/40 hover:border-white/70 text-white font-bold px-10 py-4 rounded-xl text-lg transition-colors">
              Book a demo
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-6 border-t border-slate-100">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Image src="/logo.png" alt="ConvoyAtlas" width={28} height={28} className="rounded-md" />
            <span className="font-semibold text-slate-700">ConvoyAtlas</span>
          </div>
          <p className="text-sm text-slate-400">© {new Date().getFullYear()} ConvoyAtlas. All rights reserved.</p>
          <div className="flex gap-5 text-sm text-slate-400">
            <a href="#features" className="hover:text-slate-700 transition-colors">Features</a>
            <a href="#pricing" className="hover:text-slate-700 transition-colors">Pricing</a>
            <a href="#contact" className="hover:text-slate-700 transition-colors">Contact</a>
            <Link href="/privacy" className="hover:text-slate-700 transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-slate-700 transition-colors">Terms</Link>
            <Link href="/login" className="hover:text-slate-700 transition-colors">Login</Link>
          </div>
        </div>
      </footer>
      <CookieBanner />
    </div>
  )
}

function CookieBanner() {
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return true
    return localStorage.getItem('cookie-ok') === '1'
  })
  if (dismissed) return null
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4 bg-slate-900/95 backdrop-blur border-t border-slate-700">
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-300">
          ConvoyAtlas uses only functional cookies required to keep you logged in. No tracking or advertising cookies.{' '}
          <Link href="/privacy" className="text-blue-400 hover:underline">Privacy Policy</Link>
        </p>
        <button
          onClick={() => { localStorage.setItem('cookie-ok', '1'); setDismissed(true) }}
          className="shrink-0 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          OK, understood
        </button>
      </div>
    </div>
  )
}
