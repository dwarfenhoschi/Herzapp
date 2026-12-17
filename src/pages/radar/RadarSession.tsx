import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useProfiles } from '../../lib/profiles'
import { dateLabel, STEPS, type AgendaItem, type Radar, type RadarAction, type RadarTopic } from '../../lib/radar'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'
import ActionRow from './ActionRow'
import SyncedTextarea from './SyncedTextarea'

type Data = {
  radar: Radar | null
  agenda: AgendaItem[]
  actions: RadarAction[]
  previousActions: RadarAction[]
  topics: RadarTopic[]
  listsDone: number
}

async function load(id: string): Promise<Data> {
  const { data: radar } = await supabase.from('radars').select('*').eq('id', id).maybeSingle()
  if (!radar) return { radar: null, agenda: [], actions: [], previousActions: [], topics: [], listsDone: 0 }
  const { data: prev } = await supabase.from('radars').select('id, date').lt('date', radar.date).order('date', { ascending: false }).limit(1).maybeSingle()
  const [agenda, actions, previousActions, topics, lists] = await Promise.all([
    supabase.from('radar_agenda').select('*').eq('radar_id', id).order('position'),
    supabase.from('radar_actions').select('*').eq('radar_id', id).order('created_at'),
    prev ? supabase.from('radar_actions').select('*').eq('radar_id', prev.id).order('created_at') : Promise.resolve({ data: [] }),
    supabase.from('radar_topics').select('*').order('position'),
    supabase.from('list_items').select('id', { count: 'exact', head: true }).not('completed_at', 'is', null)
      .gte('completed_at', prev ? `${prev.date}T00:00:00` : '1970-01-01').lte('completed_at', `${radar.date}T23:59:59`),
  ])
  return {
    radar: radar as Radar,
    agenda: (agenda.data ?? []) as AgendaItem[],
    actions: (actions.data ?? []) as RadarAction[],
    previousActions: (previousActions.data ?? []) as RadarAction[],
    topics: (topics.data ?? []) as RadarTopic[],
    listsDone: lists.count ?? 0,
  }
}

export default function RadarSession() {
  const { id = '' } = useParams()
  const { data } = useLive(['radars', 'radar_agenda', 'radar_actions', 'radar_topics'], () => load(id), [id])

  if (!data) return <p className="text-center py-10 animate-pulse">📡</p>
  if (!data.radar) return <p className="text-center py-10">RADAR nicht gefunden. <Link to="/radar" className="underline">Zurück</Link></p>
  return data.radar.status === 'done' ? <Summary data={data} /> : <Walkthrough data={data} />
}

function Hint({ children }: { children: ReactNode }) {
  return <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 text-sm text-rose-900/80 flex flex-col gap-1">{children}</div>
}

