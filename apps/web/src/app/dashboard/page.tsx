'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useLang } from '@/contexts/LanguageContext'
import { getTrips, getDriverTrips, getInvoices, deleteTrip } from '@/lib/firestore'
import { formatCurrency, formatDate } from '@/lib/format'
import { Receipt, Route, TrendingUp, Clock, Trash2, CheckCircle } from 'lucide-react'
import Link from 'next/link'

function StatusBadge({ status }: { status: string }) {
  const { t } = useLang()
  const map: Record<string, string> = {
    draft: 'bg-slate-100 text-slate-600', sent: 'bg-blue-100 text-blue-700',
    paid: 'bg-green-100 text-green-700', overdue: 'bg-red-100 text-red-700',
    pending: 'bg-slate-100 text-slate-500',
    in_progress: 'bg-yellow-100 text-yellow-700', completed: 'bg-green-100 text-green-700',
    invoiced: 'bg-blue-100 text-blue-700',
  }
  const labels: Record<string, string> = {
    draft: t('draft'), sent: t('sent'), paid: t('paid'), overdue: t('overdue'),
    pending: t('notStarted'), in_progress: t('inProgress'), completed: t('completed'), invoiced: t('invoiced'),
  }
  return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${map[status] ?? 'bg-slate-100 text-slate-600'}`}>{labels[status] ?? status}</span>
}

function AdminDashboard() {
  const { profile } = useAuth()
  const { t } = useLang()
  const [trips, setTrips] = useState<any[]>([])
  const [invoices, setInvoices] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    if (!profile?.companyId) return
    Promise.all([getTrips(profile.companyId, 5), getInvoices(profile.companyId)]).then(([tr, inv]) => {
      setTrips(tr)
      setInvoices(inv.slice(0, 5))
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [profile?.companyId])

  const totalKm = trips.reduce((s, t) => s + (t.distanceKm ?? 0), 0)
  const openInvoices = invoices.filter(i => i.status === 'sent' || i.status === 'overdue')
  const totalOpen = openInvoices.reduce((s, i) => s + (i.total ?? 0), 0)

  const stats = [
    { label: t('trips'), value: trips.length.toString(), icon: Route, color: 'bg-blue-50 text-blue-600' },
    { label: t('totalKm'), value: `${totalKm.toFixed(0)} km`, icon: TrendingUp, color: 'bg-green-50 text-green-600' },
    { label: t('outstanding'), value: formatCurrency(totalOpen), icon: Receipt, color: 'bg-orange-50 text-orange-600' },
    { label: t('invoices'), value: invoices.length.toString(), icon: Clock, color: 'bg-purple-50 text-purple-600' },
  ]

  if (loading) return <div className="p-8 text-slate-400">{t('loading')}</div>

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">{t('dashboard')}</h1>
        <p className="text-slate-500 mt-1">{t('welcome')}, {profile?.fullName}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-200 p-5">
            <div className={`inline-flex p-2.5 rounded-lg ${color} mb-3`}><Icon className="w-5 h-5" /></div>
            <div className="text-2xl font-bold text-slate-900">{value}</div>
            <div className="text-sm text-slate-500 mt-0.5">{label}</div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-900">{t('recentTrips')}</h2>
            <Link href="/dashboard/ritten" className="text-sm text-blue-600 hover:underline">{t('viewAll')}</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {trips.length === 0 && <div className="px-6 py-8 text-center text-slate-400 text-sm">{t('noTrips')}</div>}
            {trips.map(tr => (
              <div key={tr.id} className="flex items-center justify-between px-6 py-3.5 group hover:bg-slate-50 transition-colors">
                <button className="flex-1 text-left min-w-0" onClick={() => window.open(`/dashboard/ritten/${tr.id}/`, '_blank')}>
                  <div className="text-sm font-medium text-slate-800">{tr.clientName ?? '—'}</div>
                  <div className="text-xs text-slate-400">{tr.startTime ? formatDate(tr.startTime.toDate ? tr.startTime.toDate() : tr.startTime) : '—'} · {tr.distanceKm ?? '—'} km</div>
                </button>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <StatusBadge status={tr.status} />
                  <button
                    onClick={async () => {
                      if (!confirm('Delete this trip?')) return
                      await deleteTrip(profile!.companyId, tr.id)
                      setTrips(prev => prev.filter(t => t.id !== tr.id))
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-900">{t('recentInvoices')}</h2>
            <Link href="/dashboard/facturen" className="text-sm text-blue-600 hover:underline">{t('viewAll')}</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {invoices.length === 0 && <div className="px-6 py-8 text-center text-slate-400 text-sm">{t('noInvoices')}</div>}
            {invoices.map(inv => (
              <a key={inv.id} href={`/dashboard/facturen/${inv.id}/`} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between px-6 py-3.5 hover:bg-slate-50 transition-colors">
                <div>
                  <div className="text-sm font-medium text-slate-800">{inv.invoiceNumber}</div>
                  <div className="text-xs text-slate-400">{inv.clientName} · {inv.issueDate ? formatDate(inv.issueDate.toDate ? inv.issueDate.toDate() : inv.issueDate) : '—'}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-slate-900">{formatCurrency(inv.total)}</div>
                  <StatusBadge status={inv.status} />
                </div>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function DriverDashboard() {
  const { profile } = useAuth()
  const { t, lang } = useLang()
  const [trips, setTrips] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile?.companyId || !profile?.id) return
    getDriverTrips(profile.companyId, profile.id, 20).then(tr => {
      setTrips(tr)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [profile?.companyId, profile?.id])

  const totalKm = trips.reduce((s, t) => s + (t.distanceKm ?? 0), 0)
  const completedTrips = trips.filter(t => t.status === 'completed' || t.status === 'invoiced')
  const activeTrip = trips.find(t => t.status === 'in_progress')

  if (loading) return <div className="p-8 text-slate-400">{t('loading')}</div>

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">{t('dashboard')}</h1>
        <p className="text-slate-500 mt-1">{t('welcome')}, {profile?.fullName}</p>
      </div>

      {activeTrip && (
        <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-xl p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 bg-yellow-400 rounded-full animate-pulse" />
            <div>
              <div className="font-semibold text-yellow-900">
                {t('tripInProgress')}
              </div>
              <div className="text-sm text-yellow-700">{activeTrip.clientName ?? '—'}</div>
            </div>
          </div>
          <Link
            href={`/dashboard/ritten/${activeTrip.id}`}
            className="text-sm font-medium text-yellow-700 hover:text-yellow-900 underline"
          >
            {t('open')}
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="inline-flex p-2.5 rounded-lg bg-blue-50 text-blue-600 mb-3"><Route className="w-5 h-5" /></div>
          <div className="text-2xl font-bold text-slate-900">{trips.length}</div>
          <div className="text-sm text-slate-500 mt-0.5">{t('totalTrips')}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="inline-flex p-2.5 rounded-lg bg-green-50 text-green-600 mb-3"><TrendingUp className="w-5 h-5" /></div>
          <div className="text-2xl font-bold text-slate-900">{totalKm.toFixed(0)} km</div>
          <div className="text-sm text-slate-500 mt-0.5">{t('totalKm')}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="inline-flex p-2.5 rounded-lg bg-emerald-50 text-emerald-600 mb-3"><CheckCircle className="w-5 h-5" /></div>
          <div className="text-2xl font-bold text-slate-900">{completedTrips.length}</div>
          <div className="text-sm text-slate-500 mt-0.5">{t('completedTrips')}</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">{t('recentTrips')}</h2>
          <Link href="/dashboard/ritten" className="text-sm text-blue-600 hover:underline">{t('viewAll')}</Link>
        </div>
        <div className="divide-y divide-slate-100">
          {trips.length === 0 && (
            <div className="px-6 py-12 text-center">
              <Route className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-400 text-sm">{t('noTripsYet')}</p>
              <Link href="/dashboard/ritten/nieuw" className="mt-3 inline-flex items-center text-sm text-blue-600 hover:underline font-medium">
                {t('newTrip')} →
              </Link>
            </div>
          )}
          {trips.slice(0, 8).map(tr => {
            const date = tr.startTime?.toDate ? tr.startTime.toDate() : tr.startTime ? new Date(tr.startTime) : null
            return (
              <Link key={tr.id} href={`/dashboard/ritten/${tr.id}`} className="flex items-center justify-between px-6 py-3.5 hover:bg-slate-50">
                <div>
                  <div className="text-sm font-medium text-slate-800">{tr.clientName ?? '—'}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{date ? formatDate(date) : '—'} · {tr.distanceKm ?? '—'} km</div>
                </div>
                <StatusBadge status={tr.status} />
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { profile, loading } = useAuth()
  const { t } = useLang()
  const router = useRouter()

  useEffect(() => {
    if (!loading && profile?.role === 'driver') {
      router.replace('/dashboard/vandaag')
    }
  }, [loading, profile?.role, router])

  if (loading) return <div className="p-8 text-slate-400">{t('loading')}</div>
  if (profile?.role === 'driver') return null

  return <AdminDashboard />
}
