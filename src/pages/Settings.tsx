import { useEffect, useState } from 'react'
import { useProfiles } from '../lib/profiles'
import { currentSubscription, disablePush, enablePush, pushSupported } from '../lib/push'
import { supabase } from '../lib/supabase'

const BACKUP_TABLES = [
  'profiles', 'list_items', 'recipes', 'recipe_ingredients', 'tags', 'recipe_tags', 'meal_plan_entries', 'shopping_items',
  'radar_topics', 'radars', 'radar_agenda', 'radar_actions', 'cheat_categories', 'cheat_tools', 'cheat_media', 'connection_events',
]

export default function Settings() {
  const { me } = useProfiles()
  const [pushOn, setPushOn] = useState<boolean | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    currentSubscription().then((s) => setPushOn(!!s))
  }, [])

  async function togglePush() {
    if (!me) return
    setBusy(true)
    setMessage(null)
    if (pushOn) {
      await disablePush(me.id)
      setPushOn(false)
    } else {
      const err = await enablePush(me.id)
      if (err) setMessage(err)
      else {
        setPushOn(true)
        setMessage('Benachrichtigungen sind an 🔔')
      }
    }
    setBusy(false)
  }

  async function exportBackup() {
    setBusy(true)
    const backup: Record<string, unknown> = { exported_at: new Date().toISOString() }
    for (const t of BACKUP_TABLES) {
      const { data } = await supabase.from(t).select('*')
      backup[t] = t === 'profiles' ? (data ?? []).map(({ push_subscription: _ps, ...rest }) => rest) : data ?? []
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `herzapp-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    setBusy(false)
  }

  async function signOut() {
    Object.keys(localStorage).filter((k) => k.startsWith('live:')).forEach((k) => localStorage.removeItem(k))
    await supabase.auth.signOut()
  }

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-rose-600">⚙️ Einstellungen</h1>

      <section className="bg-white rounded-3xl p-4 flex flex-col gap-2 shadow-sm">
        <h2 className="font-semibold text-rose-700">🔔 Benachrichtigungen</h2>
        <p className="text-sm text-rose-900/60">Bekomme Küsse, Umarmungen und Schlecker auch, wenn die App geschlossen ist. Gilt nur für dieses Handy.</p>
        {pushSupported() ? (
          <button onClick={togglePush} disabled={busy || pushOn === null}
            className={`rounded-2xl py-3 font-semibold disabled:opacity-50 ${pushOn ? 'bg-rose-100 text-rose-700' : 'bg-rose-500 text-white'}`}>
            {pushOn ? 'Benachrichtigungen ausschalten' : 'Benachrichtigungen einschalten'}
          </button>
        ) : (
          <p className="text-sm text-amber-800">Bitte die App zuerst über Chrome installieren („Zum Startbildschirm hinzufügen“).</p>
        )}
        {message && <p className="text-sm text-rose-800">{message}</p>}
      </section>

      <section className="bg-white rounded-3xl p-4 flex flex-col gap-2 shadow-sm">
        <h2 className="font-semibold text-rose-700">💾 Sicherung</h2>
        <p className="text-sm text-rose-900/60">Lädt alle eure Einträge als Datei herunter (ohne Fotos und Videos). Gut für eine regelmäßige Sicherung.</p>
        <button onClick={exportBackup} disabled={busy} className="rounded-2xl bg-rose-50 text-rose-700 py-3 font-semibold disabled:opacity-50">Sicherung herunterladen</button>
      </section>

      <section className="bg-white rounded-3xl p-4 flex flex-col gap-2 shadow-sm">
        <h2 className="font-semibold text-rose-700">👤 Konto</h2>
        <p className="text-sm text-rose-900/60">Angemeldet als {me?.avatar_emoji} {me?.display_name}</p>
        <button onClick={signOut} className="rounded-2xl bg-rose-50 text-rose-700 py-3">Abmelden</button>
      </section>
    </div>
  )
}
