import { onDocumentCreated, onDocumentUpdated, FirestoreEvent, QueryDocumentSnapshot, Change } from 'firebase-functions/v2/firestore'
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https'
import { defineSecret } from 'firebase-functions/params'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp as AdminTimestamp } from 'firebase-admin/firestore'
import { Resend } from 'resend'
import * as https from 'https'
import Stripe from 'stripe'

initializeApp()

const resendApiKey = defineSecret('RESEND_API_KEY')
const storecoveApiKey = defineSecret('STORECOVE_API_KEY')
const storecoveLegalEntityId = defineSecret('STORECOVE_LEGAL_ENTITY_ID')
const stripeSecretKey = defineSecret('STRIPE_SECRET_KEY')
const stripeWebhookSecret = defineSecret('STRIPE_WEBHOOK_SECRET')
const stripeConnectWebhookSecret = defineSecret('STRIPE_CONNECT_WEBHOOK_SECRET')
const stripePriceId = defineSecret('STRIPE_PRICE_ID')
const stripeTruckPriceId = defineSecret('STRIPE_TRUCK_PRICE_ID')

// ─── Contact form — send notification emails ──────────────────────────────────

export const sendContactForm = onCall(
  {
    secrets: [resendApiKey],
    region: 'europe-west1',
  },
  async (request) => {
    const { name, email, message } = request.data as { name: string; email: string; message: string }
    if (!name || !email || !message) throw new HttpsError('invalid-argument', 'Missing fields')

    const resend = new Resend(resendApiKey.value())

    await resend.emails.send({
      from: 'ConvoyAtlas <noreply@convoyatlas.com>',
      to: ['daenen.stan@gmail.com', 'stan@convoyatlas.com'],
      replyTo: email,
      subject: `New demo request — ${name}`,
      html: `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:560px;padding:32px;background:#f8fafc;border-radius:12px;">
  <div style="background:#1e293b;border-radius:10px;padding:20px 24px;margin-bottom:24px;">
    <span style="color:white;font-size:18px;font-weight:800;">&#x1F69B; ConvoyAtlas — New Demo Request</span>
  </div>
  <table style="width:100%;font-size:14px;color:#374151;">
    <tr><td style="padding:6px 0;font-weight:600;width:100px;">Name</td><td style="padding:6px 0;">${name}</td></tr>
    <tr><td style="padding:6px 0;font-weight:600;">Email</td><td style="padding:6px 0;"><a href="mailto:${email}" style="color:#2563eb;">${email}</a></td></tr>
    <tr><td style="padding:6px 0;font-weight:600;vertical-align:top;">Message</td><td style="padding:6px 0;white-space:pre-wrap;">${message}</td></tr>
  </table>
  <div style="margin-top:24px;">
    <a href="mailto:${email}" style="display:inline-block;background:#2563eb;color:white;text-decoration:none;font-size:14px;font-weight:700;padding:12px 24px;border-radius:8px;">Reply to ${name}</a>
  </div>
</div>
      `.trim(),
    })

    console.log(`Contact form notification sent for ${name} (${email})`)
    return { success: true }
  }
)

