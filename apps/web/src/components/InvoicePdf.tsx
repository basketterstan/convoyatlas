'use client'

import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer'

const styles = StyleSheet.create({
  page: { fontFamily: 'Helvetica', fontSize: 10, padding: 48, color: '#0f172a' },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 36 },
  logo: { width: 64, height: 64, objectFit: 'contain', marginBottom: 8 },
  senderName: { fontSize: 16, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
  senderSmall: { fontSize: 9, color: '#64748b', marginTop: 2 },
  invoiceTitle: { fontSize: 28, fontFamily: 'Helvetica-Bold', color: '#2563eb', textAlign: 'right', marginBottom: 8 },
  metaRow: { fontSize: 9, color: '#64748b', textAlign: 'right', marginTop: 2 },
  metaVal: { color: '#0f172a', fontFamily: 'Helvetica-Bold' },
  section: { marginBottom: 20 },
  sectionLabel: { fontSize: 8, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 },
  clientName: { fontFamily: 'Helvetica-Bold', fontSize: 11 },
  clientLine: { fontSize: 9, color: '#475569', marginTop: 2 },
  tableHeader: { flexDirection: 'row', borderBottom: '2px solid #e2e8f0', paddingBottom: 6, marginBottom: 4 },
  tableHeaderCell: { fontSize: 9, fontFamily: 'Helvetica-Bold', color: '#64748b', textTransform: 'uppercase' },
  tableRow: { flexDirection: 'row', borderBottom: '1px solid #f1f5f9', paddingVertical: 7 },
  cellDesc: { flex: 1, fontSize: 10, color: '#334155' },
  cellAmt: { width: 80, fontSize: 10, textAlign: 'right' },
  cellVat: { width: 50, fontSize: 10, textAlign: 'right', color: '#64748b' },
  cellTotal: { width: 80, fontSize: 10, textAlign: 'right', fontFamily: 'Helvetica-Bold' },
  totalsContainer: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
  totalsBox: { width: 220 },
  totalsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, fontSize: 10, color: '#64748b' },
  totalsGrandRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8, marginTop: 4, borderTop: '2px solid #e2e8f0', fontSize: 13, fontFamily: 'Helvetica-Bold', color: '#0f172a' },
  paymentSection: { marginTop: 28, paddingTop: 16, borderTop: '1px solid #e2e8f0' },
  paymentLabel: { fontSize: 8, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  paymentLine: { fontSize: 9, color: '#475569', marginTop: 3 },
  paymentVal: { fontFamily: 'Helvetica-Bold', color: '#0f172a' },
  notesSection: { marginTop: 20, paddingTop: 12, borderTop: '1px solid #f1f5f9' },
})

function fmt(n: number) {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n ?? 0)
}
function fmtD(d: any) {
  const dt = d?.toDate ? d.toDate() : d ? new Date(d) : null
  return dt ? new Intl.DateTimeFormat('nl-NL').format(dt) : '—'
}
function ogm(invoiceNumber: string) {
  const digits = invoiceNumber.replace(/\D/g, '').padStart(10, '0').slice(-10)
  const num = BigInt(digits)
  let mod = Number(num % 97n)
  if (mod === 0) mod = 97
  return `+++${digits.slice(0,3)}/${digits.slice(3,7)}/${digits.slice(7)}${String(mod).padStart(2,'0')}+++`
}

interface Props {
  factuur: any
  items: any[]
  client: any
  company: any
  lang?: string
}

