import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, Timestamp, setDoc, increment, onSnapshot,
  type DocumentData, type Unsubscribe,
} from 'firebase/firestore'
import { db } from './firebase'

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function companyRef(companyId: string) {
  return doc(db, 'companies', companyId)
}
export function col(companyId: string, name: string) {
  return collection(db, 'companies', companyId, name)
}

// ─── Users ───────────────────────────────────────────────────────────────────

export async function getProfile(uid: string) {
  const snap = await getDoc(doc(db, 'users', uid))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function setProfile(uid: string, data: DocumentData) {
  await setDoc(doc(db, 'users', uid), data, { merge: true })
}

// ─── Company ─────────────────────────────────────────────────────────────────

export async function getCompany(companyId: string) {
  const snap = await getDoc(companyRef(companyId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function createCompany(data: DocumentData) {
  const ref = await addDoc(collection(db, 'companies'), {
    ...data,
    invoicePrefix: 'F',
    invoiceSequence: 1,
    defaultVatRate: 21,
    createdAt: Timestamp.now(),
  })
  return ref.id
}

export async function updateCompany(companyId: string, data: DocumentData) {
  await updateDoc(companyRef(companyId), data)
}

// ─── Clients ─────────────────────────────────────────────────────────────────

export async function getClients(companyId: string) {
  const snap = await getDocs(query(col(companyId, 'clients'), orderBy('name')))
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getClient(companyId: string, clientId: string) {
  const snap = await getDoc(doc(db, 'companies', companyId, 'clients', clientId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function createClient(companyId: string, data: DocumentData) {
  const ref = await addDoc(col(companyId, 'clients'), { ...data, createdAt: Timestamp.now() })
  return ref.id
}

export async function updateClient(companyId: string, clientId: string, data: DocumentData) {
  await updateDoc(doc(db, 'companies', companyId, 'clients', clientId), data)
}

export async function deleteClient(companyId: string, clientId: string) {
  await deleteDoc(doc(db, 'companies', companyId, 'clients', clientId))
}

// ─── Tariffs ─────────────────────────────────────────────────────────────────

export async function getTariffs(companyId: string) {
  const snap = await getDocs(query(col(companyId, 'tariffs'), orderBy('name')))
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getTariff(companyId: string, tariffId: string) {
  const snap = await getDoc(doc(db, 'companies', companyId, 'tariffs', tariffId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function createTariff(companyId: string, data: DocumentData) {
  const ref = await addDoc(col(companyId, 'tariffs'), { ...data, createdAt: Timestamp.now() })
  return ref.id
}

export async function deleteTariff(companyId: string, tariffId: string) {
  await deleteDoc(doc(db, 'companies', companyId, 'tariffs', tariffId))
}

export async function updateTariff(companyId: string, tariffId: string, data: DocumentData) {
  await updateDoc(doc(db, 'companies', companyId, 'tariffs', tariffId), data)
}

// ─── Trips ───────────────────────────────────────────────────────────────────

export async function getTrips(companyId: string, limitN = 50) {
  const snap = await getDocs(
    query(col(companyId, 'trips'), orderBy('startTime', 'desc'), limit(limitN))
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getDriverTrips(companyId: string, driverId: string, limitN = 20) {
  const snap = await getDocs(
    query(col(companyId, 'trips'), where('driverId', '==', driverId), orderBy('startTime', 'desc'), limit(limitN))
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getTrip(companyId: string, tripId: string) {
  const snap = await getDoc(doc(db, 'companies', companyId, 'trips', tripId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function createTrip(companyId: string, data: DocumentData) {
  const ref = await addDoc(col(companyId, 'trips'), { ...data, createdAt: Timestamp.now() })
  return ref.id
}

export async function updateTrip(companyId: string, tripId: string, data: DocumentData) {
  await updateDoc(doc(db, 'companies', companyId, 'trips', tripId), data)
}

export async function deleteTrip(companyId: string, tripId: string) {
  await deleteDoc(doc(db, 'companies', companyId, 'trips', tripId))
}

export async function updateTripStops(companyId: string, tripId: string, stops: any[]) {
  await updateDoc(doc(db, 'companies', companyId, 'trips', tripId), { stops })
}

export async function sendTripMessage(companyId: string, tripId: string, text: string, fromName: string) {
  const msg = { id: crypto.randomUUID(), text, fromName, createdAt: new Date().toISOString() }
  const existing = (await getDoc(doc(db, 'companies', companyId, 'trips', tripId))).data()?.messages ?? []
  await updateDoc(doc(db, 'companies', companyId, 'trips', tripId), { messages: [...existing, msg] })
}

export function onTripSnapshot(companyId: string, tripId: string, cb: (data: any) => void): Unsubscribe {
  return onSnapshot(doc(db, 'companies', companyId, 'trips', tripId), snap => {
    if (snap.exists()) cb({ id: snap.id, ...snap.data() })
  })
}

export async function getCompletedTripsByClient(companyId: string, clientId: string) {
  const snap = await getDocs(
    query(col(companyId, 'trips'), where('clientId', '==', clientId), where('status', '==', 'completed'), orderBy('startTime', 'desc'))
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

// ─── Invoices ────────────────────────────────────────────────────────────────

export async function getInvoices(companyId: string) {
  const snap = await getDocs(
    query(col(companyId, 'invoices'), orderBy('issueDate', 'desc'))
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getInvoice(companyId: string, invoiceId: string) {
  const snap = await getDoc(doc(db, 'companies', companyId, 'invoices', invoiceId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function createInvoice(companyId: string, data: DocumentData) {
  const ref = await addDoc(col(companyId, 'invoices'), { ...data, createdAt: Timestamp.now() })
  // Verhoog invoice sequence
  await updateDoc(companyRef(companyId), { invoiceSequence: increment(1) })
  return ref.id
}

export async function updateInvoice(companyId: string, invoiceId: string, data: DocumentData) {
  await updateDoc(doc(db, 'companies', companyId, 'invoices', invoiceId), data)
}

export async function createCreditNote(companyId: string, originalInvoiceId: string, company: DocumentData) {
  // Get original invoice + items
  const [invSnap, itemsSnap, compSnap] = await Promise.all([
    getDoc(doc(db, 'companies', companyId, 'invoices', originalInvoiceId)),
    getDocs(collection(db, 'companies', companyId, 'invoices', originalInvoiceId, 'items')),
    getDoc(doc(db, 'companies', companyId)),
  ])
  if (!invSnap.exists()) throw new Error('Invoice not found')
  const inv = invSnap.data()
  const seq: number = (compSnap.data()?.invoiceSequence ?? 1)
  const prefix = compSnap.data()?.invoicePrefix ?? 'CN'
  const creditNumber = `${prefix}N-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`

  const creditRef = await addDoc(col(companyId, 'invoices'), {
    invoiceNumber: creditNumber,
    type: 'credit_note',
    creditNoteFor: originalInvoiceId,
    clientId: inv.clientId,
    clientName: inv.clientName,
    issueDate: Timestamp.now(),
    dueDate: Timestamp.now(),
    subtotal: -(inv.subtotal ?? 0),
    vatAmount: -(inv.vatAmount ?? 0),
    total: -(inv.total ?? 0),
    status: 'draft',
    createdAt: Timestamp.now(),
  })
  // Copy items with negated amounts
  for (const item of itemsSnap.docs) {
    const d = item.data()
    await addDoc(collection(db, 'companies', companyId, 'invoices', creditRef.id, 'items'), {
      description: d.description,
      unitPrice: -(d.unitPrice ?? 0),
      vatRate: d.vatRate,
      total: -(d.total ?? 0),
    })
  }
  await updateDoc(doc(db, 'companies', companyId), { invoiceSequence: increment(1) })
  return creditRef.id
}

export async function getInvoiceItems(companyId: string, invoiceId: string) {
  const snap = await getDocs(collection(db, 'companies', companyId, 'invoices', invoiceId, 'items'))
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function addInvoiceItem(companyId: string, invoiceId: string, data: DocumentData) {
  await addDoc(collection(db, 'companies', companyId, 'invoices', invoiceId, 'items'), data)
}

export async function updateInvoiceItem(companyId: string, invoiceId: string, itemId: string, data: DocumentData) {
  await updateDoc(doc(db, 'companies', companyId, 'invoices', invoiceId, 'items', itemId), data)
}

export async function deleteInvoiceItem(companyId: string, invoiceId: string, itemId: string) {
  await deleteDoc(doc(db, 'companies', companyId, 'invoices', invoiceId, 'items', itemId))
}

export async function deleteInvoice(companyId: string, invoiceId: string) {
  await deleteDoc(doc(db, 'companies', companyId, 'invoices', invoiceId))
}

// ─── Drivers ─────────────────────────────────────────────────────────────────

export async function getDrivers(companyId: string) {
  const snap = await getDocs(query(collection(db, 'users'), where('companyId', '==', companyId), orderBy('fullName')))
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getProfileByEmail(email: string) {
  const snap = await getDocs(query(collection(db, 'users'), where('email', '==', email.toLowerCase())))
  if (snap.empty) return null
  const d = snap.docs[0]
  return { id: d.id, ...d.data() }
}

// ─── Invitations ─────────────────────────────────────────────────────────────

export async function createInvitation(email: string, companyId: string, role: 'driver' | 'planner' = 'driver') {
  await setDoc(doc(db, 'invitations', email.toLowerCase()), {
    companyId,
    role,
    createdAt: Timestamp.now(),
    status: 'pending',
  })
}

export async function getInvitation(email: string) {
  const snap = await getDoc(doc(db, 'invitations', email.toLowerCase()))
  return snap.exists() ? snap.data() : null
}

export async function getPendingInvitations(companyId: string) {
  const snap = await getDocs(query(collection(db, 'invitations'), where('companyId', '==', companyId), where('status', '==', 'pending')))
  return snap.docs.map(d => ({ email: d.id, ...d.data() }))
}

export async function deleteInvitation(email: string) {
  await deleteDoc(doc(db, 'invitations', email.toLowerCase()))
}

export async function markInvitationRegistered(email: string, driverUid: string, fullName: string, companyId: string, role: 'driver' | 'planner' = 'driver') {
  const ref = doc(db, 'invitations', email.toLowerCase())
  // delete first (allowed without auth), then re-create with registered status (create is allowed with auth)
  await deleteDoc(ref)
  await setDoc(ref, { companyId, role, status: 'registered', driverUid, fullName, registeredAt: Timestamp.now() })
}

export async function getRegisteredDrivers(companyId: string) {
  const snap = await getDocs(
    query(collection(db, 'invitations'), where('companyId', '==', companyId), where('status', '==', 'registered'))
  )
  return snap.docs.map(d => ({
    id: d.data().driverUid as string,
    email: d.id,
    fullName: d.data().fullName as string,
    role: (d.data().role ?? 'driver') as 'driver' | 'planner',
  }))
}

export async function getRegisteredDriverByUid(driverUid: string) {
  const snap = await getDocs(
    query(collection(db, 'invitations'), where('driverUid', '==', driverUid), where('status', '==', 'registered'))
  )
  if (snap.empty) return null
  const d = snap.docs[0]
  return { id: driverUid, email: d.id, fullName: d.data().fullName as string, role: (d.data().role ?? 'driver') as 'driver' | 'planner' }
}

export async function getTripsByDateRange(companyId: string, from: Date, to: Date) {
  const snap = await getDocs(
    query(
      col(companyId, 'trips'),
      where('startTime', '>=', Timestamp.fromDate(from)),
      where('startTime', '<=', Timestamp.fromDate(to)),
      orderBy('startTime', 'asc'),
    )
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getAllDriverTrips(companyId: string, driverId: string) {
  const snap = await getDocs(
    query(col(companyId, 'trips'), where('driverId', '==', driverId), orderBy('startTime', 'desc'))
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

// ─── Fleet (Vehicles) ─────────────────────────────────────────────────────────

export async function getVehicles(companyId: string) {
  const snap = await getDocs(query(col(companyId, 'vehicles'), orderBy('name')))
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function getVehicle(companyId: string, vehicleId: string) {
  const snap = await getDoc(doc(db, 'companies', companyId, 'vehicles', vehicleId))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

export async function createVehicle(companyId: string, data: DocumentData) {
  const ref = await addDoc(col(companyId, 'vehicles'), { ...data, createdAt: Timestamp.now() })
  return ref.id
}

export async function updateVehicle(companyId: string, vehicleId: string, data: DocumentData) {
  await updateDoc(doc(db, 'companies', companyId, 'vehicles', vehicleId), data)
}

export async function deleteVehicle(companyId: string, vehicleId: string) {
  await deleteDoc(doc(db, 'companies', companyId, 'vehicles', vehicleId))
}

// ─── Driver costs (expenses) ──────────────────────────────────────────────────

export type CostType = 'tol' | 'parking' | 'brandstof' | 'overig'

export async function getCostsByDriver(companyId: string, driverId: string, dateStr: string) {
  const snap = await getDocs(
    query(col(companyId, 'costs'), where('driverId', '==', driverId), where('date', '==', dateStr), orderBy('createdAt', 'desc'))
  )
  return snap.docs.map(d => ({ id: d.id, ...d.data() }))
}

export async function createCost(companyId: string, data: DocumentData) {
  const ref = await addDoc(col(companyId, 'costs'), { ...data, createdAt: Timestamp.now() })
  return ref.id
}

export async function deleteCost(companyId: string, costId: string) {
  await deleteDoc(doc(db, 'companies', companyId, 'costs', costId))
}

// ─── Live driver tracking ─────────────────────────────────────────────────────

export interface DriverLocation {
  driverId: string
  driverName: string
  lat: number
  lng: number
  tripId?: string
  clientName?: string
  vehicleName?: string
  updatedAt: Timestamp
}

export async function updateDriverLocation(companyId: string, driverId: string, data: Omit<DriverLocation, 'updatedAt'>) {
  await setDoc(doc(db, 'companies', companyId, 'tracking', driverId), {
    ...data,
    updatedAt: Timestamp.now(),
  })
}

export async function clearDriverLocation(companyId: string, driverId: string) {
  await deleteDoc(doc(db, 'companies', companyId, 'tracking', driverId))
}

export function watchDriverLocations(companyId: string, onChange: (locations: DriverLocation[]) => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'companies', companyId, 'tracking'),
    snap => onChange(snap.docs.map(d => d.data() as DriverLocation))
  )
}

export async function getTripsByDriver(companyId: string, driverId: string, dateStr: string) {
  const start = new Date(dateStr)
  start.setHours(0, 0, 0, 0)
  const end = new Date(dateStr)
  end.setHours(23, 59, 59, 999)

  // Single equality query — no composite index required. Filter client-side.
  const snap = await getDocs(query(
    col(companyId, 'trips'),
    where('driverId', '==', driverId),
  ))

  const trips = snap.docs.map(d => ({ id: d.id, ...d.data() as any }))

  const seen = new Set<string>()
  const result: any[] = []
  for (const r of trips) {
    const dt: Date | null = r.startTime?.toDate ? r.startTime.toDate() : r.startTime ? new Date(r.startTime) : null
    const isToday = dt && dt >= start && dt <= end
    const isActive = r.status === 'pending' || r.status === 'in_progress'
    if ((isToday || isActive) && !seen.has(r.id)) {
      seen.add(r.id)
      result.push(r)
    }
  }
  return result.sort((a, b) => (a.startTime?.seconds ?? 0) - (b.startTime?.seconds ?? 0))
}