function Walkthrough({ data }: { data: Data }) {
  const radar = data.radar!
  const navigate = useNavigate()
  const step = radar.step
  const updateRadar = (patch: Partial<Radar>) => supabase.from('radars').update(patch).eq('id', radar.id).then()
  const goTo = (s: number) => updateRadar({ step: Math.max(0, Math.min(4, s)) })
  const [hearts, setHearts] = useState(false)

  async function finish() {
    setHearts(true)
    await updateRadar({ status: 'done', completed_at: new Date().toISOString() })
    setTimeout(() => navigate('/radar'), 1800)
  }

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link to="/radar" className="text-sm text-rose-600">‹ RADAR</Link>
        <span className="text-xs text-rose-900/50">{dateLabel(radar.date)}</span>
      </div>

      <ol className="grid grid-cols-5 gap-1">
        {STEPS.map((s, i) => (
          <li key={s.key}>
            <button onClick={() => goTo(i)} className={`w-full rounded-xl py-2 text-center transition ${i === step ? 'bg-rose-500 text-white shadow' : i < step ? 'bg-rose-200 text-rose-800' : 'bg-white/70 text-rose-900/50'}`}>
              <span className="block text-lg">{s.emoji}</span>
              <span className="block text-[10px] leading-tight">{s.short}</span>
            </button>
          </li>
        ))}
      </ol>

      <h1 className="text-2xl font-bold text-rose-600">{STEPS[step].emoji} {step + 1}. {STEPS[step].title}</h1>

      {step === 0 && <Review data={data} onSave={(v) => updateRadar({ review_notes: v })} />}
      {step === 1 && <Agenda data={data} />}
      {step === 2 && <Discuss data={data} />}
      {step === 3 && <Actions data={data} />}
      {step === 4 && (
        <div className="flex flex-col gap-3">
          <Hint>
            <p>Beendet den RADAR liebevoll. Zum Beispiel:</p>
            <ul className="list-disc list-inside">
              <li>Sagt einander eine Sache, die ihr gerade am anderen schätzt.</li>
              <li>Bedankt euch für die Offenheit heute.</li>
              <li>Plant etwas Schönes für die nächsten Tage.</li>
              <li>Eine lange Umarmung zum Schluss 🤗</li>
            </ul>
          </Hint>
          <SyncedTextarea value={radar.reconnect_notes} onSave={(v) => updateRadar({ reconnect_notes: v })} placeholder="Was wir aneinander schätzen, was wir Schönes planen …" />
          <button onClick={finish} className="rounded-2xl bg-rose-500 text-white py-4 font-semibold shadow-lg shadow-rose-300 active:scale-95 transition">
            RADAR abschließen 💕
          </button>
        </div>
      )}

      {step < 4 && (
        <div className="flex gap-2 sticky bottom-24">
          {step > 0 && <button onClick={() => goTo(step - 1)} className="rounded-2xl bg-white px-4 py-3 shadow">‹ Zurück</button>}
          <button onClick={() => goTo(step + 1)} className="flex-1 rounded-2xl bg-rose-500 text-white py-3 font-semibold shadow-lg shadow-rose-300">
            Weiter: {STEPS[step + 1].title} ›
          </button>
        </div>
      )}

      {hearts && ['💕', '💖', '💗', '💞', '💓'].map((h, i) => (
        <span key={i} className="float-up fixed bottom-24 text-6xl pointer-events-none" style={{ left: `${10 + i * 18}%`, animationDelay: `${i * 0.12}s` }}>{h}</span>
      ))}
    </div>
  )
}

function Review({ data, onSave }: { data: Data; onSave: (v: string) => void }) {
  const { me, byId } = useProfiles()
  return (
    <div className="flex flex-col gap-3">
      <Hint>
        <p>Schaut gemeinsam auf die Zeit seit dem letzten RADAR, mit Kalender und Fotos. Was ist passiert?</p>
        <p>Erst einmal nur sammeln, noch nicht bewerten oder diskutieren.</p>
      </Hint>
      {data.listsDone > 0 && <p className="text-sm text-rose-800">✅ Seit dem letzten RADAR habt ihr {data.listsDone} Listen-Einträge erledigt.</p>}
      {data.previousActions.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold text-rose-700">Aktionspunkte vom letzten Mal</h2>
          <ul className="flex flex-col gap-2">
            {data.previousActions.map((a) => <ActionRow key={a.id} action={a} me={me} byId={byId} />)}
          </ul>
        </section>
      )}
      <SyncedTextarea value={data.radar!.review_notes} onSave={onSave} rows={6}
        placeholder="Was ist seit dem letzten Mal passiert? Ausflüge, Termine, Highlights, schwierige Momente …" />
    </div>
  )
}

