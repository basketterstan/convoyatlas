'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, Building2, Mail, Phone } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getClients } from '@/lib/firestore'

export default function KlantenPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const [klanten, setKlanten] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId) return
    getClients(profile.companyId).then(data => { setKlanten(data); setLoading(false) })
  }, [profile?.companyId])

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('clientsTitle')}</h1>
          <p className="text-slate-500 mt-1">{klanten.length} {t('clients').toLowerCase()}</p>
        </div>
        <Link href="/dashboard/klanten/nieuw" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors text-sm">
          <Plus className="w-4 h-4" /> {t('newClient')}
        </Link>
      </div>

      {loading ? <div className="text-slate-400 text-sm">{t('loading')}</div> : !klanten.length ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-700">{t('noClientsYet')}</h3>
          <Link href="/dashboard/klanten/nieuw" className="inline-flex items-center gap-2 mt-4 text-blue-600 text-sm hover:underline"><Plus className="w-4 h-4" /> {t('newClient')}</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {klanten.map(k => (
            <a key={k.id} href={`/dashboard/klanten/${k.id}/`} target="_blank" rel="noopener noreferrer" className="bg-white rounded-xl border border-slate-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-5 h-5 text-blue-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-slate-900 truncate">{k.name}</h3>
                  <p className="text-sm text-slate-500 truncate">{k.city}, {k.country}</p>
                  {k.email && <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-400"><Mail className="w-3.5 h-3.5" /><span className="truncate">{k.email}</span></div>}
                  {k.phone && <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-400"><Phone className="w-3.5 h-3.5" /><span>{k.phone}</span></div>}
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