export const sendDriverInvite = onDocumentCreated(
  {
    document: 'invitations/{email}',
    secrets: [resendApiKey],
    region: 'europe-west1',
  },
  async (event: FirestoreEvent<QueryDocumentSnapshot | undefined, { email: string }>) => {
    const email = event.params.email
    const data = event.data?.data()
    if (!data?.companyId) return

    const db = getFirestore()
    const companySnap = await db.doc(`companies/${data.companyId}`).get()
    const companyName = companySnap.data()?.name ?? 'ConvoyAtlas'

    const resend = new Resend(resendApiKey.value())
    const link = `https://convoyatlas.com/register?invite=${encodeURIComponent(email)}`

    await resend.emails.send({
      from: 'ConvoyAtlas <noreply@convoyatlas.com>',
      to: email,
      subject: `You've been invited by ${companyName} — ConvoyAtlas`,
      html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f8fafc; margin: 0; padding: 40px 20px;">
  <div style="max-width: 480px; margin: 0 auto; background: white; border-radius: 16px; padding: 40px; box-shadow: 0 1px 8px rgba(0,0,0,0.08);">
    <div style="text-align: center; margin-bottom: 32px;">
      <div style="display: inline-block; background: #2563eb; border-radius: 12px; padding: 12px 20px; margin-bottom: 16px;">
        <span style="color: white; font-size: 20px; font-weight: 800;">🚛 ConvoyAtlas</span>
      </div>
      <h1 style="margin: 0; font-size: 22px; color: #0f172a;">You've been invited!</h1>
    </div>

    <p style="color: #475569; font-size: 15px; line-height: 1.6; margin-bottom: 8px;">
      <strong>${companyName}</strong> has invited you to join ConvoyAtlas as a driver.
    </p>
    <p style="color: #475569; font-size: 15px; line-height: 1.6; margin-bottom: 32px;">
      Click the button below to create your account. You'll set your own password.
    </p>

    <div style="text-align: center; margin-bottom: 32px;">
      <a href="${link}" style="display: inline-block; background: #2563eb; color: white; text-decoration: none; font-size: 16px; font-weight: 700; padding: 14px 32px; border-radius: 10px;">
        Create account
      </a>
    </div>

    <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
      Or copy this link: <a href="${link}" style="color: #2563eb;">${link}</a>
    </p>

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">
    <p style="color: #94a3b8; font-size: 11px; text-align: center; margin: 0;">
      ConvoyAtlas &middot; Trip tracking &amp; invoicing for truck drivers
    </p>
  </div>
</body>
</html>
      `.trim(),
    })

    console.log(`Invitation email sent to ${email} for company ${companyName}`)
  }
)

// ─── Send invoice email when status changes to 'sent' ────────────────────────

export const sendInvoiceEmail = onDocumentUpdated(
  {
    document: 'companies/{companyId}/invoices/{invoiceId}',
    secrets: [resendApiKey],
    region: 'europe-west1',
  },
  async (event: FirestoreEvent<Change<QueryDocumentSnapshot> | undefined, { companyId: string; invoiceId: string }>) => {
    const before = event.data?.before.data()
    const after = event.data?.after.data()

    // Only trigger when status changes TO 'sent'
    if (!after || before?.status === 'sent' || after.status !== 'sent') return

    const { companyId, invoiceId } = event.params
    const db = getFirestore()

    const [companySnap, itemsSnap] = await Promise.all([
      db.doc(`companies/${companyId}`).get(),
      db.collection(`companies/${companyId}/invoices/${invoiceId}/items`).get(),
    ])

    const company = companySnap.data()
    const clientSnap = after.clientId ? await db.doc(`companies/${companyId}/clients/${after.clientId}`).get() : null
    const client = clientSnap?.data()
    const clientEmail = client?.email

    if (!clientEmail) {
      console.log(`No client email for invoice ${invoiceId}, skipping`)
      return
    }

    const items = itemsSnap.docs.map(d => d.data())
    const issueDate = after.issueDate?.toDate ? after.issueDate.toDate() : new Date()
    const dueDate = after.dueDate?.toDate ? after.dueDate.toDate() : null
    const fmtDate = (d: Date) => d.toLocaleDateString('nl-BE', { day: '2-digit', month: '2-digit', year: 'numeric' })
    const fmtEur = (n: number) => `€ ${Number(n).toFixed(2).replace('.', ',')}`

    const itemRows = items.map(item => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#374151;font-size:14px;">${item.description ?? ''}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#374151;font-size:14px;text-align:right;">${fmtEur(item.unitPrice ?? 0)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#374151;font-size:14px;text-align:right;">${item.vatRate ?? 21}%</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;color:#374151;font-size:14px;text-align:right;">${fmtEur(item.total ?? 0)}</td>
      </tr>`).join('')

    const resend = new Resend(resendApiKey.value())

    await resend.emails.send({
      from: `${company?.name ?? 'ConvoyAtlas'} <noreply@convoyatlas.com>`,
      to: clientEmail,
      subject: `Factuur ${after.invoiceNumber} — ${company?.name ?? 'ConvoyAtlas'}`,
      html: `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f8fafc;margin:0;padding:40px 20px;">
<div style="max-width:600px;margin:0 auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 1px 8px rgba(0,0,0,0.08);">
  <div style="background:#1e293b;padding:32px 40px;">
    <table style="width:100%;"><tr>
      <td><div style="color:white;font-size:22px;font-weight:800;">&#x1F69B; ${company?.name ?? 'ConvoyAtlas'}</div>${company?.vatNumber ? `<div style="color:#94a3b8;font-size:12px;margin-top:4px;">BTW: ${company.vatNumber}</div>` : ''}</td>
      <td style="text-align:right;"><div style="color:#60a5fa;font-size:13px;font-weight:600;text-transform:uppercase;">Factuur</div><div style="color:white;font-size:20px;font-weight:700;">${after.invoiceNumber}</div></td>
    </tr></table>
  </div>
  <div style="padding:20px 40px;background:#f8fafc;border-bottom:1px solid #e2e8f0;">
    <table style="width:100%;"><tr>
      <td style="font-size:11px;color:#94a3b8;text-transform:uppercase;font-weight:600;padding-right:32px;">Datum<br><span style="font-size:14px;color:#374151;font-weight:500;text-transform:none;">${fmtDate(issueDate)}</span></td>
      ${dueDate ? `<td style="font-size:11px;color:#94a3b8;text-transform:uppercase;font-weight:600;padding-right:32px;">Vervaldatum<br><span style="font-size:14px;color:#374151;font-weight:500;text-transform:none;">${fmtDate(dueDate)}</span></td>` : ''}
      <td style="font-size:11px;color:#94a3b8;text-transform:uppercase;font-weight:600;">Klant<br><span style="font-size:14px;color:#374151;font-weight:500;text-transform:none;">${after.clientName ?? client?.name ?? ''}</span></td>
    </tr></table>
  </div>
  <div style="padding:32px 40px;">
    <table style="width:100%;border-collapse:collapse;">
      <thead><tr style="background:#f8fafc;">
        <th style="padding:10px 12px;text-align:left;font-size:12px;color:#94a3b8;font-weight:600;text-transform:uppercase;border-bottom:2px solid #e2e8f0;">Omschrijving</th>
        <th style="padding:10px 12px;text-align:right;font-size:12px;color:#94a3b8;font-weight:600;text-transform:uppercase;border-bottom:2px solid #e2e8f0;">Prijs</th>
        <th style="padding:10px 12px;text-align:right;font-size:12px;color:#94a3b8;font-weight:600;text-transform:uppercase;border-bottom:2px solid #e2e8f0;">BTW</th>
        <th style="padding:10px 12px;text-align:right;font-size:12px;color:#94a3b8;font-weight:600;text-transform:uppercase;border-bottom:2px solid #e2e8f0;">Totaal</th>
      </tr></thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div style="margin-top:20px;border-top:2px solid #e2e8f0;padding-top:16px;text-align:right;">
      <div style="margin-bottom:6px;color:#94a3b8;font-size:14px;">Subtotaal &nbsp;&nbsp; <strong style="color:#374151;">${fmtEur(after.subtotal ?? 0)}</strong></div>
      <div style="margin-bottom:6px;color:#94a3b8;font-size:14px;">BTW &nbsp;&nbsp; <strong style="color:#374151;">${fmtEur(after.vatAmount ?? 0)}</strong></div>
      <div style="border-top:1px solid #e2e8f0;padding-top:8px;color:#0f172a;font-size:18px;font-weight:700;">Totaal &nbsp;&nbsp; ${fmtEur(after.total ?? 0)}</div>
    </div>
    ${company?.iban ? `<div style="margin-top:24px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:16px 20px;">
      <div style="font-size:12px;color:#1d4ed8;font-weight:600;text-transform:uppercase;margin-bottom:8px;">Betaalgegevens</div>
      <div style="font-size:14px;color:#1e3a5f;">IBAN: <strong>${company.iban}</strong></div>
      ${company?.bic ? `<div style="font-size:14px;color:#1e3a5f;margin-top:2px;">BIC: <strong>${company.bic}</strong></div>` : ''}
    </div>` : ''}
  </div>
  <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 40px;text-align:center;">
    <p style="color:#94a3b8;font-size:11px;margin:0;">Verstuurd via ConvoyAtlas &middot; <a href="https://convoyatlas.com" style="color:#2563eb;">convoyatlas.com</a></p>
  </div>
</div>
</body></html>`.trim(),
    })

    console.log(`Invoice email sent for ${after.invoiceNumber} to ${clientEmail}`)
  }
)

// ─── Send invoice via Peppol network (Storecove) ──────────────────────────────

function storecovePost(path: string, apiKey: string, body: object): Promise<{ status: number; data: string }> {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body)
    const req = https.request({
      hostname: 'api.storecove.com',
      port: 443,
      path,
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    }, res => {
      let data = ''
      res.on('data', chunk => { data += chunk })
      res.on('end', () => resolve({ status: res.statusCode ?? 0, data }))
    })
    req.on('error', reject)
    req.write(payload)
    req.end()
  })
}

