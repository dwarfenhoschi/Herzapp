import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useProfiles, type Profile } from '../lib/profiles'
import { supabase } from '../lib/supabase'

type Kind = 'todo' | 'discuss' | 'schedule'
type Item = {
  id: string
  list_kind: Kind
  text: string
  position: number
  created_by: string
  created_at: string
  completed_by: string | null
  completed_at: string | null
}

const LISTS: { kind: Kind; label: string; emoji: string; placeholder: string }[] = [
  { kind: 'todo', label: 'To-do', emoji: '✅', placeholder: 'Was ist zu tun?' },
  { kind: 'discuss', label: 'Besprechen', emoji: '💬', placeholder: 'Worüber wollen wir reden?' },
  { kind: 'schedule', label: 'Planen', emoji: '📅', placeholder: 'Was wollen wir einplanen?' },
]

const fmt = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function Who({ p }: { p?: Profile }) {
  if (!p) return null
  return <span style={{ color: p.color }}>{p.avatar_emoji} {p.display_name}</span>
}

export default function Lists() {
  const { me, byId } = useProfiles()
  const [kind, setKind] = useState<Kind>('todo')
  const [items, setItems] = useState<Item[]>([])
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null)
  const [showDone, setShowDone] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('list_items').select('*').order('position', { ascending: true })
    if (data) setItems(data as Item[])
  }, [])

  useEffect(() => {
    load()
    const channel = supabase
      .channel('list_items')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'list_items' }, () => load())
      .subscribe()
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  const list = items.filter((i) => i.list_kind === kind)
  const open = list.filter((i) => !i.completed_at)
  const done = list.filter((i) => i.completed_at).sort((a, b) => (b.completed_at! > a.completed_at! ? 1 : -1))

  async function add(e: FormEvent) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || !me) return
    setDraft('')
    const temp: Item = {
      id: crypto.randomUUID(), list_kind: kind, text, position: Date.now() / 1000,
      created_by: me.id, created_at: new Date().toISOString(), completed_by: null, completed_at: null,
    }
    setItems((xs) => [...xs, temp])
    await supabase.from('list_items').insert({ id: temp.id, list_kind: kind, text })
  }

  async function toggle(item: Item) {
    const patch = item.completed_at
      ? { completed_at: null, completed_by: null }
      : { completed_at: new Date().toISOString(), completed_by: me?.id ?? null }
    setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, ...patch } : x)))
    await supabase.from('list_items').update(patch).eq('id', item.id)
  }

  async function saveEdit() {
    if (!editing) return
    const text = editing.text.trim()
    setEditing(null)
    if (!text) return
    setItems((xs) => xs.map((x) => (x.id === editing.id ? { ...x, text } : x)))
    await supabase.from('list_items').update({ text }).eq('id', editing.id)
  }

  async function remove(item: Item) {
    if (!confirm(`„${item.text}“ löschen?`)) return
    setItems((xs) => xs.filter((x) => x.id !== item.id))
    await supabase.from('list_items').delete().eq('id', item.id)
  }

  async function moveUp(item: Item) {
    const idx = open.findIndex((x) => x.id === item.id)
    if (idx <= 0) return
    const before = open[idx - 1]
    const prev = open[idx - 2]
    const position = prev ? (prev.position + before.position) / 2 : before.position - 1
    setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, position } : x)).sort((a, b) => a.position - b.position))
    await supabase.from('list_items').update({ position }).eq('id', item.id)
  }

  async function clearDone() {
    if (!confirm(`${done.length} erledigte Einträge löschen?`)) return
    const ids = done.map((d) => d.id)
    setItems((xs) => xs.filter((x) => !ids.includes(x.id)))
    await supabase.from('list_items').delete().in('id', ids)
  }

  const current = LISTS.find((l) => l.kind === kind)!

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <h1 className="text-2xl font-bold text-rose-600">Unsere Listen</h1>

      <div className="grid grid-cols-3 gap-2 bg-white/70 p-1 rounded-2xl">
        {LISTS.map((l) => {
          const count = items.filter((i) => i.list_kind === l.kind && !i.completed_at).length
          return (
            <button key={l.kind} onClick={() => setKind(l.kind)}
              className={`rounded-xl py-2 text-sm font-medium transition ${kind === l.kind ? 'bg-rose-500 text-white shadow' : 'text-rose-800'}`}>
              {l.emoji} {l.label}{count > 0 && <span className="ml-1 opacity-80">({count})</span>}
            </button>
          )
        })}
      </div>

      <form onSubmit={add} className="flex gap-2">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={current.placeholder}
          className="flex-1 rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />
        <button className="rounded-2xl bg-rose-500 text-white px-4 text-xl active:scale-95 transition" aria-label="Hinzufügen">＋</button>
      </form>

      <ul className="flex flex-col gap-2">
        {open.length === 0 && <li className="text-center text-rose-900/50 py-8">Nichts offen 🎉</li>}
        {open.map((item, i) => (
          <li key={item.id} className="bg-white rounded-2xl shadow-sm shadow-rose-100 p-3 flex gap-3 items-start">
            <button onClick={() => toggle(item)} aria-label="Erledigt"
              className="mt-0.5 w-6 h-6 shrink-0 rounded-full border-2 border-rose-300 active:scale-90 transition" />
            <div className="flex-1 min-w-0">
              {editing?.id === item.id ? (
                <input autoFocus value={editing.text} onChange={(e) => setEditing({ id: item.id, text: e.target.value })}
                  onBlur={saveEdit} onKeyDown={(e) => e.key === 'Enter' && saveEdit()}
                  className="w-full border-b border-rose-300 outline-none" />
              ) : (
                <p onClick={() => setEditing({ id: item.id, text: item.text })} className="break-words">{item.text}</p>
              )}
              <p className="text-xs text-rose-900/50 mt-1">
                <Who p={byId[item.created_by]} /> · {fmt.format(new Date(item.created_at))}
              </p>
            </div>
            {i > 0 && <button onClick={() => moveUp(item)} className="text-rose-300 px-1" aria-label="Nach oben">↑</button>}
            <button onClick={() => remove(item)} className="text-rose-300 px-1" aria-label="Löschen">✕</button>
          </li>
        ))}
      </ul>

      {done.length > 0 && (
        <div className="flex flex-col gap-2">
          <button onClick={() => setShowDone((s) => !s)} className="text-sm text-rose-700 text-left">
            {showDone ? '▾' : '▸'} Erledigt ({done.length})
          </button>
          {showDone && (
            <>
              <ul className="flex flex-col gap-2">
                {done.map((item) => (
                  <li key={item.id} className="bg-white/60 rounded-2xl p-3 flex gap-3 items-start">
                    <button onClick={() => toggle(item)} aria-label="Wieder öffnen"
                      className="mt-0.5 w-6 h-6 shrink-0 rounded-full bg-rose-400 text-white text-sm">✓</button>
                    <div className="flex-1 min-w-0">
                      <p className="line-through text-rose-900/50 break-words">{item.text}</p>
                      <p className="text-xs text-rose-900/50 mt-1">
                        <Who p={byId[item.created_by]} /> · erledigt von <Who p={byId[item.completed_by ?? '']} />
                        {' · '}{fmt.format(new Date(item.completed_at!))}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <button onClick={clearDone} className="text-xs text-rose-500 self-end">Erledigte löschen</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
