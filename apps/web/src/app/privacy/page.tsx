import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Privacy Policy — ConvoyAtlas',
  description: 'How ConvoyAtlas collects, uses, and protects your personal data.',
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-100 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link href="/" className="font-bold text-slate-900 text-lg">ConvoyAtlas</Link>
          <Link href="/" className="text-sm text-slate-500 hover:text-slate-700">← Back to home</Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Privacy Policy</h1>
        <p className="text-sm text-slate-400 mb-10">Last updated: December 2026</p>

        <div className="prose prose-slate max-w-none space-y-8 text-slate-700 text-[15px] leading-relaxed">

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">1. Who we are</h2>
            <p>ConvoyAtlas is a transport management SaaS platform operated by Stan Daenen, based in Belgium. We can be reached at <a href="mailto:privacy@convoyatlas.com" className="text-blue-600 underline">privacy@convoyatlas.com</a>.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">2. What data we collect</h2>
            <p className="mb-2">We collect the following personal data when you use ConvoyAtlas:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Account data:</strong> your name, email address, and company name when you register.</li>
              <li><strong>Company data:</strong> company name, address, VAT number, IBAN, and logo — entered by you in company settings.</li>
              <li><strong>Trip data:</strong> routes, addresses, driver assignments, distances, and durations entered during normal use.</li>
              <li><strong>Client data:</strong> names, addresses, VAT numbers, and email addresses of your clients, entered by you.</li>
              <li><strong>Driver data:</strong> names and email addresses of invited drivers.</li>
              <li><strong>Contact form:</strong> name, email, and message if you fill out our demo request form.</li>
              <li><strong>Usage data:</strong> Firebase automatically collects basic technical logs (IP address, timestamps).</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">3. Why we process your data</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Contract performance (Art. 6(1)(b) GDPR):</strong> to provide the ConvoyAtlas service — trip management, invoicing, driver coordination.</li>
              <li><strong>Legitimate interest (Art. 6(1)(f) GDPR):</strong> to send transactional emails (invoice notifications, driver invitations, demo request notifications).</li>
              <li><strong>Consent (Art. 6(1)(a) GDPR):</strong> for any marketing communications, if applicable.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">4. How long we keep your data</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>Account and company data: retained for the duration of your subscription + 3 years after termination (Belgian accounting obligation).</li>
              <li>Invoice data: 7 years (legal obligation under Belgian tax law).</li>
              <li>Contact form submissions: 1 year.</li>
              <li>You can request deletion of your account at any time by emailing <a href="mailto:privacy@convoyatlas.com" className="text-blue-600 underline">privacy@convoyatlas.com</a>.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">5. Third-party processors (sub-processors)</h2>
            <p className="mb-2">We share your data with the following sub-processors who process data on our behalf under a data processing agreement:</p>
            <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-4 py-2 font-semibold text-slate-700">Provider</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-700">Purpose</th>
                  <th className="text-left px-4 py-2 font-semibold text-slate-700">Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr><td className="px-4 py-2">Google Firebase</td><td className="px-4 py-2">Database, authentication, cloud functions</td><td className="px-4 py-2">EU (europe-west1)</td></tr>
                <tr><td className="px-4 py-2">Resend</td><td className="px-4 py-2">Transactional email delivery</td><td className="px-4 py-2">US (SCCs apply)</td></tr>
                <tr><td className="px-4 py-2">Storecove</td><td className="px-4 py-2">Peppol e-invoicing network</td><td className="px-4 py-2">Netherlands (EU)</td></tr>
                <tr><td className="px-4 py-2">Mapbox</td><td className="px-4 py-2">Address geocoding and route calculation</td><td className="px-4 py-2">US (SCCs apply)</td></tr>
              </tbody>
            </table>
            <p className="mt-2 text-sm text-slate-500">SCCs = Standard Contractual Clauses for GDPR-compliant transfers outside the EU.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">6. Cookies and tracking</h2>
            <p>ConvoyAtlas uses only functional cookies required to operate the service (Firebase Authentication session cookies). We do not use advertising or tracking cookies. No third-party analytics scripts are loaded on this website.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">7. Your rights (GDPR)</h2>
            <p className="mb-2">As a data subject under GDPR, you have the right to:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>Access</strong> the personal data we hold about you.</li>
              <li><strong>Rectification</strong> of incorrect data.</li>
              <li><strong>Erasure</strong> ("right to be forgotten") — subject to legal retention obligations.</li>
              <li><strong>Restriction</strong> of processing.</li>
              <li><strong>Data portability</strong> — receive your data in a machine-readable format.</li>
              <li><strong>Object</strong> to processing based on legitimate interest.</li>
            </ul>
            <p className="mt-2">To exercise any right, email <a href="mailto:privacy@convoyatlas.com" className="text-blue-600 underline">privacy@convoyatlas.com</a>. We will respond within 30 days. You also have the right to lodge a complaint with the Belgian Data Protection Authority (<a href="https://www.gegevensbeschermingsautoriteit.be" className="text-blue-600 underline" target="_blank" rel="noopener noreferrer">gegevensbeschermingsautoriteit.be</a>).</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">8. Security</h2>
            <p>We implement appropriate technical and organizational measures to protect your data, including Firebase security rules, encrypted data in transit (HTTPS/TLS), and restricted access to production systems. No method of transmission over the internet is 100% secure, and we cannot guarantee absolute security.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">9. Changes to this policy</h2>
            <p>We may update this Privacy Policy from time to time. The "last updated" date at the top of this page will reflect any changes. Continued use of ConvoyAtlas after changes constitutes acceptance of the updated policy.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-slate-900 mb-3">10. Contact</h2>
            <p>For any privacy-related questions: <a href="mailto:privacy@convoyatlas.com" className="text-blue-600 underline">privacy@convoyatlas.com</a></p>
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
