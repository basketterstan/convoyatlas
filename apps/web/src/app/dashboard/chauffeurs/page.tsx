'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getDrivers } from '@/lib/firestore'
import { InviteerChauffeur } from '@/components/ui/InviteerChauffeur'
import { UserCircle } from 'lucide-react'

export default function ChauffeursPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const [chauffeurs, setChauffeurs] = useState<any[]>([])

  async function load() {
    if (!profile?.companyId) return
    setChauffeurs(await getDrivers(profile.companyId))
  }

  useEffect(() => { load() }, [profile?.companyId])

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('driversTitle')}</h1>
          <p className="text-slate-500 mt-1">{chauffeurs.length} {t('drivers').toLowerCase()}</p>
        </div>
        <InviteerChauffeur onAdded={load} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {chauffeurs.map(c => (
          <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
                <UserCircle className="w-6 h-6 text-slate-500" />
              </div>
              <div>
                <div className="font-semibold text-slate-900">{c.fullName || `(${t('driverName').toLowerCase()})`}</div>
                <div className="text-xs text-slate-400 mt-0.5">{c.email}</div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${c.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'}`}>
                    {c.role === 'admin' ? 'Admin' : t('driver')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
