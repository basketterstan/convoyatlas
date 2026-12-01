'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { Download, Send, CheckCircle, Printer } from 'lucide-react'

interface Props {
  invoiceId: string
  status: string
  invoiceData: any
}

export function FactuurActions({ invoiceId, status, invoiceData }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [loading, setLoading] = useState('')

  async function updateStatus(newStatus: string) {
    setLoading(newStatus)
    await supabase.from('invoices').update({ status: newStatus }).eq('id', invoiceId)
    router.refresh()
    setLoading('')
  }

  async function downloadPdf() {
    setLoading('pdf')
    const res = await fetch(`/api/invoices/generate?id=${invoiceId}`)
    if (res.ok) {
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${invoiceData.factuur.invoice_number}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    }
    setLoading('')
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50 transition-colors"
      >
        <Printer className="w-4 h-4" />
        Afdrukken
      </button>

      <button
        onClick={downloadPdf}
        disabled={loading === 'pdf'}
        className="inline-flex items-center gap-2 px-3 py-2 border border-slate-300 text-slate-700 rounded-lg text-sm hover:bg-slate-50 transition-colors disabled:opacity-60"
      >
        <Download className="w-4 h-4" />
        {loading === 'pdf' ? 'Genereren...' : 'PDF'}
      </button>

      {status === 'draft' && (
        <button
          onClick={() => updateStatus('sent')}
          disabled={loading === 'sent'}
          className="inline-flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm transition-colors disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          {loading === 'sent' ? 'Bezig...' : 'Markeer verzonden'}
        </button>
      )}

      {status === 'sent' && (
        <button
          onClick={() => updateStatus('paid')}
          disabled={loading === 'paid'}
          className="inline-flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm transition-colors disabled:opacity-60"
        >
          <CheckCircle className="w-4 h-4" />
          {loading === 'paid' ? 'Bezig...' : 'Markeer betaald'}
        </button>
      )}
    </div>
  )
}
