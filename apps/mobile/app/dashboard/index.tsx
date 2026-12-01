import { useEffect, useState } from 'react'
import {
  View, Text, TouchableOpacity, FlatList,
  StyleSheet, SafeAreaView, RefreshControl,
} from 'react-native'
import { router } from 'expo-router'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDoc, collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'

const statusLabel: Record<string, { text: string; color: string; bg: string }> = {
  in_progress: { text: 'Onderweg', color: '#92400e', bg: '#fef3c7' },
  completed: { text: 'Voltooid', color: '#166534', bg: '#dcfce7' },
  invoiced: { text: 'Gefactureerd', color: '#1e40af', bg: '#dbeafe' },
}

export default function DashboardScreen() {
  const [trips, setTrips] = useState<any[]>([])
  const [profile, setProfile] = useState<any>(null)
  const [companyId, setCompanyId] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [activeTrip, setActiveTrip] = useState<any>(null)

  async function load(uid: string) {
    const profileSnap = await getDoc(doc(db, 'users', uid))
    if (!profileSnap.exists()) { router.replace('/login'); return }
    const prof = profileSnap.data()
    setProfile(prof)
    setCompanyId(prof.companyId)

    const tripsQ = query(
      collection(db, 'companies', prof.companyId, 'trips'),
      where('driverId', '==', uid),
      orderBy('startTime', 'desc'),
      limit(20)
    )
    const snap = await getDocs(tripsQ)
    const data = snap.docs.map(d => ({ id: d.id, ...d.data() }))
    setTrips(data)
    setActiveTrip(data.find((t: any) => t.status === 'in_progress') ?? null)
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, user => {
      if (!user) { router.replace('/login'); return }
      load(user.uid)
    })
    return unsub
  }, [])

  async function handleLogout() {
    await signOut(auth)
    router.replace('/login')
  }

  async function refresh() {
    setRefreshing(true)
    const user = auth.currentUser
    if (user) await load(user.uid)
    setRefreshing(false)
  }

  function fmtDate(ts: any) {
    const d = ts?.toDate ? ts.toDate() : ts ? new Date(ts) : new Date()
    return new Intl.DateTimeFormat('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d)
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hallo, {profile?.fullName || 'chauffeur'}</Text>
          <Text style={styles.subgreeting}>Uw ritten</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Uitloggen</Text>
        </TouchableOpacity>
      </View>

      {activeTrip && (
        <TouchableOpacity style={styles.activeBanner} onPress={() => router.push(`/rit/${activeTrip.id}?companyId=${companyId}`)}>
          <View style={styles.activeIndicator} />
          <View style={{ flex: 1 }}>
            <Text style={styles.activeBannerTitle}>🚛 Rit onderweg</Text>
            <Text style={styles.activeBannerSub}>Gestart {fmtDate(activeTrip.startTime)} · Tik om te stoppen</Text>
          </View>
          <Text style={styles.activeBannerArrow}>›</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.newRitBtn, !!activeTrip && styles.newRitBtnDisabled]}
        onPress={() => !activeTrip && router.push(`/rit/nieuw?companyId=${companyId}`)}
        disabled={!!activeTrip}
      >
        <Text style={styles.newRitText}>
          {activeTrip ? '⚠️ Eerste actieve rit afsluiten' : '+ Nieuwe rit starten'}
        </Text>
      </TouchableOpacity>

      <FlatList
        data={trips}
        keyExtractor={t => t.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        contentContainerStyle={{ padding: 16, paddingTop: 8, gap: 10 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🛣️</Text>
            <Text style={styles.emptyText}>Nog geen ritten</Text>
          </View>
        }
        renderItem={({ item }) => {
          const sc = statusLabel[item.status] ?? { text: item.status, color: '#64748b', bg: '#f1f5f9' }
          return (
            <TouchableOpacity style={styles.tripCard} onPress={() => router.push(`/rit/${item.id}?companyId=${companyId}`)}>
              <View style={styles.tripRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tripClient}>{item.clientName ?? '—'}</Text>
                  <Text style={styles.tripDate}>{fmtDate(item.startTime)}</Text>
                  <Text style={styles.tripMeta}>
                    {item.distanceKm != null ? `${item.distanceKm} km` : '— km'}
                    {item.durationMinutes != null
                      ? ` · ${Math.floor(item.durationMinutes / 60)}u ${item.durationMinutes % 60}m`
                      : ''}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: sc.bg }]}>
                  <Text style={[styles.badgeText, { color: sc.color }]}>{sc.text}</Text>
                </View>
              </View>
            </TouchableOpacity>
          )
        }}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, backgroundColor: '#1e293b' },
  greeting: { fontSize: 18, fontWeight: 'bold', color: 'white' },
  subgreeting: { fontSize: 13, color: '#94a3b8', marginTop: 2 },
  logoutBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#334155' },
  logoutText: { color: '#94a3b8', fontSize: 13 },
  activeBanner: { margin: 16, marginBottom: 8, backgroundColor: '#fef3c7', borderRadius: 14, padding: 14, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#fde68a' },
  activeIndicator: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#f59e0b', marginRight: 12 },
  activeBannerTitle: { fontSize: 15, fontWeight: '700', color: '#92400e' },
  activeBannerSub: { fontSize: 12, color: '#b45309', marginTop: 2 },
  activeBannerArrow: { fontSize: 24, color: '#d97706' },
  newRitBtn: { margin: 16, marginTop: 8, backgroundColor: '#2563eb', borderRadius: 14, padding: 16, alignItems: 'center' },
  newRitBtnDisabled: { backgroundColor: '#94a3b8' },
  newRitText: { color: 'white', fontSize: 16, fontWeight: '700' },
  tripCard: { backgroundColor: 'white', borderRadius: 14, padding: 14, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  tripRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  tripClient: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  tripDate: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  tripMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '600' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 15, color: '#94a3b8' },
})
