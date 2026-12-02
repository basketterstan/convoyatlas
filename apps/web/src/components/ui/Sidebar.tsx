'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import {
  Truck, LayoutDashboard, Route, Users, Settings,
  Receipt, DollarSign, LogOut, ChevronRight, UserCircle, Layers, Calendar, Radio,
} from 'lucide-react'
import { signOut } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { useLang } from '@/contexts/LanguageContext'
import { useAuth } from '@/contexts/AuthContext'

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { t, lang, setLang } = useLang()
  const { profile } = useAuth()

  const isDriver = profile?.role === 'driver'
  const isPlanner = profile?.role === 'planner'

  const adminNav = [
    { href: '/dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { href: '/dashboard/ritten', label: t('trips'), icon: Route },
    { href: '/dashboard/planbord', label: t('planningBoard'), icon: Calendar },
    { href: '/dashboard/tracking', label: t('liveTracking'), icon: Radio },
    { href: '/dashboard/facturen', label: t('invoices'), icon: Receipt },
    { href: '/dashboard/klanten', label: t('clients'), icon: Users },
    { href: '/dashboard/tarieven', label: t('rates'), icon: DollarSign },
    { href: '/dashboard/chauffeurs', label: t('drivers'), icon: Truck },
    { href: '/dashboard/camions', label: t('fleet'), icon: Layers },
    { href: '/dashboard/instellingen', label: t('settings'), icon: Settings },
  ]

  const driverNav = [
    { href: '/dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { href: '/dashboard/ritten', label: t('trips'), icon: Route },
  ]

  const plannerNav = [
    { href: '/dashboard', label: t('dashboard'), icon: LayoutDashboard },
    { href: '/dashboard/ritten', label: t('trips'), icon: Route },
    { href: '/dashboard/planbord', label: t('planningBoard'), icon: Calendar },
    { href: '/dashboard/tracking', label: t('liveTracking'), icon: Radio },
    { href: '/dashboard/klanten', label: t('clients'), icon: Users },
  ]

  const navItems = isDriver ? driverNav : isPlanner ? plannerNav : adminNav

  async function handleLogout() {
    await signOut(auth)
    router.push('/login')
  }

  return (
    <aside className="flex flex-col w-64 min-h-screen bg-slate-900 text-slate-300">
      <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-800">
        <Image src="/logo.png" alt="ConvoyAtlas" width={36} height={36} className="rounded-lg" />
        <span className="font-semibold text-white text-lg">ConvoyAtlas</span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              <span className="flex-1">{label}</span>
              {active && <ChevronRight className="w-4 h-4 opacity-70" />}
            </Link>
          )
        })}
      </nav>

      <div className="px-3 py-4 border-t border-slate-800 space-y-1">
        <div className="flex items-center gap-1 px-3 py-2">
          {(['en', 'nl', 'fr'] as const).map(l => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`flex-1 py-1 rounded text-xs font-medium transition-colors ${lang === l ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <Link href="/dashboard/instellingen" className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-slate-800 transition-colors">
          <UserCircle className="w-5 h-5" />
          <span>{t('profile')}</span>
        </Link>
        <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-colors">
          <LogOut className="w-5 h-5" />
          <span>{t('logout')}</span>
        </button>
      </div>
    </aside>
  )
}