export const sendPeppolInvoice = onCall(
  {
    secrets: [storecoveApiKey, storecoveLegalEntityId],
    region: 'europe-west1',
  },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Login required')

    const { companyId, invoiceId } = request.data as { companyId: string; invoiceId: string }
    if (!companyId || !invoiceId) throw new HttpsError('invalid-argument', 'companyId and invoiceId required')

    const db = getFirestore()
    const [invSnap, compSnap, itemsSnap] = await Promise.all([
      db.doc(`companies/${companyId}/invoices/${invoiceId}`).get(),
      db.doc(`companies/${companyId}`).get(),
      db.collection(`companies/${companyId}/invoices/${invoiceId}/items`).get(),
    ])

    if (!invSnap.exists) throw new HttpsError('not-found', 'Invoice not found')
    const inv = invSnap.data()!
    const company = compSnap.data()!

    const clientSnap = inv.clientId ? await db.doc(`companies/${companyId}/clients/${inv.clientId}`).get() : null
    const client = clientSnap?.data()

    if (!client?.peppolId) throw new HttpsError('failed-precondition', 'Client has no Peppol ID')

    const items = itemsSnap.docs.map(d => d.data())
    const issueDate = inv.issueDate?.toDate ? inv.issueDate.toDate() : new Date()
    const dueDate = inv.dueDate?.toDate ? inv.dueDate.toDate() : new Date()
    const fmtDate = (d: Date) => d.toISOString().slice(0, 10)

    const [receiverScheme, receiverIdentifier] = (client.peppolId as string).split(':')

    const documentLines = items.map((item, i) => ({
      line_id: String(i + 1),
      description: item.description ?? '',
      amount_excluding_tax: parseFloat((item.unitPrice ?? 0).toFixed(2)),
      tax: {
        country: 'BE',
        percentage: item.vatRate ?? 21,
        amount: parseFloat(((item.unitPrice ?? 0) * ((item.vatRate ?? 21) / 100)).toFixed(2)),
        categ: 'S',
      },
    }))

    const body = {
      legal_entity_id: parseInt(storecoveLegalEntityId.value(), 10),
      idempotency_guid: `${invoiceId}-${Date.now()}`,
      receiver_peppol_identifiers: [{ superscheme: 'iso6523-acv', scheme: receiverScheme, identifier: receiverIdentifier }],
      document: {
        document_type: 'invoice',
        invoice: {
          invoice_number: inv.invoiceNumber,
          issue_date: fmtDate(issueDate),
          due_date: fmtDate(dueDate),
          currency: 'EUR',
          amount_including_tax: parseFloat((inv.total ?? 0).toFixed(2)),
          tax_subtotals: [{ tax_amount: parseFloat((inv.vatAmount ?? 0).toFixed(2)), taxable_amount: parseFloat((inv.subtotal ?? 0).toFixed(2)), category: 'S', percentage: items[0]?.vatRate ?? 21 }],
          accounting_supplier_party: {
            party: {
              companyID: company.vatNumber?.replace(/[^0-9]/g, '') ?? '',
              registration_name: company.name ?? '',
              address: { street1: company.address ?? '', city: company.city ?? '', zip: company.postalCode ?? '', country: 'BE' },
            },
          },
          accounting_customer_party: {
            party: {
              companyID: client.vatNumber?.replace(/[^0-9]/g, '') ?? '',
              registration_name: client.name ?? '',
              address: { street1: client.address ?? '', city: client.city ?? '', zip: client.postalCode ?? '', country: 'BE' },
            },
          },
          invoice_lines: documentLines,
        },
      },
    }

    const result = await storecovePost('/api/v2/document_submissions', storecoveApiKey.value(), body)
    console.log(`Storecove response ${result.status}: ${result.data}`)

    if (result.status < 200 || result.status >= 300) {
      throw new HttpsError('internal', `Storecove error ${result.status}: ${result.data}`)
    }

    return { success: true }
  }
)

