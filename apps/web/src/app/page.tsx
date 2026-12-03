'use client'

import Image from 'next/image'
import Link from 'next/link'
import { MapPin, FileText, Calendar, Truck, Radio, CheckCircle, ArrowRight, Star } from 'lucide-react'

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
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-slate-600 hover:text-slate-900 font-medium transition-colors">
              Log in
            </Link>
            <Link href="/register" className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors">
              Get started <ArrowRight className="w-3.5 h-3.5" />
            </Link>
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
            <Link href="/login" className="inline-flex items-center justify-center gap-2 border border-slate-200 hover:border-slate-300 text-slate-700 font-semibold px-8 py-3.5 rounded-xl text-base transition-colors">
              Log in to dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* App preview */}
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
      <section className="py-24 px-6">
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

      {/* CTA */}
      <section className="py-24 px-6 bg-blue-600">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">
            Ready to streamline your transport business?
          </h2>
          <p className="text-blue-100 text-lg mb-10">
            Join transport companies already using ConvoyAtlas to manage their fleet and invoicing.
          </p>
          <Link href="/register" className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-blue-600 font-bold px-10 py-4 rounded-xl text-lg transition-colors shadow-xl">
            Get started for free <ArrowRight className="w-5 h-5" />
          </Link>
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
            <Link href="/login" className="hover:text-slate-700 transition-colors">Login</Link>
            <Link href="/register" className="hover:text-slate-700 transition-colors">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
