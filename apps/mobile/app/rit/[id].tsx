import { useEffect, useState, useRef } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  SafeAreaView, Alert, TextInput, ActivityIndicator,
} from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import * as Location from 'expo-location'
import { Timestamp, doc, getDoc, updateDoc } from 'firebase/firestore'
import { db } from '../../lib/firebase'

export default function RitDetailScreen() {
  const { id, companyId } = useLocalSearchParams<{ id: string; companyId: string }>()
  const [trip, setTrip] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const [distanceKm, setDistanceKm] = useState('')
  const [loadingStops, setLoadingStops] = useState('0')
  const [unloadingStops, setUnloadingStops] = useState('0')
  const [fuelSurcharge, setFuelSurcharge] = useState(false)
  const [notes, setNotes] = useState('')

  async function loadTrip() {
    if (!companyId || !id) return
    const snap = await getDoc(doc(db, 'companies', companyId, 'trips', id))
    if (!snap.exists()) return
    const data = { id: snap.id, ...snap.data() }
    setTrip(data)
    setDistanceKm((data as any).distanceKm?.toString() ?? '')
    setLoadingStops((data as any).loadingStops?.toString() ?? '0')
    setUnloadingStops((data as any).unloadingStops?.toString() ?? '0')
    setFuelSurcharge((data as any).fuelSurcharge ?? false)
    setNotes((data as any).notes ?? '')
  }

  useEffect(() => {
    loadTrip()
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [id, companyId])

  useEffect(() => {
    if (trip?.status === 'in_progress') {
      const startMs = trip.startTime?.toDate ? trip.startTime.toDate().getTime() : new Date(trip.startTime).getTime()
      intervalRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startMs) / 1000))
      }, 1000)
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [trip?.status, trip?.startTime])

  async function stopRit() {
    if (!companyId || !id) return
    setLoading(true)
    let endLocation: { lat: number; lng: number; address: string } | null = null

    const { status } = await Location.requestForegroundPermissionsAsync()
    if (status === 'granted') {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      const [geo] = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude })
      endLocation = {
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
        address: geo ? `${geo.street ?? ''} ${geo.streetNumber ?? ''}, ${geo.city ?? ''}`.trim() : '',
      }
    }

    const endTime = new Date()
    const startTime = trip.startTime?.toDate ? trip.startTime.toDate() : new Date(trip.startTime)
    const durationMinutes = Math.round((endTime.getTime() - startTime.getTime()) / 60000)

    await updateDoc(doc(db, 'companies', companyId, 'trips', id), {
      endTime: Timestamp.fromDate(endTime),
      endLat: endLocation?.lat ?? null,
      endLng: endLocation?.lng ?? null,
      endAddress: endLocation?.address || null,
      durationMinutes,
      distanceKm: distanceKm !== '' ? Number(distanceKm) : null,
      loadingStops: Number(loadingStops),
      unloadingStops: Number(unloadingStops),
      fuelSurcharge,
      notes: notes || null,
      status: 'completed',
    })

    setLoading(false)
    router.replace('/dashboard')
  }

  function fmtElapsed(s: number) {
    const h = Math.floor(s / 3600)
    const m = Math.floor((s % 3600) / 60)
    const sec = s % 60
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  }

  if (!trip) return <View style={styles.loading}><ActivityIndicator size="large" color="#2563eb" /></View>

  const isActive = trip.status === 'in_progress'
  const tar = trip.tariff
  const km = Number(distanceKm) || 0
  const mins = trip.durationMinutes ?? Math.round(elapsed / 60)
  const sub = tar ? km * tar.pricePerKm + (mins / 60) * tar.hourlyRate +
    Number(loadingStops) * tar.loadingSurcharge + Number(unloadingStops) * tar.unloadingSurcharge +
    (fuelSurcharge ? tar.fuelSurcharge : 0) : 0
  const total = sub * (1 + (tar?.vatRate ?? 21) / 100)

  const startTimeDate = trip.startTime?.toDate ? trip.startTime.toDate() : new Date(trip.startTime)

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Terug</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{trip.clientName ?? 'Rit'}</Text>
        <View style={{ width: 70 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {isActive && (
          <View style={styles.timerBox}>
            <Text style={styles.timerLabel}>Verstreken tijd</Text>
            <Text style={styles.timerValue}>{fmtElapsed(elapsed)}</Text>
            <Text style={styles.timerSub}>Gestart om {startTimeDate.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}</Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Ritgegevens</Text>

          <Text style={styles.fieldLabel}>Afstand (km)</Text>
          <TextInput style={styles.input} value={distanceKm} onChangeText={setDistanceKm} keyboardType="decimal-pad" placeholder="0" />

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Laadstops</Text>
              <TextInput style={styles.input} value={loadingStops} onChangeText={setLoadingStops} keyboardType="number-pad" />
            </View>
            <View style={{ width: 12 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.fieldLabel}>Losstops</Text>
              <TextInput style={styles.input} value={unloadingStops} onChangeText={setUnloadingStops} keyboardType="number-pad" />
            </View>
          </View>

          <TouchableOpacity style={[styles.toggleBtn, fuelSurcharge && styles.toggleBtnOn]} onPress={() => setFuelSurcharge(!fuelSurcharge)}>
            <Text style={[styles.toggleText, fuelSurcharge && styles.toggleTextOn]}>
              {fuelSurcharge ? '✓ Brandstoftoeslag' : '+ Brandstoftoeslag toevoegen'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.fieldLabel}>Opmerkingen</Text>
          <TextInput style={[styles.input, { height: 72, textAlignVertical: 'top' }]} value={notes} onChangeText={setNotes} multiline placeholder="Optionele notities..." />
        </View>

        {tar && sub > 0 && (
          <View style={styles.costCard}>
            <Text style={styles.costTitle}>Berekening</Text>
            {km > 0 && <View style={styles.costRow}><Text style={styles.costLabel}>{km} km × €{tar.pricePerKm}/km</Text><Text style={styles.costVal}>€{(km * tar.pricePerKm).toFixed(2)}</Text></View>}
            {mins > 0 && <View style={styles.costRow}><Text style={styles.costLabel}>{(mins / 60).toFixed(2)}u × €{tar.hourlyRate}/u</Text><Text style={styles.costVal}>€{((mins / 60) * tar.hourlyRate).toFixed(2)}</Text></View>}
            {Number(loadingStops) > 0 && <View style={styles.costRow}><Text style={styles.costLabel}>{loadingStops}× laden</Text><Text style={styles.costVal}>€{(Number(loadingStops) * tar.loadingSurcharge).toFixed(2)}</Text></View>}
            {Number(unloadingStops) > 0 && <View style={styles.costRow}><Text style={styles.costLabel}>{unloadingStops}× lossen</Text><Text style={styles.costVal}>€{(Number(unloadingStops) * tar.unloadingSurcharge).toFixed(2)}</Text></View>}
            {fuelSurcharge && <View style={styles.costRow}><Text style={styles.costLabel}>Brandstoftoeslag</Text><Text style={styles.costVal}>€{tar.fuelSurcharge.toFixed(2)}</Text></View>}
            <View style={[styles.costRow, styles.costTotal]}><Text style={styles.costTotalLabel}>Totaal incl. BTW</Text><Text style={styles.costTotalVal}>€{total.toFixed(2)}</Text></View>
          </View>
        )}

        {isActive && (
          <TouchableOpacity style={[styles.stopBtn, loading && styles.stopBtnDisabled]} onPress={stopRit} disabled={loading}>
            {loading ? <ActivityIndicator color="white" /> : <Text style={styles.stopBtnText}>⏹ Rit beëindigen</Text>}
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#1e293b' },
  backBtn: { width: 70 },
  backText: { color: '#94a3b8', fontSize: 16 },
  headerTitle: { color: 'white', fontSize: 17, fontWeight: '700', flex: 1, textAlign: 'center' },
  content: { padding: 16, gap: 12 },
  timerBox: { backgroundColor: '#1e293b', borderRadius: 16, padding: 24, alignItems: 'center' },
  timerLabel: { color: '#94a3b8', fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  timerValue: { color: 'white', fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'], marginVertical: 8 },
  timerSub: { color: '#64748b', fontSize: 13 },
  card: { backgroundColor: 'white', borderRadius: 16, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: '#64748b', marginBottom: 6, marginTop: 10 },
  input: { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: '#0f172a' },
  row: { flexDirection: 'row' },
  toggleBtn: { borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  toggleBtnOn: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  toggleText: { fontSize: 14, color: '#94a3b8', fontWeight: '600' },
  toggleTextOn: { color: '#2563eb' },
  costCard: { backgroundColor: '#f0f9ff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#bae6fd' },
  costTitle: { fontSize: 14, fontWeight: '700', color: '#0369a1', marginBottom: 10 },
  costRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  costLabel: { fontSize: 13, color: '#0369a1' },
  costVal: { fontSize: 13, color: '#0369a1', fontWeight: '600' },
  costTotal: { borderTopWidth: 1, borderTopColor: '#7dd3fc', marginTop: 6, paddingTop: 8 },
  costTotalLabel: { fontSize: 15, fontWeight: '800', color: '#0c4a6e' },
  costTotalVal: { fontSize: 15, fontWeight: '800', color: '#0c4a6e' },
  stopBtn: { backgroundColor: '#dc2626', borderRadius: 14, paddingVertical: 18, alignItems: 'center', marginTop: 4 },
  stopBtnDisabled: { opacity: 0.6 },
  stopBtnText: { color: 'white', fontSize: 18, fontWeight: '800' },
})