// ─── Stripe: Create Checkout Session (subscription) ──────────────────────────

export const createCheckoutSession = onCall(
  { secrets: [stripeSecretKey, stripePriceId, stripeTruckPriceId], region: 'europe-west1' },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Login required')
    const { companyId, returnUrl } = request.data as { companyId: string; returnUrl: string }
    if (!companyId) throw new HttpsError('invalid-argument', 'companyId required')

    const stripe = new Stripe(stripeSecretKey.value())
    const db = getFirestore()
    const compSnap = await db.doc(`companies/${companyId}`).get()
    const company = compSnap.data()!

    let customerId: string = company.stripeCustomerId ?? ''
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: company.email ?? request.auth.token.email ?? '',
        name: company.name ?? '',
        metadata: { companyId },
      })
      customerId = customer.id
      await db.doc(`companies/${companyId}`).update({ stripeCustomerId: customerId })
    }

    // Count fleet vehicles for per-truck add-on pricing
    const vehiclesSnap = await db.collection(`companies/${companyId}/vehicles`).get()
    const truckCount = vehiclesSnap.size

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
      { price: stripePriceId.value(), quantity: 1 },
    ]
    if (truckCount > 0 && stripeTruckPriceId.value() !== 'PLACEHOLDER') {
      lineItems.push({ price: stripeTruckPriceId.value(), quantity: truckCount })
    }

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: lineItems,
      success_url: `${returnUrl}?stripe=success`,
      cancel_url: `${returnUrl}?stripe=cancel`,
      allow_promotion_codes: true,
      billing_address_collection: 'required',
      tax_id_collection: { enabled: true },
      automatic_tax: { enabled: true },
      metadata: { companyId },
    })

    return { url: session.url }
  }
)

