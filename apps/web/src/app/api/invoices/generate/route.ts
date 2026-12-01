import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'

// Genereer een eenvoudige HTML-factuur die als PDF geprint kan worden
function generateInvoiceHtml(factuur: any, items: any[], company: any, client: any): string {
  const fmt = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n)
  const fmtDate = (d: string) => new Intl.DateTimeFormat('nl-NL').format(new Date(d))

  const rows = items.map(item => `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:13px;color:#334155;">${item.description}</td>
      <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-size:13px;color:#334155;">${fmt(item.unit_price)}</td>
      <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-size:13px;color:#64748b;">${item.vat_rate}%</td>
      <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-size:13px;font-weight:600;color:#0f172a;">${fmt(item.total)}</td>
    </tr>
  `).join('')

  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="UTF-8">
<title>Factuur ${factuur.invoice_number}</title>
<style>
  @page { margin: 20mm; size: A4; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: white; }
  .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
  .company-name { font-size: 22px; font-weight: bold; color: #0f172a; }
  .label { font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
  .invoice-title { font-size: 32px; font-weight: bold; color: #2563eb; text-align: right; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
  thead th { border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; font-size: 12px; color: #64748b; text-transform: uppercase; }
  .totals td { padding: 6px 0; font-size: 14px; }
  .total-row td { font-weight: bold; font-size: 16px; border-top: 2px solid #e2e8f0; padding-top: 10px; }
</style>
</head>
<body>
<div class="header">
  <div>
    <div class="company-name">${company?.name ?? ''}</div>
    <div style="margin-top:8px;font-size:13px;color:#64748b;line-height:1.6;">
      ${company?.address ?? ''}<br>
      ${company?.postal_code ?? ''} ${company?.city ?? ''}<br>
      ${company?.vat_number ? `BTW: ${company.vat_number}<br>` : ''}
      ${company?.iban ? `IBAN: ${company.iban}` : ''}
    </div>
  </div>
  <div style="text-align:right;">
    <div class="invoice-title">FACTUUR</div>
    <div style="margin-top:12px;font-size:13px;color:#64748b;line-height:1.8;">
      <strong>Nr:</strong> ${factuur.invoice_number}<br>
      <strong>Datum:</strong> ${fmtDate(factuur.issue_date)}<br>
      <strong>Vervaldatum:</strong> ${fmtDate(factuur.due_date)}
    </div>
  </div>
</div>

<div style="margin-bottom:30px;">
  <div class="label">Factuur aan</div>
  <div style="font-size:14px;font-weight:600;">${client?.name ?? ''}</div>
  <div style="font-size:13px;color:#64748b;line-height:1.6;margin-top:4px;">
    ${client?.address ?? ''}<br>
    ${client?.postal_code ?? ''} ${client?.city ?? ''}<br>
    ${client?.vat_number ? `BTW: ${client.vat_number}` : ''}
  </div>
</div>

<table>
  <thead>
    <tr>
      <th style="text-align:left;">Omschrijving</th>
      <th style="text-align:right;">Bedrag</th>
      <th style="text-align:right;">BTW</th>
      <th style="text-align:right;">Totaal</th>
    </tr>
  </thead>
  <tbody>${rows}</tbody>
</table>

<table class="totals" style="width:260px;margin-left:auto;">
  <tr><td style="color:#64748b;">Subtotaal</td><td style="text-align:right;">${fmt(factuur.subtotal)}</td></tr>
  <tr><td style="color:#64748b;">BTW</td><td style="text-align:right;">${fmt(factuur.vat_amount)}</td></tr>
  <tr class="total-row"><td>Totaal incl. BTW</td><td style="text-align:right;">${fmt(factuur.total)}</td></tr>
</table>

${factuur.notes ? `<div style="margin-top:40px;border-top:1px solid #e2e8f0;padding-top:20px;font-size:13px;color:#64748b;">${factuur.notes}</div>` : ''}
</body>
</html>`
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const supabase = await createClient()
  const [{ data: factuur }, { data: items }, { data: company }] = await Promise.all([
    supabase.from('invoices').select('*, clients(*)').eq('id', id).single(),
    supabase.from('invoice_items').select('*').eq('invoice_id', id),
    supabase.from('companies').select('*').single(),
  ])

  if (!factuur) return NextResponse.json({ error: 'not found' }, { status: 404 })

  const html = generateInvoiceHtml(factuur, items ?? [], company, (factuur as any).clients)

  return new NextResponse(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': `attachment; filename="${(factuur as any).invoice_number}.html"`,
    },
  })
}
