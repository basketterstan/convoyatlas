import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Terms of Service — ConvoyAtlas',
  description: 'Terms and conditions for using the ConvoyAtlas transport management platform.',
}

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-100 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link href="/" className="font-bold text-slate-900 text-lg">ConvoyAtlas</Link>
          <Link href="/" className="text-sm text-slate-500 hover:text-slate-700">← Back to home</Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Terms of Service</h1>
        <p className="text-sm text-slate-400 mb-10">Last updated: December 2026</p>

        <div className="space-y-8 text-slate-700 text-[15px] leading-relaxed">

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">1. Acceptance of terms</h2>
            <p>By registering for or using ConvoyAtlas (&quot;the Service&quot;), you agree to be bound by these Terms of Service (&quot;Terms&quot;). If you do not agree to these Terms, do not use the Service. These Terms constitute a binding agreement between you (&quot;Customer&quot;) and ConvoyAtlas, operated by Stan Daenen, Belgium (&quot;ConvoyAtlas&quot;, &quot;we&quot;, &quot;us&quot;).</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">2. Description of service</h2>
            <p>ConvoyAtlas is a cloud-based transport management platform that provides trip planning, live driver tracking, invoicing, fleet management, and related tools for transport companies. The Service is provided as software-as-a-service (SaaS) accessible via web browser and mobile application.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">3. Subscription and payment</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>ConvoyAtlas is offered at <strong>€79 per month</strong> (excl. VAT) for the standard plan.</li>
              <li>Subscriptions are billed monthly in advance. Payment is due on the same date each month.</li>
              <li>Prices are exclusive of applicable VAT. Belgian companies will be charged Belgian VAT (21%) unless a valid intra-EU VAT number is provided.</li>
              <li>We reserve the right to change pricing with 30 days&apos; written notice. Continued use after the effective date constitutes acceptance.</li>
              <li>In case of non-payment, we may suspend access to the Service until payment is received.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">4. Free trial</h2>
            <p>We may offer a free trial period at our discretion. At the end of the trial period, the Service will automatically continue as a paid subscription unless you cancel before the trial ends.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">5. Cancellation and termination</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>You may cancel your subscription at any time by contacting <a href="mailto:support@convoyatlas.com" className="text-blue-600 underline">support@convoyatlas.com</a>.</li>
              <li>Cancellation takes effect at the end of the current billing period. No partial refunds are issued.</li>
              <li>We may terminate or suspend your account immediately if you violate these Terms, engage in fraudulent activity, or fail to pay after a grace period of 14 days.</li>
              <li>Upon termination, you may request an export of your data within 30 days. After that period, data may be permanently deleted.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">6. Your data and intellectual property</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>You retain ownership of all data you enter into ConvoyAtlas (trip data, client data, invoices, etc.).</li>
              <li>You grant ConvoyAtlas a limited license to process your data solely to provide the Service.</li>
              <li>ConvoyAtlas retains all intellectual property rights to the platform, software, and related materials.</li>
              <li>You may not reverse engineer, copy, or distribute any part of the ConvoyAtlas platform.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">7. Acceptable use</h2>
            <p className="mb-2">You agree not to:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Use the Service for unlawful purposes.</li>
              <li>Upload malicious code or attempt to compromise the security of the platform.</li>
              <li>Share your account credentials with third parties outside your organization.</li>
              <li>Use the Service to process data of individuals without a legal basis under GDPR.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">8. Availability and service levels</h2>
            <p>We aim to provide a reliable service but do not guarantee 100% uptime. The Service is provided &quot;as is&quot; and &quot;as available.&quot; We may perform scheduled maintenance with reasonable prior notice. We are not liable for downtime caused by third-party infrastructure (Firebase, Resend, etc.).</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">9. Limitation of liability</h2>
            <p>To the maximum extent permitted by applicable law, ConvoyAtlas shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of revenue, loss of data, or business interruption, arising from your use of or inability to use the Service. Our total liability to you shall not exceed the amount you paid in the 3 months preceding the claim.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">10. Data processing</h2>
            <p>By using ConvoyAtlas, you acknowledge that we process personal data as described in our <Link href="/privacy" className="text-blue-600 underline">Privacy Policy</Link>. For customers processing personal data of EU residents, the Privacy Policy constitutes our Data Processing Agreement (DPA) under GDPR Article 28.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">11. Governing law and disputes</h2>
            <p>These Terms are governed by Belgian law. Any disputes shall be submitted exclusively to the competent courts of Belgium. If any provision of these Terms is found to be unenforceable, the remaining provisions continue in full force.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">12. Changes to these terms</h2>
            <p>We may update these Terms at any time. We will provide at least 14 days&apos; notice of material changes via email or in-app notification. Continued use of the Service after the effective date constitutes acceptance of the updated Terms.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">13. Contact</h2>
            <p>For questions about these Terms: <a href="mailto:support@convoyatlas.com" className="text-blue-600 underline">support@convoyatlas.com</a></p>
          </section>

        </div>
      </main>

      <footer className="border-t border-slate-100 py-6 px-6 mt-10">
        <div className="max-w-3xl mx-auto flex gap-4 text-sm text-slate-400">
          <Link href="/" className="hover:text-slate-700">Home</Link>
          <Link href="/terms" className="hover:text-slate-700">Terms of Service</Link>
          <Link href="/privacy" className="hover:text-slate-700">Privacy Policy</Link>
        </div>
      </footer>
    </div>
  )
}
