'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, Receipt } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getInvoices } from '@/lib/firestore'
import { formatDate, formatCurrency } from '@/lib/format'

const statusCls: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600',
  sent: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  overdue: 'bg-red-100 text-red-700',
}

export default function FacturenPage() {
  const { profile } = useAuth()
  const { t } = useLang()
  const router = useRouter()
  const [facturen, setFacturen] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId) return
    getInvoices(profile.companyId).then(d => { setFacturen(d); setLoading(false) })
  }, [profile?.companyId])

  const totalen: Record<string, number> = { draft: 0, sent: 0, paid: 0, overdue: 0 }
  facturen.forEach(f => { totalen[f.status] = (totalen[f.status] ?? 0) + (f.total ?? 0) })

  const statusKeys = ['draft', 'sent', 'paid', 'overdue'] as const
  const statusLabel = (s: string) => s === 'draft' ? t('draft') : s === 'sent' ? t('sent') : s === 'paid' ? t('paid') : s === 'overdue' ? t('overdue') : s

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-8">
        <div><h1 className="text-2xl font-bold text-slate-900">{t('invoicesTitle')}</h1><p className="text-slate-500 mt-1">{facturen.length} {t('invoices').toLowerCase()}</p></div>
        <Link href="/dashboard/facturen/nieuw" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors text-sm"><Plus className="w-4 h-4" />{t('newInvoice')}</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statusKeys.map(key => (
          <div key={key} className="bg-white rounded-xl border border-slate-200 p-4">
            <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${statusCls[key]} mb-2`}>{statusLabel(key)}</span>
            <div className="text-xl font-bold text-slate-900">{formatCurrency(totalen[key] ?? 0)}</div>
          </div>
        ))}
      </div>

      {loading ? <div className="text-slate-400 text-sm">{t('loading')}</div> : !facturen.length ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Receipt className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-700">{t('noInvoicesYet')}</h3>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>{[t('invoiceNumber'), t('client'), t('issueDate'), t('dueDate'), t('subtotal'), t('vat'), t('total'), t('status'), ''].map(h => <th key={h} className={`px-6 py-3 font-medium text-slate-600 ${[t('subtotal'), t('vat'), t('total')].includes(h) ? 'text-right' : h === t('status') ? 'text-center' : 'text-left'}`}>{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {facturen.map(f => {
                const cls = statusCls[f.status] ?? 'bg-slate-100 text-slate-600'
                const issueDate = f.issueDate?.toDate ? f.issueDate.toDate() : f.issueDate ? new Date(f.issueDate) : null
                const dueDate = f.dueDate?.toDate ? f.dueDate.toDate() : f.dueDate ? new Date(f.dueDate) : null
                return (
                  <tr key={f.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => router.push(`/dashboard/facturen/${f.id}`)}>
                    <td className="px-6 py-3.5 font-medium text-slate-900">{f.invoiceNumber}</td>
                    <td className="px-6 py-3.5 text-slate-700">{f.clientName}</td>
                    <td className="px-6 py-3.5 text-slate-500">{issueDate ? formatDate(issueDate) : '—'}</td>
                    <td className="px-6 py-3.5 text-slate-500">{dueDate ? formatDate(dueDate) : '—'}</td>
                    <td className="px-6 py-3.5 text-right">{formatCurrency(f.subtotal)}</td>
                    <td className="px-6 py-3.5 text-right text-slate-500">{formatCurrency(f.vatAmount)}</td>
                    <td className="px-6 py-3.5 text-right font-semibold">{formatCurrency(f.total)}</td>
                    <td className="px-6 py-3.5 text-center"><span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{statusLabel(f.status)}</span></td>
                    <td className="px-6 py-3.5 text-right text-blue-600 font-medium">{t('open')}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
