import { initializeApp, getApps } from 'firebase/app'
import { initializeAuth, getAuth, indexedDBLocalPersistence } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)

// Use indexedDBLocalPersistence so Firebase Auth works in Capacitor WKWebView (iOS)
function createAuth() {
  try {
    return initializeAuth(app, { persistence: indexedDBLocalPersistence })
  } catch {
    // initializeAuth throws if auth was already initialized — fall back to getAuth
    return getAuth(app)
  }
}

export { app }
export const auth = createAuth()
export const db = getFirestore(app)
export const storage = getStorage(app)