function Agenda({ data }: { data: Data }) {
  const radar = data.radar!
  const [custom, setCustom] = useState('')
  const chosen = new Map(data.agenda.filter((a) => a.topic_id).map((a) => [a.topic_id!, a.id]))
  const nextPos = (data.agenda.at(-1)?.position ?? 0) + 1

  async function toggle(t: RadarTopic) {
    const existing = chosen.get(t.id)
    if (existing) await supabase.from('radar_agenda').delete().eq('id', existing)
    else await supabase.from('radar_agenda').insert({ radar_id: radar.id, topic_id: t.id, title: t.name, emoji: t.emoji, position: nextPos })
  }

  async function addCustom(e: FormEvent) {
    e.preventDefault()
    if (!custom.trim()) return
    await supabase.from('radar_agenda').insert({ radar_id: radar.id, title: custom.trim(), emoji: '✨', position: nextPos })
    setCustom('')
  }

  return (
    <div className="flex flex-col gap-3">
      <Hint>
        <p>Wählt die Themen, über die ihr heute sprechen wollt. Jede*r darf Themen vorschlagen.</p>
        <p>Lieber wenige Themen in Ruhe als alle auf einmal.</p>
      </Hint>
      <div className="flex flex-wrap gap-2">
        {data.topics.filter((t) => !t.hidden || chosen.has(t.id)).map((t) => (
          <button key={t.id} onClick={() => toggle(t)}
            className={`rounded-full px-3 py-2 text-sm transition active:scale-95 ${chosen.has(t.id) ? 'bg-rose-500 text-white shadow' : 'bg-white text-rose-800'}`}>
            {t.emoji} {t.name}
          </button>
        ))}
      </div>
      <form onSubmit={addCustom} className="flex gap-2">
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Eigenes Thema für heute …"
          className="flex-1 rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />
        <button className="rounded-2xl bg-rose-500 text-white px-4 text-xl">＋</button>
      </form>
      {data.agenda.length > 0 && (
        <section>
          <h2 className="font-semibold text-rose-700 mb-2">Heutige Agenda ({data.agenda.length})</h2>
          <ol className="flex flex-col gap-1">
            {data.agenda.map((a, i) => (
              <li key={a.id} className="bg-white rounded-xl px-3 py-2 flex items-center gap-2">
                <span className="text-rose-900/40 w-5">{i + 1}.</span>
                <span>{a.emoji} {a.title}</span>
                {!a.topic_id && <button onClick={() => supabase.from('radar_agenda').delete().eq('id', a.id).then()} className="ml-auto text-rose-300">✕</button>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}

function Discuss({ data }: { data: Data }) {
  const [current, setCurrent] = useState<string | null>(null)
  if (data.agenda.length === 0) return <Hint><p>Noch keine Themen auf der Agenda. Geht einen Schritt zurück und wählt welche aus.</p></Hint>
  const item = data.agenda.find((a) => a.id === current) ?? data.agenda.find((a) => !a.discussed) ?? data.agenda[0]
  const idx = data.agenda.indexOf(item)
  const update = (patch: Partial<AgendaItem>) => supabase.from('radar_agenda').update(patch).eq('id', item.id).then()
  const discussedCount = data.agenda.filter((a) => a.discussed).length

  return (
    <div className="flex flex-col gap-3">
      <Hint>
        <p>Ein Thema nach dem anderen. Hilfreich ist:</p>
        <ul className="list-disc list-inside">
          <li>In Ich-Botschaften sprechen („Ich fühle …, ich wünsche mir …“).</li>
          <li>Kurz wiederholen, was ihr gehört habt, bevor ihr antwortet.</li>
          <li>Auch Schönes ansprechen, nicht nur Probleme.</li>
          <li>Eine Pause ist jederzeit okay.</li>
        </ul>
      </Hint>
      <div className="flex gap-1 overflow-x-auto pb-1">
        {data.agenda.map((a) => (
          <button key={a.id} onClick={() => setCurrent(a.id)}
            className={`shrink-0 rounded-full px-3 py-1 text-sm ${a.id === item.id ? 'bg-rose-500 text-white' : a.discussed ? 'bg-rose-200 text-rose-800' : 'bg-white text-rose-800'}`}>
            {a.discussed ? '✓ ' : ''}{a.emoji} {a.title}
          </button>
        ))}
      </div>
      <section className="bg-white rounded-3xl p-4 flex flex-col gap-3 shadow-sm">
        <p className="text-xs text-rose-900/50">Thema {idx + 1} von {data.agenda.length} · {discussedCount} besprochen</p>
        <h2 className="text-xl font-semibold text-rose-700">{item.emoji} {item.title}</h2>
        <SyncedTextarea value={item.notes} onSave={(v) => update({ notes: v })} placeholder="Notizen zu diesem Thema …" rows={5} />
        <button onClick={async () => {
          await update({ discussed: !item.discussed })
          const next = data.agenda.find((a, i) => i > idx && !a.discussed)
          setCurrent(next?.id ?? null)
        }} className={`rounded-2xl py-3 font-semibold ${item.discussed ? 'bg-rose-100 text-rose-700' : 'bg-rose-500 text-white'}`}>
          {item.discussed ? '↺ Doch noch offen' : '✓ Besprochen'}
        </button>
      </section>
    </div>
  )
}

function Actions({ data }: { data: Data }) {
  const { me, byId } = useProfiles()
  const [text, setText] = useState('')
  const [owner, setOwner] = useState<string | null>(null)
  const people = Object.values(byId)

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    await supabase.from('radar_actions').insert({ radar_id: data.radar!.id, text: text.trim(), owner_id: owner })
    setText('')
  }

  return (
    <div className="flex flex-col gap-3">
      <Hint>
        <p>Was nehmt ihr euch bis zum nächsten RADAR konkret vor?</p>
        <p>Klein und machbar ist besser als groß und vage. Wer kümmert sich darum?</p>
      </Hint>
      {data.agenda.some((a) => a.notes) && (
        <details className="bg-white/70 rounded-2xl p-3 text-sm">
          <summary className="cursor-pointer text-rose-700">Notizen aus dem Gespräch</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {data.agenda.filter((a) => a.notes).map((a) => <li key={a.id}><b>{a.emoji} {a.title}:</b> {a.notes}</li>)}
          </ul>
        </details>
      )}
      <form onSubmit={add} className="bg-white rounded-3xl p-3 flex flex-col gap-2 shadow-sm">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="z. B. Jeden Sonntag gemeinsam frühstücken"
          className="rounded-2xl border border-rose-200 px-4 py-3 outline-rose-400" />
        <div className="flex gap-2 items-center flex-wrap">
          {[{ id: null, label: '💑 Beide' }, ...people.map((p) => ({ id: p.id as string | null, label: `${p.avatar_emoji} ${p.display_name}` }))].map((o) => (
            <button type="button" key={o.id ?? 'both'} onClick={() => setOwner(o.id)}
              className={`rounded-full px-3 py-1 text-sm ${owner === o.id ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-800'}`}>{o.label}</button>
          ))}
          <button className="ml-auto rounded-2xl bg-rose-500 text-white px-4 py-2">＋</button>
        </div>
      </form>
      <ul className="flex flex-col gap-2">
        {data.actions.map((a) => (
          <ActionRow key={a.id} action={a} me={me} byId={byId} onDelete={() => supabase.from('radar_actions').delete().eq('id', a.id).then()} />
        ))}
      </ul>
    </div>
  )
}

function Summary({ data }: { data: Data }) {
  const radar = data.radar!
  const navigate = useNavigate()
  const { me, byId } = useProfiles()

  async function reopen() {
    await supabase.from('radars').update({ status: 'in_progress', step: 0, completed_at: null }).eq('id', radar.id)
  }
  async function remove() {
    if (!confirm('Diesen RADAR mit allen Notizen und Aktionspunkten löschen?')) return
    await supabase.from('radars').delete().eq('id', radar.id)
    navigate('/radar')
  }

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <Link to="/radar" className="text-sm text-rose-600">‹ RADAR</Link>
      <h1 className="text-2xl font-bold text-rose-600">💞 RADAR vom {dateLabel(radar.date)}</h1>
      {radar.review_notes && <Block title="🔍 Rückblick"><p className="whitespace-pre-wrap">{radar.review_notes}</p></Block>}
      {data.agenda.length > 0 && (
        <Block title="💬 Besprochen">
          <ul className="flex flex-col gap-2">
            {data.agenda.map((a) => <li key={a.id}><b>{a.emoji} {a.title}</b>{a.notes && <p className="whitespace-pre-wrap text-sm">{a.notes}</p>}</li>)}
          </ul>
        </Block>
      )}
      {data.actions.length > 0 && (
        <Block title="🎯 Aktionspunkte">
          <ul className="flex flex-col gap-2">{data.actions.map((a) => <ActionRow key={a.id} action={a} me={me} byId={byId} />)}</ul>
        </Block>
      )}
      {radar.reconnect_notes && <Block title="💞 Wieder verbinden"><p className="whitespace-pre-wrap">{radar.reconnect_notes}</p></Block>}
      <div className="flex gap-2 justify-center text-sm">
        <button onClick={reopen} className="text-rose-600 underline">Wieder öffnen</button>
        <button onClick={remove} className="text-rose-400 underline">Löschen</button>
      </div>
    </div>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-white/80 rounded-3xl p-4 flex flex-col gap-2">
      <h2 className="font-semibold text-rose-700">{title}</h2>
      {children}
    </section>
  )
}
