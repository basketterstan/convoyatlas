import { onDocumentCreated, FirestoreEvent, QueryDocumentSnapshot } from 'firebase-functions/v2/firestore'
import { defineSecret } from 'firebase-functions/params'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { Resend } from 'resend'

initializeApp()

// v2
const resendApiKey = defineSecret('RESEND_API_KEY')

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
      subject: `Uitnodiging van ${companyName} — ConvoyAtlas`,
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
      <h1 style="margin: 0; font-size: 22px; color: #0f172a;">U bent uitgenodigd!</h1>
    </div>

    <p style="color: #475569; font-size: 15px; line-height: 1.6; margin-bottom: 8px;">
      <strong>${companyName}</strong> heeft u uitgenodigd om als chauffeur aan de slag te gaan op ConvoyAtlas.
    </p>
    <p style="color: #475569; font-size: 15px; line-height: 1.6; margin-bottom: 32px;">
      Klik op de knop hieronder om uw eigen account aan te maken. U kiest zelf uw wachtwoord.
    </p>

    <div style="text-align: center; margin-bottom: 32px;">
      <a href="${link}" style="display: inline-block; background: #2563eb; color: white; text-decoration: none; font-size: 16px; font-weight: 700; padding: 14px 32px; border-radius: 10px;">
        Account aanmaken
      </a>
    </div>

    <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">
      Of kopieer deze link: <a href="${link}" style="color: #2563eb;">${link}</a>
    </p>

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">
    <p style="color: #94a3b8; font-size: 11px; text-align: center; margin: 0;">
      ConvoyAtlas · Ritregistratie &amp; facturatie voor vrachtwagenchauffeurs
    </p>
  </div>
</body>
</html>
      `.trim(),
    })

    console.log(`Invitation email sent to ${email} for company ${companyName}`)
  }
)
