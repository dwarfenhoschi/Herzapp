import { supabase } from './supabase'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!VAPID

function keyToBytes(base64: string) {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

export async function currentSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

// Asks for permission, subscribes this phone and stores the subscription on the user's profile.
export async function enablePush(userId: string): Promise<string | null> {
  try {
    return await subscribe(userId)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return `Einschalten hat nicht geklappt (${msg}). Bitte die App in Google Chrome öffnen und installieren, andere Browser unterstützen Push oft nicht.`
  }
}

async function subscribe(userId: string): Promise<string | null> {
  if (!pushSupported()) return 'Dieses Gerät unterstützt keine Push-Benachrichtigungen.'
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return 'Benachrichtigungen wurden nicht erlaubt. Ihr könnt das in den Chrome-Einstellungen ändern.'
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID!) }))
  const { error } = await supabase.from('profiles').update({ push_subscription: sub.toJSON() }).eq('id', userId)
  return error ? 'Speichern fehlgeschlagen.' : null
}

export async function disablePush(userId: string) {
  const sub = await currentSubscription()
  await sub?.unsubscribe()
  await supabase.from('profiles').update({ push_subscription: null }).eq('id', userId)
}
