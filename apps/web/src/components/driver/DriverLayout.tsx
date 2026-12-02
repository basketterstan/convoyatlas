'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, Truck, Receipt, User } from 'lucide-react'
import { useLang } from '@/contexts/LanguageContext'

const tabs = [
  { href: '/dashboard/vandaag', icon: CalendarDays, labelKey: 'today' as const },
  { href: '/dashboard/ritten', icon: Truck, labelKey: 'trip' as const },
  { href: '/dashboard/kosten', icon: Receipt, labelKey: 'costs' as const },
  { href: '/dashboard/instellingen', icon: User, labelKey: 'profile' as const },
]

export function DriverLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { lang } = useLang()

  const label = (key: string) => {
    const map: Record<string, Record<string, string>> = {
      today:   { nl: 'Vandaag', fr: 'Auj.', en: 'Today' },
      trip:    { nl: 'Rit',     fr: 'Trajet', en: 'Trip' },
      costs:   { nl: 'Kosten',  fr: 'Frais', en: 'Costs' },
      profile: { nl: 'Profiel', fr: 'Profil', en: 'Profile' },
    }
    return map[key]?.[lang] ?? map[key]?.en ?? key
  }

  return (
    <div className="flex flex-col h-screen bg-slate-100 max-w-lg mx-auto">
      <main className="flex-1 overflow-y-auto pb-20">{children}</main>
      <nav className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto bg-white border-t border-slate-200 flex">
        {tabs.map(({ href, icon: Icon, labelKey }) => {
          const active = pathname === href || (pathname.startsWith(href) && href !== '/dashboard/vandaag' && href !== '/dashboard/instellingen' && href !== '/dashboard/kosten')
          return (
            <Link key={href} href={href} className={`flex-1 flex flex-col items-center gap-1 py-3 text-xs font-medium transition-colors ${active ? 'text-blue-600' : 'text-slate-400'}`}>
              <Icon className="w-5 h-5" />
              {label(labelKey)}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
