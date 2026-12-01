import { useEffect, useState } from 'react'
import { Stack } from 'expo-router'
import { onAuthStateChanged } from 'firebase/auth'
import { router } from 'expo-router'
import { auth } from '../lib/firebase'

export default function RootLayout() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, user => {
      if (!ready) {
        setReady(true)
        if (!user) router.replace('/login')
      }
    })
    return unsub
  }, [])

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="login/index" />
      <Stack.Screen name="dashboard/index" />
      <Stack.Screen name="rit/nieuw" />
      <Stack.Screen name="rit/[id]" />
    </Stack>
  )
}