export function InvoicePdf({ factuur, items, client, company, lang = 'nl' }: Props) {
  const isNl = lang === 'nl'
  return (
    <Document>
      <Page size="A4" style={styles.page}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            {company?.logoUrl && <Image style={styles.logo} src={company.logoUrl} />}
            <Text style={styles.senderName}>{company?.name ?? ''}</Text>
            {company?.address && <Text style={styles.senderSmall}>{company.address}</Text>}
            {(company?.postalCode || company?.city) && <Text style={styles.senderSmall}>{[company.postalCode, company.city].filter(Boolean).join(' ')}</Text>}
            {company?.vatNumber && <Text style={styles.senderSmall}>BTW: {company.vatNumber}</Text>}
            {company?.iban && <Text style={styles.senderSmall}>IBAN: {company.iban}</Text>}
            {company?.email && <Text style={styles.senderSmall}>{company.email}</Text>}
          </View>
          <View>
            <Text style={styles.invoiceTitle}>{isNl ? 'FACTUUR' : 'INVOICE'}</Text>
            <Text style={styles.metaRow}>{isNl ? 'Nr' : 'No'}: <Text style={styles.metaVal}>{factuur.invoiceNumber}</Text></Text>
            <Text style={styles.metaRow}>{isNl ? 'Datum' : 'Date'}: <Text style={styles.metaVal}>{fmtD(factuur.issueDate)}</Text></Text>
            <Text style={styles.metaRow}>{isNl ? 'Vervalt' : 'Due'}: <Text style={styles.metaVal}>{fmtD(factuur.dueDate)}</Text></Text>
          </View>
        </View>

        {/* Bill to */}
        {client && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>{isNl ? 'Factuur aan' : 'Bill to'}</Text>
            <Text style={styles.clientName}>{client.name}</Text>
            {client.address && <Text style={styles.clientLine}>{client.address}</Text>}
            {(client.postalCode || client.city) && <Text style={styles.clientLine}>{[client.postalCode, client.city].filter(Boolean).join(' ')}</Text>}
            {client.vatNumber && <Text style={styles.clientLine}>BTW: {client.vatNumber}</Text>}
          </View>
        )}

        {/* Line items */}
        <View style={styles.tableHeader}>
          <Text style={[styles.tableHeaderCell, styles.cellDesc]}>{isNl ? 'Omschrijving' : 'Description'}</Text>
          <Text style={[styles.tableHeaderCell, styles.cellAmt]}>{isNl ? 'Bedrag' : 'Amount'}</Text>
          <Text style={[styles.tableHeaderCell, styles.cellVat]}>BTW</Text>
          <Text style={[styles.tableHeaderCell, styles.cellTotal]}>Totaal</Text>
        </View>
        {items.map((item, i) => (
          <View key={i} style={styles.tableRow}>
            <Text style={styles.cellDesc}>{item.description}</Text>
            <Text style={styles.cellAmt}>{fmt(item.unitPrice)}</Text>
            <Text style={styles.cellVat}>{item.vatRate}%</Text>
            <Text style={styles.cellTotal}>{fmt(item.total)}</Text>
          </View>
        ))}

        {/* Totals */}
        <View style={styles.totalsContainer}>
          <View style={styles.totalsBox}>
            <View style={styles.totalsRow}>
              <Text>{isNl ? 'Subtotaal' : 'Subtotal'}</Text>
              <Text>{fmt(factuur.subtotal)}</Text>
            </View>
            <View style={styles.totalsRow}>
              <Text>BTW</Text>
              <Text>{fmt(factuur.vatAmount)}</Text>
            </View>
            <View style={styles.totalsGrandRow}>
              <Text>Totaal</Text>
              <Text>{fmt(factuur.total)}</Text>
            </View>
          </View>
        </View>

        {/* Payment info */}
        <View style={styles.paymentSection}>
          <Text style={styles.paymentLabel}>{isNl ? 'Betalingsinformatie' : 'Payment information'}</Text>
          {company?.iban && <Text style={styles.paymentLine}>IBAN: <Text style={styles.paymentVal}>{company.iban}</Text></Text>}
          <Text style={styles.paymentLine}>{isNl ? 'Gestructureerde mededeling' : 'Reference'}: <Text style={styles.paymentVal}>{ogm(factuur.invoiceNumber ?? '')}</Text></Text>
          {factuur.dueDate && <Text style={styles.paymentLine}>{isNl ? 'Gelieve te betalen voor' : 'Please pay before'} {fmtD(factuur.dueDate)}.</Text>}
        </View>

        {/* Notes */}
        {factuur.notes && (
          <View style={styles.notesSection}>
            <Text style={styles.sectionLabel}>{isNl ? 'Opmerkingen' : 'Notes'}</Text>
            <Text style={{ fontSize: 9, color: '#475569', marginTop: 2 }}>{factuur.notes}</Text>
          </View>
        )}
      </Page>
    </Document>
  )
}
