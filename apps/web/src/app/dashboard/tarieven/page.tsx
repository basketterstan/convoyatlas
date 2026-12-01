'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, DollarSign } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTariffs } from '@/lib/firestore'
import { formatCurrency } from '@/lib/format'

export default function TarievenPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const [tarieven, setTarieven] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId) return
    getTariffs(profile.companyId).then(d => { setTarieven(d); setLoading(false) })
  }, [profile?.companyId])

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div><h1 className="text-2xl font-bold text-slate-900">{t('ratesTitle')}</h1><p className="text-slate-500 mt-1">{t('pricePerKm')}, {t('hourlyRate').toLowerCase()}</p></div>
        <Link href="/dashboard/tarieven/nieuw" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors text-sm"><Plus className="w-4 h-4" />{t('newRate')}</Link>
      </div>

      {loading ? <div className="text-slate-400 text-sm">{t('loading')}</div> : !tarieven.length ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <DollarSign className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-700">{t('noRatesYet')}</h3>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {[t('name'), t('client'), '€/km', '€/uur', t('loadingSurcharge'), t('unloadingSurcharge'), t('vatRate'), ''].map(h => (
                  <th key={h} className={`px-6 py-3 font-medium text-slate-600 ${'€/km€/uur'.includes(h) || [t('loadingSurcharge'), t('unloadingSurcharge'), t('vatRate')].includes(h) ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tarieven.map(tarief => (
                <tr key={tarief.id} className="hover:bg-slate-50">
                  <td className="px-6 py-3.5 font-medium text-slate-900">{tarief.name}</td>
                  <td className="px-6 py-3.5 text-slate-500">{tarief.clientId ? `(${t('client').toLowerCase()})` : '— Default —'}</td>
                  <td className="px-6 py-3.5 text-right">{formatCurrency(tarief.pricePerKm)}</td>
                  <td className="px-6 py-3.5 text-right">{formatCurrency(tarief.hourlyRate)}</td>
                  <td className="px-6 py-3.5 text-right">{formatCurrency(tarief.loadingSurcharge)}</td>
                  <td className="px-6 py-3.5 text-right">{formatCurrency(tarief.unloadingSurcharge)}</td>
                  <td className="px-6 py-3.5 text-right">{tarief.vatRate}%</td>
                  <td className="px-6 py-3.5 text-right"><Link href={`/dashboard/tarieven/${tarief.id}`} className="text-blue-600 hover:underline">{t('open')}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