// ─── Stripe: Create Customer Portal Session ───────────────────────────────────

export const stripeCustomerPortal = onCall(
  { secrets: [stripeSecretKey], region: 'europe-west1' },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Login required')
    const { companyId, returnUrl } = request.data as { companyId: string; returnUrl: string }

    const stripe = new Stripe(stripeSecretKey.value())
    const db = getFirestore()
    const compSnap = await db.doc(`companies/${companyId}`).get()
    const customerId = compSnap.data()?.stripeCustomerId
    if (!customerId) throw new HttpsError('not-found', 'No Stripe customer found')

    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    })
    return { url: session.url }
  }
)

// ─── Stripe: Subscription webhook ────────────────────────────────────────────

export const stripeWebhook = onRequest(
  { secrets: [stripeSecretKey, stripeWebhookSecret], region: 'europe-west1' },
  async (req, res) => {
    const stripe = new Stripe(stripeSecretKey.value())
    const sig = req.headers['stripe-signature'] as string
    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(req.rawBody, sig, stripeWebhookSecret.value())
    } catch (err: any) {
      console.error('Webhook signature failed:', err.message)
      res.status(400).send(`Webhook Error: ${err.message}`)
      return
    }

    const db = getFirestore()

    const getCompanyByCustomerId = async (customerId: string) => {
      const snap = await db.collection('companies').where('stripeCustomerId', '==', customerId).limit(1).get()
      return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() }
    }

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        if (session.mode !== 'subscription') break
        const companyId = session.metadata?.companyId
        if (!companyId) break
        const sub = await stripe.subscriptions.retrieve(session.subscription as string)
        await db.doc(`companies/${companyId}`).update({
          'subscription.status': sub.status,
          'subscription.subscriptionId': sub.id,
          'subscription.priceId': sub.items.data[0].price.id,
          'subscription.currentPeriodEnd': AdminTimestamp.fromMillis((sub as any).current_period_end * 1000),
          'subscription.cancelAtPeriodEnd': sub.cancel_at_period_end,
        })
        break
      }
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription
        const company = await getCompanyByCustomerId(sub.customer as string)
        if (!company) break
        await db.doc(`companies/${company.id}`).update({
          'subscription.status': sub.status,
          'subscription.currentPeriodEnd': AdminTimestamp.fromMillis((sub as any).current_period_end * 1000),
          'subscription.cancelAtPeriodEnd': sub.cancel_at_period_end,
        })
        break
      }
      case 'invoice.payment_failed': {
        const inv = event.data.object as Stripe.Invoice
        const company = await getCompanyByCustomerId(inv.customer as string)
        if (!company) break
        await db.doc(`companies/${company.id}`).update({ 'subscription.status': 'past_due' })
        break
      }
    }

    res.json({ received: true })
  }
)

// ─── Stripe Connect: Create onboarding link ───────────────────────────────────

