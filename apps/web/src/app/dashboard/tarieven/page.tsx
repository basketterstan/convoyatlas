'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Plus, DollarSign } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { getTariffs } from '@/lib/firestore'
import { formatCurrency } from '@/lib/format'

export default function TarievenPage() {
  const { profile } = useAuth()
  const [tarieven, setTarieven] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId) return
    getTariffs(profile.companyId).then(d => { setTarieven(d); setLoading(false) })
  }, [profile?.companyId])

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div><h1 className="text-2xl font-bold text-slate-900">Tarieven</h1><p className="text-slate-500 mt-1">Prijs per km, uurtarief en toeslagen</p></div>
        <Link href="/dashboard/tarieven/nieuw" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors text-sm"><Plus className="w-4 h-4" />Tarief toevoegen</Link>
      </div>

      {loading ? <div className="text-slate-400 text-sm">Laden...</div> : !tarieven.length ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <DollarSign className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-700">Nog geen tarieven</h3>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {['Naam', 'Klant', '€/km', '€/uur', 'Laden', 'Lossen', 'BTW', ''].map(h => (
                  <th key={h} className={`px-6 py-3 font-medium text-slate-600 ${['€/km','€/uur','Laden','Lossen','BTW'].includes(h) ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tarieven.map(t => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-6 py-3.5 font-medium text-slate-900">{t.name}</td>
                  <td className="px-6 py-3.5 text-slate-500">{t.clientId ? '(klant)' : '— Standaard —'}</td>
                  <td className="px-6 py-3.5 text-right">{formatCurrency(t.pricePerKm)}</td>
                  <td className="px-6 py-3.5 text-right">{formatCurrency(t.hourlyRate)}</td>
                  <td className="px-6 py-3.5 text-right">{formatCurrency(t.loadingSurcharge)}</td>
                  <td className="px-6 py-3.5 text-right">{formatCurrency(t.unloadingSurcharge)}</td>
                  <td className="px-6 py-3.5 text-right">{t.vatRate}%</td>
                  <td className="px-6 py-3.5 text-right"><Link href={`/dashboard/tarieven/${t.id}`} className="text-blue-600 hover:underline">Bewerken</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
