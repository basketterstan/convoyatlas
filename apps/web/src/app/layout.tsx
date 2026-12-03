import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/contexts/AuthContext'
import { LanguageProvider } from '@/contexts/LanguageContext'

export const metadata: Metadata = {
  title: 'ConvoyAtlas — Transport Management Software',
  description: 'Live GPS tracking, automatic invoicing, and a driver app for transport companies. Manage trips, drivers, and invoices all in one place.',
  manifest: '/manifest.json',
  keywords: ['transport management', 'trucking software', 'GPS tracking', 'invoicing', 'driver app', 'fleet management'],
  authors: [{ name: 'ConvoyAtlas' }],
  openGraph: {
    title: 'ConvoyAtlas — Transport Management Software',
    description: 'Live GPS tracking, automatic invoicing, and a driver app for transport companies.',
    url: 'https://convoyatlas.com',
    siteName: 'ConvoyAtlas',
    type: 'website',
    images: [{ url: 'https://convoyatlas.com/logo.png', width: 512, height: 512, alt: 'ConvoyAtlas' }],
  },
  twitter: {
    card: 'summary',
    title: 'ConvoyAtlas — Transport Management Software',
    description: 'Live GPS tracking, automatic invoicing, and a driver app for transport companies.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ConvoyAtlas',
  },
  icons: {
    apple: '/logo.png',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full">
        <LanguageProvider>
          <AuthProvider>{children}</AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  )
}
