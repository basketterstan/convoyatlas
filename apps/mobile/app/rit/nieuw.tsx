import { useEffect, useState } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  SafeAreaView, Alert, ActivityIndicator,
} from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import * as Location from 'expo-location'
import { Timestamp, collection, query, orderBy, getDocs, addDoc } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase'

export default function NieuweRitScreen() {
  const { companyId } = useLocalSearchParams<{ companyId: string }>()
  const [clients, setClients] = useState<{ id: string; name: string }[]>([])
  const [tariffs, setTariffs] = useState<{ id: string; name: string }[]>([])
  const [selectedClient, setSelectedClient] = useState('')
  const [selectedTariff, setSelectedTariff] = useState('')
  const [loading, setLoading] = useState(false)
  const [locationStatus, setLocationStatus] = useState<'idle' | 'getting' | 'got' | 'denied'>('idle')
  const [startLocation, setStartLocation] = useState<{ lat: number; lng: number; address: string } | null>(null)

  useEffect(() => {
    if (!companyId) return
    async function loadData() {
      const [cSnap, tSnap] = await Promise.all([
        getDocs(query(collection(db, 'companies', companyId, 'clients'), orderBy('name'))),
        getDocs(query(collection(db, 'companies', companyId, 'tariffs'), orderBy('name'))),
      ])
      const c = cSnap.docs.map(d => ({ id: d.id, ...d.data() as any }))
      const t = tSnap.docs.map(d => ({ id: d.id, ...d.data() as any }))
      setClients(c)
      setTariffs(t)
      if (c.length) setSelectedClient(c[0].id)
      if (t.length) setSelectedTariff(t[0].id)
    }
    loadData()
  }, [companyId])

  async function getLocation() {
    setLocationStatus('getting')
    const { status } = await Location.requestForegroundPermissionsAsync()
    if (status !== 'granted') { setLocationStatus('denied'); return }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
    const [geo] = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude })
    const address = geo ? `${geo.street ?? ''} ${geo.streetNumber ?? ''}, ${geo.city ?? ''}`.trim() : ''
    setStartLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude, address })
    setLocationStatus('got')
  }

  async function startRit() {
    if (!selectedClient || !selectedTariff || !companyId) {
      Alert.alert('Fout', 'Selecteer een klant en een tarief.')
      return
    }
    setLoading(true)
    const user = auth.currentUser
    if (!user) { router.replace('/login'); return }

    const clientDoc = clients.find(c => c.id === selectedClient)
    const tariffDoc = tariffs.find(t => t.id === selectedTariff)

    const ref = await addDoc(collection(db, 'companies', companyId, 'trips'), {
      clientId: selectedClient,
      clientName: clientDoc?.name ?? '',
      tariffId: selectedTariff,
      tariff: tariffDoc ?? null,
      driverId: user.uid,
      startTime: Timestamp.now(),
      startLat: startLocation?.lat ?? null,
      startLng: startLocation?.lng ?? null,
      startAddress: startLocation?.address || null,
      status: 'in_progress',
    })

    setLoading(false)
    router.replace(`/rit/${ref.id}?companyId=${companyId}`)
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Terug</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Nieuwe rit</Text>
        <View style={{ width: 70 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionLabel}>Klant *</Text>
        <View style={styles.optionGroup}>
          {clients.map(c => (
            <TouchableOpacity
              key={c.id}
              style={[styles.option, selectedClient === c.id && styles.optionSelected]}
              onPress={() => setSelectedClient(c.id)}
            >
              <Text style={[styles.optionText, selectedClient === c.id && styles.optionTextSelected]}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Tarief *</Text>
        <View style={styles.optionGroup}>
          {tariffs.map(t => (
            <TouchableOpacity
              key={t.id}
              style={[styles.option, selectedTariff === t.id && styles.optionSelected]}
              onPress={() => setSelectedTariff(t.id)}
            >
              <Text style={[styles.optionText, selectedTariff === t.id && styles.optionTextSelected]}>{t.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionLabel}>Startlocatie (optioneel)</Text>
        <TouchableOpacity
          style={[styles.gpsBtn, locationStatus === 'got' && styles.gpsBtnSuccess]}
          onPress={getLocation}
          disabled={locationStatus === 'getting'}
        >
          {locationStatus === 'getting' ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.gpsBtnText}>
              {locationStatus === 'got' ? `📍 ${startLocation?.address || 'Locatie opgehaald'}` : '📍 Huidige locatie ophalen'}
            </Text>
          )}
        </TouchableOpacity>
        {locationStatus === 'denied' && (
          <Text style={styles.deniedText}>GPS-toegang geweigerd. Locatie wordt niet opgeslagen.</Text>
        )}

        <TouchableOpacity style={[styles.startBtn, loading && styles.startBtnDisabled]} onPress={startRit} disabled={loading}>
          {loading ? <ActivityIndicator color="white" /> : <Text style={styles.startBtnText}>🚛 Rit starten</Text>}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#1e293b' },
  backBtn: { width: 70 },
  backText: { color: '#94a3b8', fontSize: 16 },
  headerTitle: { color: 'white', fontSize: 17, fontWeight: '700' },
  content: { padding: 20, gap: 8 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16, marginBottom: 8 },
  optionGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: 'white', borderWidth: 1.5, borderColor: '#e2e8f0' },
  optionSelected: { borderColor: '#2563eb', backgroundColor: '#eff6ff' },
  optionText: { fontSize: 14, color: '#475569', fontWeight: '500' },
  optionTextSelected: { color: '#1d4ed8', fontWeight: '700' },
  gpsBtn: { backgroundColor: '#475569', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  gpsBtnSuccess: { backgroundColor: '#16a34a' },
  gpsBtnText: { color: 'white', fontSize: 14, fontWeight: '600' },
  deniedText: { fontSize: 12, color: '#ef4444', marginTop: 4 },
  startBtn: { backgroundColor: '#2563eb', borderRadius: 14, paddingVertical: 18, alignItems: 'center', marginTop: 32 },
  startBtnDisabled: { opacity: 0.6 },
  startBtnText: { color: 'white', fontSize: 18, fontWeight: '800' },
})