export const createConnectOnboarding = onCall(
  { secrets: [stripeSecretKey], region: 'europe-west1' },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Login required')
    const { companyId, returnUrl } = request.data as { companyId: string; returnUrl: string }

    const stripe = new Stripe(stripeSecretKey.value())
    const db = getFirestore()
    const compSnap = await db.doc(`companies/${companyId}`).get()
    const company = compSnap.data()!

    let accountId: string = company.stripeConnectAccountId ?? ''
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: 'express',
        country: 'BE',
        email: company.email ?? '',
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        business_profile: { name: company.name ?? '' },
        metadata: { companyId },
      })
      accountId = account.id
      await db.doc(`companies/${companyId}`).update({ stripeConnectAccountId: accountId, stripeConnectOnboarded: false })
    }

    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${returnUrl}?connect=refresh`,
      return_url: `${returnUrl}?connect=success`,
      type: 'account_onboarding',
    })
    return { url: link.url }
  }
)

// ─── Stripe Connect: Create invoice payment link ──────────────────────────────

export const createInvoicePaymentLink = onCall(
  { secrets: [stripeSecretKey], region: 'europe-west1' },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Login required')
    const { companyId, invoiceId } = request.data as { companyId: string; invoiceId: string }

    const stripe = new Stripe(stripeSecretKey.value())
    const db = getFirestore()
    const [compSnap, invSnap, itemsSnap] = await Promise.all([
      db.doc(`companies/${companyId}`).get(),
      db.doc(`companies/${companyId}/invoices/${invoiceId}`).get(),
      db.collection(`companies/${companyId}/invoices/${invoiceId}/items`).get(),
    ])

    const company = compSnap.data()!
    const inv = invSnap.data()!
    const items = itemsSnap.docs.map(d => d.data())
    const connectAccountId = company.stripeConnectAccountId
    if (!connectAccountId) throw new HttpsError('failed-precondition', 'Stripe Connect not set up')

    // Build line items for Stripe
    const lineItems: Stripe.PaymentLinkCreateParams.LineItem[] = []
    for (const item of items) {
      const price = await stripe.prices.create({
        currency: 'eur',
        unit_amount: Math.round((item.unitPrice ?? 0) * 100),
        product_data: { name: item.description ?? 'Service' },
        tax_behavior: 'exclusive',
      }, { stripeAccount: connectAccountId })

      lineItems.push({ price: price.id, quantity: 1 })
    }

    const paymentLink = await stripe.paymentLinks.create({
      line_items: lineItems,
      metadata: { companyId, invoiceId },
      after_completion: { type: 'hosted_confirmation', hosted_confirmation: { custom_message: `Thank you! Invoice ${inv.invoiceNumber} has been paid.` } },
    }, { stripeAccount: connectAccountId })

    await db.doc(`companies/${companyId}/invoices/${invoiceId}`).update({
      stripePaymentUrl: paymentLink.url,
      stripePaymentLinkId: paymentLink.id,
    })

    return { url: paymentLink.url }
  }
)

// ─── Stripe Connect: Webhook (payment completed) ──────────────────────────────

export const stripeConnectWebhook = onRequest(
  { secrets: [stripeSecretKey, stripeConnectWebhookSecret], region: 'europe-west1' },
  async (req, res) => {
    const stripe = new Stripe(stripeSecretKey.value())
    const sig = req.headers['stripe-signature'] as string
    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(req.rawBody, sig, stripeConnectWebhookSecret.value())
    } catch (err: any) {
      res.status(400).send(`Webhook Error: ${err.message}`)
      return
    }

    const db = getFirestore()

    if (event.type === 'checkout.session.completed' || event.type === 'payment_intent.succeeded') {
      const obj = event.data.object as any
      const { companyId, invoiceId } = obj.metadata ?? {}
      if (companyId && invoiceId) {
        await db.doc(`companies/${companyId}/invoices/${invoiceId}`).update({ status: 'paid', paidAt: AdminTimestamp.now() })
        console.log(`Invoice ${invoiceId} marked as paid via Stripe Connect`)
      }
    }

    if (event.type === 'account.updated') {
      const account = event.data.object as Stripe.Account
      if (account.charges_enabled) {
        const snap = await db.collection('companies').where('stripeConnectAccountId', '==', account.id).limit(1).get()
        if (!snap.empty) {
          await snap.docs[0].ref.update({ stripeConnectOnboarded: true })
        }
      }
    }

    res.json({ received: true })
  }
)
