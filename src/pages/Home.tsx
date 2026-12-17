import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useProfiles, type Profile } from '../lib/profiles'
import { currentSubscription, pushSupported } from '../lib/push'
import { supabase } from '../lib/supabase'
import { useLive } from '../lib/useLive'

type Kind = 'kiss' | 'hug' | 'lick'
type Event = { id: string; from_user: string; to_user: string; type: Kind; sent_at: string; seen_at: string | null }

const GESTURES: { type: Kind; emoji: string; label: string; verb: string }[] = [
  { type: 'kiss', emoji: '💋', label: 'Kuss', verb: 'einen Kuss geschickt' },
  { type: 'hug', emoji: '🤗', label: 'Umarmung', verb: 'eine Umarmung geschickt' },
  { type: 'lick', emoji: '👅', label: 'Schlecker', verb: 'einen Schlecker geschickt' },
]
const EMOJI: Record<Kind, string> = { kiss: '💋', hug: '🤗', lick: '👅' }

const time = new Intl.DateTimeFormat('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' })

type Burst = { id: number; emoji: string; x: number; delay: number }

export default function Home() {
  const { me, byId } = useProfiles()
  const partner: Profile | undefined = Object.values(byId).find((p) => p.id !== me?.id)
  const [bursts, setBursts] = useState<Burst[]>([])
  const [incoming, setIncoming] = useState<Event | null>(null)
  const [pushOn, setPushOn] = useState<boolean | null>(null)
  const shown = useRef(new Set<string>())

  const { data } = useLive(['connection_events'], async () =>
    ((await supabase.from('connection_events').select('*').order('sent_at', { ascending: false }).limit(30)).data ?? []) as Event[])
  const events = data ?? []

  useEffect(() => {
    currentSubscription().then((s) => setPushOn(!!s))
  }, [])

  function burst(emoji: string, count = 1) {
    const now = Date.now()
    const items = Array.from({ length: count }, (_, i) => ({ id: now + i, emoji, x: 10 + Math.random() * 75, delay: i * 0.15 }))
    setBursts((b) => [...b, ...items])
    setTimeout(() => setBursts((b) => b.filter((x) => !items.includes(x))), 2200 + count * 150)
  }

  // Celebrate anything the partner sent that this phone has not seen yet.
  useEffect(() => {
    if (!me) return
    const unseen = events.filter((e) => e.to_user === me.id && !e.seen_at && !shown.current.has(e.id))
    if (!unseen.length) return
    unseen.forEach((e) => shown.current.add(e.id))
    const latest = unseen[0]
    setIncoming(latest)
    burst(EMOJI[latest.type], 6)
    supabase.from('connection_events').update({ seen_at: new Date().toISOString() }).in('id', unseen.map((e) => e.id)).then()
    setTimeout(() => setIncoming(null), 4000)
  }, [events, me])

  async function send(type: Kind, emoji: string) {
    if (!partner) return
    burst(emoji, 3)
    if (navigator.vibrate) navigator.vibrate(40)
    const { data: ev } = await supabase.from('connection_events').insert({ to_user: partner.id, type }).select('id').single()
    if (ev) supabase.functions.invoke('send-push', { body: { event_id: ev.id } }).then()
  }

  return (
    <div className="p-6 flex flex-col items-center gap-6 pt-8 max-w-lg mx-auto">
      <h1 className="text-3xl font-bold text-rose-600 text-center">Hallo, {me?.display_name ?? 'Liebling'} {me?.avatar_emoji}</h1>

      {incoming && partner && (
        <div className="w-full rounded-3xl bg-rose-500 text-white p-4 text-center shadow-lg shadow-rose-300 animate-bounce">
          <span className="text-4xl">{EMOJI[incoming.type]}</span>
          <p className="font-semibold">{byId[incoming.from_user]?.display_name} hat dir {GESTURES.find((g) => g.type === incoming.type)?.verb}!</p>
        </div>
      )}

      <p className="text-rose-900/70 text-center">Schick {partner ? `${partner.display_name} ${partner.avatar_emoji}` : 'deinem Schatz'} etwas Liebes:</p>
      <div className="grid grid-cols-3 gap-4 w-full">
        {GESTURES.map((g) => (
          <button key={g.type} onClick={() => send(g.type, g.emoji)} disabled={!partner}
            className="aspect-square rounded-3xl bg-white shadow-lg shadow-rose-200 flex flex-col items-center justify-center gap-1 active:scale-90 transition disabled:opacity-50">
            <span className="text-5xl">{g.emoji}</span>
            <span className="text-sm font-medium text-rose-700">{g.label}</span>
          </button>
        ))}
      </div>

      {pushSupported() && pushOn === false && (
        <Link to="/einstellungen" className="w-full rounded-2xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 text-center">
          🔔 Benachrichtigungen einschalten, damit du Küsse auch bei geschlossener App bekommst
        </Link>
      )}

      {events.length > 0 && (
        <section className="w-full">
          <h2 className="font-semibold text-rose-700 mb-2">Zuletzt</h2>
          <ul className="flex flex-col gap-1">
            {events.slice(0, 12).map((e) => {
              const from = byId[e.from_user]
              return (
                <li key={e.id} className="flex items-center gap-2 bg-white/70 rounded-xl px-3 py-2 text-sm">
                  <span className="text-xl">{EMOJI[e.type]}</span>
                  <span className="flex-1">
                    {e.from_user === me?.id ? 'Du' : <span style={{ color: from?.color }}>{from?.display_name}</span>}
                    {' → '}{e.to_user === me?.id ? 'dich' : byId[e.to_user]?.display_name}
                  </span>
                  <span className="text-xs text-rose-900/50">{time.format(new Date(e.sent_at))}</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {bursts.map((b) => (
        <span key={b.id} className="float-up fixed bottom-24 text-6xl pointer-events-none z-30" style={{ left: `${b.x}%`, animationDelay: `${b.delay}s` }}>
          {b.emoji}
        </span>
      ))}
    </div>
  )
}
