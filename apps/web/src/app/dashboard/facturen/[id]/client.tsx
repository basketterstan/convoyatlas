'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getInvoice, getInvoiceItems, getClient, getCompany, updateInvoice, createCreditNote, deleteInvoice, addInvoiceItem, updateInvoiceItem, deleteInvoiceItem } from '@/lib/firestore'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { app } from '@/lib/firebase'
import { formatDate, formatCurrency } from '@/lib/format'
import { Timestamp } from 'firebase/firestore'
import { Download, Send, CheckCircle, Printer, FileText, FileMinus, Trash2, Pencil, Plus, X, Network, Link2, Copy, Check } from 'lucide-react'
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

type EditItem = { id?: string; description: string; unitPrice: number; vatRate: number; total: number }

function toDateInput(ts: any): string {
  if (!ts) return ''
  const d = ts?.toDate ? ts.toDate() : new Date(ts)
  return d.toISOString().slice(0, 10)
}

export function FactuurDetailClient() {
  const { id: paramId } = useParams<{ id: string }>()
  // Static export serves /_/index.html for all IDs — read real ID from URL as fallback
  const id = useState(() => {
    if (typeof window !== 'undefined' && paramId === '_') {
      const urlId = window.location.pathname.replace(/\/$/, '').split('/').pop()
      if (urlId && urlId !== '_') return urlId
    }
    return paramId
  })[0]
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const router = useRouter()
  const [factuur, setFactuur] = useState<any>(null)
  const [items, setItems] = useState<any[]>([])
  const [client, setClient] = useState<any>(null)
  const [company, setCompany] = useState<any>(null)
  const [updating, setUpdating] = useState('')
  const [creatingCreditNote, setCreatingCreditNote] = useState(false)

  // Edit mode
  const [editMode, setEditMode] = useState(false)
  const [editItems, setEditItems] = useState<EditItem[]>([])
  const [editIssueDate, setEditIssueDate] = useState('')
  const [editDueDate, setEditDueDate] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  // Peppol
  const [peppolStatus, setPeppolStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [peppolMsg, setPeppolMsg] = useState('')

  // Payment link
  const [paymentLinkStatus, setPaymentLinkStatus] = useState<'idle' | 'creating' | 'done'>('idle')
  const [paymentLinkUrl, setPaymentLinkUrl] = useState('')
  const [copied, setCopied] = useState(false)

  async function load() {
    if (!profile?.companyId) return
    const [inv, its, comp] = await Promise.all([
      getInvoice(profile.companyId, id),
      getInvoiceItems(profile.companyId, id),
      getCompany(profile.companyId),
    ])
    let resolvedInv = inv as any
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
    if (resolvedInv?.peppolSent) setPeppolStatus('sent')
    if (resolvedInv?.stripePaymentLink) {
      setPaymentLinkUrl(resolvedInv.stripePaymentLink)
      setPaymentLinkStatus('done')
    }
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

  // ─── Edit mode ───────────────────────────────────────────────────────────────

  function enterEditMode() {
    setEditItems(items.map(i => ({ id: i.id, description: i.description ?? '', unitPrice: i.unitPrice ?? 0, vatRate: i.vatRate ?? 21, total: i.total ?? 0 })))
    setEditIssueDate(toDateInput(factuur.issueDate))
    setEditDueDate(toDateInput(factuur.dueDate))
    setEditMode(true)
  }

  function recalcItem(idx: number, field: keyof EditItem, value: string | number) {
    setEditItems(prev => {
      const next = [...prev]
      const row = { ...next[idx], [field]: typeof value === 'string' && field !== 'description' ? parseFloat(value) || 0 : value }
      row.total = parseFloat((row.unitPrice * (1 + row.vatRate / 100)).toFixed(2))
      next[idx] = row
      return next
    })
  }

  function addEditItem() {
    setEditItems(prev => [...prev, { description: '', unitPrice: 0, vatRate: 21, total: 0 }])
  }

  function removeEditItem(idx: number) {
    setEditItems(prev => prev.filter((_, i) => i !== idx))
  }

  async function saveEdit() {
    if (!profile?.companyId) return
    setSavingEdit(true)
    try {
      // Delete removed items (had an id but no longer in list)
      const survivingIds = new Set(editItems.filter(i => i.id).map(i => i.id))
      for (const item of items) {
        if (!survivingIds.has(item.id)) {
          await deleteInvoiceItem(profile.companyId, id, item.id)
        }
      }
      // Upsert each item
      for (const item of editItems) {
        const payload = { description: item.description, unitPrice: item.unitPrice, vatRate: item.vatRate, total: item.total }
        if (item.id) {
          await updateInvoiceItem(profile.companyId, id, item.id, payload)
        } else {
          await addInvoiceItem(profile.companyId, id, payload)
        }
      }
      // Recalculate totals
      const subtotal = editItems.reduce((s, i) => s + i.unitPrice, 0)
      const vatAmount = editItems.reduce((s, i) => s + i.unitPrice * (i.vatRate / 100), 0)
      const total = subtotal + vatAmount
      const updates: any = {
        subtotal: parseFloat(subtotal.toFixed(2)),
        vatAmount: parseFloat(vatAmount.toFixed(2)),
        total: parseFloat(total.toFixed(2)),
      }
      if (editIssueDate) updates.issueDate = Timestamp.fromDate(new Date(editIssueDate))
      if (editDueDate) updates.dueDate = Timestamp.fromDate(new Date(editDueDate))
      await updateInvoice(profile.companyId, id, updates)
      await load()
      setEditMode(false)
    } finally {
      setSavingEdit(false)
    }
  }

  // ─── Peppol ──────────────────────────────────────────────────────────────────

  async function sendViaPeppol() {
    if (!profile?.companyId || !client?.peppolId) {
      setPeppolMsg(t('peppolNoClient'))
      setPeppolStatus('error')
      return
    }
    setPeppolStatus('sending')
    setPeppolMsg('')
    try {
      const fns = getFunctions(app, 'europe-west1')
      const fn = httpsCallable(fns, 'sendPeppolInvoice')
      await fn({ companyId: profile.companyId, invoiceId: id })
      await updateInvoice(profile.companyId, id, { peppolSent: true, peppolSentAt: Timestamp.now() })
      setFactuur((f: any) => ({ ...f, peppolSent: true }))
      setPeppolStatus('sent')
      setPeppolMsg(t('peppolSuccess'))
    } catch (err: any) {
      setPeppolStatus('error')
      setPeppolMsg(err.message ?? t('peppolError'))
    }
  }

  async function createPaymentLink() {
    if (!profile?.companyId) return
    setPaymentLinkStatus('creating')
    try {
      const fns = getFunctions(app, 'europe-west1')
      const fn = httpsCallable(fns, 'createInvoicePaymentLink')
      const res: any = await fn({ companyId: profile.companyId, invoiceId: id })
      setPaymentLinkUrl(res.data.url)
      setPaymentLinkStatus('done')
    } catch {
      setPaymentLinkStatus('idle')
    }
  }

  async function copyPaymentLink() {
    await navigator.clipboard.writeText(paymentLinkUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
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
            {factuur.peppolSent && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700"><Network className="w-3 h-3" />Peppol</span>}
          </div>
          <p className="text-slate-500 mt-1">{issueDate ? `${t('createdOn')} ${formatDate(issueDate)}` : ''}</p>
          {factuur.creditNoteFor && <p className="text-xs text-purple-600 mt-0.5">{t('creditNoteFor')}: {factuur.creditNoteFor}</p>}
        </div>
        <div className="flex gap-2 flex-wrap justify-end">
          {factuur.status === 'draft' && !editMode && (
            <button onClick={enterEditMode} className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50">
              <Pencil className="w-4 h-4" />{t('editInvoice')}
            </button>
          )}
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
          {client?.peppolId && !factuur.peppolSent && (factuur.status === 'draft' || factuur.status === 'sent') && (
            <button onClick={sendViaPeppol} disabled={peppolStatus === 'sending'} className="inline-flex items-center gap-2 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm disabled:opacity-60">
              <Network className="w-4 h-4" />{peppolStatus === 'sending' ? t('peppolSending') : t('sendPeppol')}
            </button>
          )}
          {company?.stripeConnectOnboarded && factuur.type !== 'credit_note' && (factuur.status === 'sent' || factuur.status === 'overdue') && paymentLinkStatus !== 'done' && (
            <button onClick={createPaymentLink} disabled={paymentLinkStatus === 'creating'} className="inline-flex items-center gap-2 px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-sm disabled:opacity-60">
              <Link2 className="w-4 h-4" />{paymentLinkStatus === 'creating' ? t('paymentLinkCreating') : t('createPaymentLink')}
            </button>
          )}
          {paymentLinkStatus === 'done' && paymentLinkUrl && (
            <button onClick={copyPaymentLink} className="inline-flex items-center gap-2 px-3 py-2 bg-violet-100 text-violet-700 border border-violet-200 rounded-lg text-sm hover:bg-violet-200">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? t('linkCopied') : t('copyLink')}
            </button>
          )}
        </div>
      </div>

      {peppolMsg && (
        <div className={`mb-4 px-4 py-3 rounded-lg text-sm border ${peppolStatus === 'sent' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {peppolMsg}
        </div>
      )}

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
              {editMode ? (
                <>
                  <div className="flex items-center justify-end gap-2">
                    <span>{t('date')}:</span>
                    <input type="date" value={editIssueDate} onChange={e => setEditIssueDate(e.target.value)} className="px-2 py-0.5 border border-slate-300 rounded text-sm text-slate-800" />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <span>{t('dueDate')}:</span>
                    <input type="date" value={editDueDate} onChange={e => setEditDueDate(e.target.value)} className="px-2 py-0.5 border border-slate-300 rounded text-sm text-slate-800" />
                  </div>
                </>
              ) : (
                <>
                  {issueDate && <div>{t('date')}: <span className="text-slate-800">{formatDate(issueDate)}</span></div>}
                  {dueDate && <div>{t('dueDate')}: <span className="text-slate-800">{formatDate(dueDate)}</span></div>}
                </>
              )}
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
            {client.peppolId && <p className="text-xs text-indigo-600 mt-0.5"><Network className="w-3 h-3 inline mr-1" />Peppol: {client.peppolId}</p>}
          </div>
        )}

        {editMode ? (
          <div className="mb-8">
            <table className="w-full text-sm mb-3">
              <thead><tr className="border-b-2 border-slate-200">
                <th className="pb-2 text-left font-semibold text-slate-700">{t('description')}</th>
                <th className="pb-2 text-right font-semibold text-slate-700 w-28">{t('unitPrice')}</th>
                <th className="pb-2 text-right font-semibold text-slate-700 w-20">{t('vat')} %</th>
                <th className="pb-2 text-right font-semibold text-slate-700 w-24">{t('total')}</th>
                <th className="pb-2 w-8" />
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {editItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-2">
                      <input value={item.description} onChange={e => recalcItem(idx, 'description', e.target.value)} className="w-full px-2 py-1 border border-slate-200 rounded text-sm" />
                    </td>
                    <td className="py-2 px-1">
                      <input type="number" step="0.01" value={item.unitPrice} onChange={e => recalcItem(idx, 'unitPrice', e.target.value)} className="w-full px-2 py-1 border border-slate-200 rounded text-sm text-right" />
                    </td>
                    <td className="py-2 px-1">
                      <input type="number" step="1" value={item.vatRate} onChange={e => recalcItem(idx, 'vatRate', e.target.value)} className="w-full px-2 py-1 border border-slate-200 rounded text-sm text-right" />
                    </td>
                    <td className="py-2 pl-1 text-right font-medium text-slate-700">{formatCurrency(item.total)}</td>
                    <td className="py-2 pl-2">
                      <button onClick={() => removeEditItem(idx)} className="text-slate-400 hover:text-red-500"><X className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button onClick={addEditItem} className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700">
              <Plus className="w-4 h-4" />{t('addItem')}
            </button>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setEditMode(false)} className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50">{t('cancel')}</button>
              <button onClick={saveEdit} disabled={savingEdit} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm disabled:opacity-60">
                {savingEdit ? t('saving') : t('saveInvoice')}
              </button>
            </div>
          </div>
        ) : (
          <table className="w-full text-sm mb-8">
            <thead><tr className="border-b-2 border-slate-200"><th className="pb-2 text-left font-semibold text-slate-700">{t('description')}</th><th className="pb-2 text-right font-semibold text-slate-700">{t('amount')}</th><th className="pb-2 text-right font-semibold text-slate-700">{t('vat')}</th><th className="pb-2 text-right font-semibold text-slate-700">{t('total')}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {items.map(item => (
                <tr key={item.id}><td className="py-3 text-slate-700">{item.description}</td><td className="py-3 text-right">{formatCurrency(item.unitPrice)}</td><td className="py-3 text-right text-slate-500">{item.vatRate}%</td><td className="py-3 text-right font-medium">{formatCurrency(item.total)}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {!editMode && (
          <div className="flex justify-end"><div className="w-64 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600"><span>{t('subtotal')}</span><span>{formatCurrency(factuur.subtotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>{t('vat')}</span><span>{formatCurrency(factuur.vatAmount)}</span></div>
            <div className="flex justify-between font-bold text-slate-900 text-base border-t border-slate-200 pt-2"><span>{t('total')}</span><span>{formatCurrency(factuur.total)}</span></div>
          </div></div>
        )}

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
