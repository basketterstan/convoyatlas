'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getInvoice, getInvoiceItems, getClient, getCompany, updateInvoice, createCreditNote, deleteInvoice } from '@/lib/firestore'
import { formatDate, formatCurrency } from '@/lib/format'
import { Download, Send, CheckCircle, Printer, FileText, FileMinus, Trash2 } from 'lucide-react'
import dynamic from 'next/dynamic'

const InvoicePdf = dynamic(() => import('@/components/InvoicePdf').then(m => m.InvoicePdf), { ssr: false })

const statusCls: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600',
  sent: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  overdue: 'bg-red-100 text-red-700',
}


function generateOGM(invoiceNumber: string): string {
  const digits = invoiceNumber.replace(/\D/g, '').padStart(10, '0').slice(-10)
  const num = BigInt(digits)
  let mod = Number(num % 97n)
  if (mod === 0) mod = 97
  const check = String(mod).padStart(2, '0')
  return `+++${digits.slice(0,3)}/${digits.slice(3,7)}/${digits.slice(7)}${check}+++`
}


export function FactuurDetailClient() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const router = useRouter()
  const [factuur, setFactuur] = useState<any>(null)
  const [items, setItems] = useState<any[]>([])
  const [client, setClient] = useState<any>(null)
  const [company, setCompany] = useState<any>(null)
  const [updating, setUpdating] = useState('')
  const [creatingCreditNote, setCreatingCreditNote] = useState(false)

  async function load() {
    if (!profile?.companyId) return
    const [inv, its, comp] = await Promise.all([
      getInvoice(profile.companyId, id),
      getInvoiceItems(profile.companyId, id),
      getCompany(profile.companyId),
    ])
    let resolvedInv = inv as any
    // Auto-mark overdue if sent and past due date
    if (resolvedInv?.status === 'sent' && resolvedInv?.dueDate) {
      const dd = resolvedInv.dueDate?.toDate ? resolvedInv.dueDate.toDate() : new Date(resolvedInv.dueDate)
      if (dd < new Date()) {
        await updateInvoice(profile.companyId, id, { status: 'overdue' })
        resolvedInv = { ...resolvedInv, status: 'overdue' }
      }
    }
    setFactuur(resolvedInv)
    setItems(its)
    setCompany(comp)
    if (resolvedInv?.clientId) setClient(await getClient(profile.companyId, resolvedInv.clientId))
  }

  useEffect(() => { load() }, [profile?.companyId, id])

  async function updateStatus(status: string) {
    if (!profile?.companyId) return
    setUpdating(status)
    await updateInvoice(profile.companyId, id, { status })
    setFactuur((f: any) => ({ ...f, status }))
    setUpdating('')
  }

  async function handleCreditNote() {
    if (!profile?.companyId || !company) return
    setCreatingCreditNote(true)
    try {
      const cnId = await createCreditNote(profile.companyId, id, company)
      window.location.href = `/dashboard/facturen/${cnId}`
    } finally {
      setCreatingCreditNote(false)
    }
  }

  async function downloadPdf() {
    if (!factuur) return
    const { pdf } = await import('@react-pdf/renderer')
    const { InvoicePdf: PdfDoc } = await import('@/components/InvoicePdf')
    const blob = await pdf(<PdfDoc factuur={factuur} items={items} client={client} company={company} lang={lang} />).toBlob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${factuur.invoiceNumber}.pdf`; a.click()
    URL.revokeObjectURL(url)
  }

  function downloadHtml() {
    if (!factuur) return
    const html = generateHtml(factuur, items, client, company)
    const blob = new Blob([html], { type: 'text/html' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${factuur.invoiceNumber}.html`; a.click()
    URL.revokeObjectURL(url)
  }

  if (!factuur) return <div className="p-8 text-slate-400">{t('loading')}</div>
  const badgeCls = statusCls[factuur.status] ?? 'bg-slate-100 text-slate-600'
  const statusLabel = (s: string) => ({ draft: t('draft'), sent: t('sent'), paid: t('paid'), overdue: t('overdue') }[s] ?? s)
  const issueDate = factuur.issueDate?.toDate ? factuur.issueDate.toDate() : factuur.issueDate ? new Date(factuur.issueDate) : null
  const dueDate = factuur.dueDate?.toDate ? factuur.dueDate.toDate() : factuur.dueDate ? new Date(factuur.dueDate) : null
  const ogm = generateOGM(factuur.invoiceNumber ?? '')

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{factuur.invoiceNumber}</h1>
            {factuur.type === 'credit_note' && <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700">{t('creditNote')}</span>}
            <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${badgeCls}`}>{statusLabel(factuur.status)}</span>
          </div>
          <p className="text-slate-500 mt-1">{issueDate ? `${t('createdOn')} ${formatDate(issueDate)}` : ''}</p>
          {factuur.creditNoteFor && <p className="text-xs text-purple-600 mt-0.5">{t('creditNoteFor')}: {factuur.creditNoteFor}</p>}
        </div>
        <div className="flex gap-2 flex-wrap">
          {factuur.status === 'draft' && (
            <button
              onClick={async () => {
                if (!confirm('Delete this invoice?')) return
                await deleteInvoice(profile!.companyId, id)
                router.push('/dashboard/facturen')
              }}
              className="inline-flex items-center gap-2 px-3 py-2 border border-red-200 text-red-600 rounded-lg text-sm hover:bg-red-50"
            >
              <Trash2 className="w-4 h-4" />{t('deleteVehicle')}
            </button>
          )}
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50"><Printer className="w-4 h-4" />{t('print')}</button>
          <button onClick={downloadPdf} className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50"><FileText className="w-4 h-4" />{t('downloadPdf')}</button>
          <button onClick={downloadHtml} className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50"><Download className="w-4 h-4" />HTML</button>
          {factuur.type !== 'credit_note' && factuur.status === 'paid' && <button onClick={handleCreditNote} disabled={creatingCreditNote} className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50 disabled:opacity-60"><FileMinus className="w-4 h-4" />{creatingCreditNote ? '...' : t('createCreditNote')}</button>}
          {factuur.status === 'draft' && <button onClick={() => updateStatus('sent')} disabled={updating === 'sent'} className="inline-flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm disabled:opacity-60"><Send className="w-4 h-4" />{updating === 'sent' ? '...' : t('markSent')}</button>}
          {factuur.status === 'sent' && dueDate && dueDate < new Date() && <button onClick={() => updateStatus('overdue')} disabled={updating === 'overdue'} className="inline-flex items-center gap-2 px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm disabled:opacity-60">{updating === 'overdue' ? '...' : t('markOverdue')}</button>}
          {(factuur.status === 'sent' || factuur.status === 'overdue') && <button onClick={() => updateStatus('paid')} disabled={updating === 'paid'} className="inline-flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm disabled:opacity-60"><CheckCircle className="w-4 h-4" />{updating === 'paid' ? '...' : t('markPaid')}</button>}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-8">
        <div className="flex justify-between mb-10">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{company?.name ?? ''}</h2>
            {company?.address && <p className="text-sm text-slate-600 mt-0.5">{company.address}</p>}
            {(company?.postalCode || company?.city) && <p className="text-sm text-slate-600">{[company.postalCode, company.city].filter(Boolean).join(' ')}</p>}
            {company?.vatNumber && <p className="text-sm text-slate-500 mt-1">BTW: {company.vatNumber}</p>}
            {company?.iban && <p className="text-sm text-slate-500">IBAN: {company.iban}</p>}
            {company?.email && <p className="text-sm text-slate-500">{company.email}</p>}
          </div>
          <div className="text-right">
            <div className="text-3xl font-bold text-blue-600 mb-2">{factuur.type === 'credit_note' ? t('creditNote').toUpperCase() : t('invoice').toUpperCase()}</div>
            <div className="text-sm text-slate-500 space-y-0.5">
              <div>{t('invoiceNumber')}: <span className="text-slate-800 font-medium">{factuur.invoiceNumber}</span></div>
              {issueDate && <div>{t('date')}: <span className="text-slate-800">{formatDate(issueDate)}</span></div>}
              {dueDate && <div>{t('dueDate')}: <span className="text-slate-800">{formatDate(dueDate)}</span></div>}
            </div>
          </div>
        </div>

        {client && (
          <div className="mb-8">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">{t('invoiceTo')}</p>
            <p className="font-semibold">{client.name}</p>
            <p className="text-sm text-slate-600">{client.address}</p>
            <p className="text-sm text-slate-600">{client.postalCode} {client.city}</p>
            {client.vatNumber && <p className="text-sm text-slate-600">BTW: {client.vatNumber}</p>}
          </div>
        )}

        <table className="w-full text-sm mb-8">
          <thead><tr className="border-b-2 border-slate-200"><th className="pb-2 text-left font-semibold text-slate-700">{t('description')}</th><th className="pb-2 text-right font-semibold text-slate-700">{t('amount')}</th><th className="pb-2 text-right font-semibold text-slate-700">{t('vat')}</th><th className="pb-2 text-right font-semibold text-slate-700">{t('total')}</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {items.map(item => (
              <tr key={item.id}><td className="py-3 text-slate-700">{item.description}</td><td className="py-3 text-right">{formatCurrency(item.unitPrice)}</td><td className="py-3 text-right text-slate-500">{item.vatRate}%</td><td className="py-3 text-right font-medium">{formatCurrency(item.total)}</td></tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end"><div className="w-64 space-y-2 text-sm">
          <div className="flex justify-between text-slate-600"><span>{t('subtotal')}</span><span>{formatCurrency(factuur.subtotal)}</span></div>
          <div className="flex justify-between text-slate-600"><span>{t('vat')}</span><span>{formatCurrency(factuur.vatAmount)}</span></div>
          <div className="flex justify-between font-bold text-slate-900 text-base border-t border-slate-200 pt-2"><span>{t('total')}</span><span>{formatCurrency(factuur.total)}</span></div>
        </div></div>

        <div className="mt-8 pt-6 border-t border-slate-100 space-y-1">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">{t('paymentInfo')}</p>
          {company?.iban && <p className="text-sm text-slate-700">IBAN: <span className="font-medium">{company.iban}</span></p>}
          <p className="text-sm text-slate-700">{t('structuredRef')}: <span className="font-medium font-mono">{ogm}</span></p>
          {dueDate && <p className="text-sm text-slate-500">{t('payBefore')} {formatDate(dueDate)}.</p>}
        </div>

        {factuur.notes && <div className="mt-6 pt-6 border-t border-slate-100"><p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">{t('notes')}</p><p className="text-sm text-slate-600">{factuur.notes}</p></div>}
      </div>
    </div>
  )
}

function generateHtml(factuur: any, items: any[], client: any, company: any) {
  const fmt = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n)
  const fmtD = (d: any) => { const dt = d?.toDate ? d.toDate() : d ? new Date(d) : null; return dt ? new Intl.DateTimeFormat('nl-NL').format(dt) : '—' }
  const ogm = generateOGM(factuur.invoiceNumber ?? '')
  const senderHtml = company
    ? `<strong style="font-size:18px;">${company.name}</strong>${company.address ? `<br>${company.address}` : ''}${company.postalCode || company.city ? `<br>${[company.postalCode,company.city].filter(Boolean).join(' ')}` : ''}${company.vatNumber ? `<br><small>BTW: ${company.vatNumber}</small>` : ''}${company.iban ? `<br><small>IBAN: ${company.iban}</small>` : ''}`
    : '<strong>—</strong>'
  return `<!DOCTYPE html><html lang="nl"><head><meta charset="UTF-8"><title>Factuur ${factuur.invoiceNumber}</title><style>body{font-family:Arial,sans-serif;padding:40px;color:#0f172a;}.header{display:flex;justify-content:space-between;margin-bottom:40px;}.title{font-size:30px;font-weight:bold;color:#2563eb;}table{width:100%;border-collapse:collapse;margin-bottom:30px;}th{border-bottom:2px solid #e2e8f0;padding:8px 0;font-size:12px;color:#64748b;text-transform:uppercase;text-align:right;}th:first-child{text-align:left;}td{padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:13px;text-align:right;}td:first-child{text-align:left;}.totals{width:260px;margin-left:auto;border-top:2px solid #e2e8f0;padding-top:12px;}.payment{margin-top:30px;padding-top:20px;border-top:1px solid #e2e8f0;font-size:13px;color:#475569;}</style></head><body>
<div class="header"><div>${senderHtml}</div><div style="text-align:right;"><div class="title">FACTUUR</div><div style="margin-top:8px;font-size:13px;color:#64748b;"><strong>Nr:</strong> ${factuur.invoiceNumber}<br><strong>Datum:</strong> ${fmtD(factuur.issueDate)}<br><strong>Vervalt:</strong> ${fmtD(factuur.dueDate)}</div></div></div>
${client ? `<div style="margin-bottom:30px;"><div style="font-size:11px;color:#94a3b8;text-transform:uppercase;margin-bottom:4px;">Factuur aan</div><strong>${client.name}</strong><br>${client.address}<br>${client.postalCode} ${client.city}${client.vatNumber ? `<br>BTW: ${client.vatNumber}` : ''}</div>` : ''}
<table><thead><tr><th>Omschrijving</th><th>Bedrag</th><th>BTW</th><th>Totaal</th></tr></thead><tbody>${items.map(i => `<tr><td>${i.description}</td><td>${fmt(i.unitPrice)}</td><td>${i.vatRate}%</td><td>${fmt(i.total)}</td></tr>`).join('')}</tbody></table>
<div class="totals"><div style="display:flex;justify-content:space-between;padding:4px 0;font-size:14px;color:#64748b;"><span>Subtotaal</span><span>${fmt(factuur.subtotal)}</span></div><div style="display:flex;justify-content:space-between;padding:4px 0;font-size:14px;color:#64748b;"><span>BTW</span><span>${fmt(factuur.vatAmount)}</span></div><div style="display:flex;justify-content:space-between;padding:8px 0;font-size:16px;font-weight:bold;border-top:2px solid #e2e8f0;margin-top:4px;"><span>Totaal</span><span>${fmt(factuur.total)}</span></div></div>
<div class="payment"><strong>Betalingsinformatie</strong><br>${company?.iban ? `IBAN: ${company.iban}<br>` : ''}Mededeling: <strong style="font-family:monospace;">${ogm}</strong><br>Gelieve te betalen voor ${fmtD(factuur.dueDate)}.</div>
</body></html>`
}
