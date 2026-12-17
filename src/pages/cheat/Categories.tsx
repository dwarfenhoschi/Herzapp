import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { CheatCategory, CheatTool } from '../../lib/cheat'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'

export default function Categories() {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('💡')
  const [query, setQuery] = useState('')

  const { data } = useLive(['cheat_categories', 'cheat_tools'], async () => {
    const [c, t] = await Promise.all([
      supabase.from('cheat_categories').select('*').order('position'),
      supabase.from('cheat_tools').select('id, category_id, title, description').order('position'),
    ])
    return { categories: (c.data ?? []) as CheatCategory[], tools: (t.data ?? []) as CheatTool[] }
  })

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await supabase.from('cheat_categories').insert({ name: name.trim(), emoji: emoji || '💡' })
    setName('')
    setEmoji('💡')
    setAdding(false)
  }

  const categories = data?.categories ?? []
  const tools = data?.tools ?? []
  const q = query.trim().toLowerCase()
  const hits = q ? tools.filter((t) => t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)) : []

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-rose-600">🧰 Spickzettel</h1>
        <p className="text-sm text-rose-900/60">Was hilft uns, wenn es gerade schwierig ist?</p>
      </div>

      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Werkzeug suchen …"
        className="rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />

      {q ? (
        <ul className="flex flex-col gap-2">
          {hits.map((t) => (
            <li key={t.id}>
              <Link to={`/spickzettel/werkzeug/${t.id}`} className="block bg-white rounded-2xl p-3 shadow-sm">
                <p className="font-medium">{t.title}</p>
                <p className="text-xs text-rose-900/50">{categories.find((c) => c.id === t.category_id)?.name}</p>
              </Link>
            </li>
          ))}
          {hits.length === 0 && <li className="text-center text-rose-900/50 py-6">Nichts gefunden.</li>}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {categories.map((c) => {
            const count = tools.filter((t) => t.category_id === c.id).length
            return (
              <li key={c.id}>
                <Link to={`/spickzettel/${c.id}`} className="aspect-square bg-white rounded-3xl shadow-lg shadow-rose-100 flex flex-col items-center justify-center gap-2 p-3 text-center active:scale-95 transition">
                  <span className="text-5xl">{c.emoji}</span>
                  <span className="font-semibold text-rose-800 leading-tight">{c.name}</span>
                  <span className="text-xs text-rose-900/50">{count} {count === 1 ? 'Werkzeug' : 'Werkzeuge'}</span>
                </Link>
              </li>
            )
          })}
          <li>
            {adding ? (
              <form onSubmit={add} className="aspect-square bg-white rounded-3xl p-3 flex flex-col gap-2 justify-center">
                <input value={emoji} onChange={(e) => setEmoji(e.target.value)} className="text-center text-3xl rounded-xl border border-rose-200" aria-label="Emoji" />
                <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="rounded-xl border border-rose-200 px-2 py-1 text-sm" />
                <div className="flex gap-1">
                  <button type="button" onClick={() => setAdding(false)} className="flex-1 rounded-xl bg-rose-50 text-sm py-1">✕</button>
                  <button className="flex-1 rounded-xl bg-rose-500 text-white text-sm py-1">＋</button>
                </div>
              </form>
            ) : (
              <button onClick={() => setAdding(true)} className="w-full aspect-square rounded-3xl border-2 border-dashed border-rose-300 text-rose-400 flex flex-col items-center justify-center gap-1">
                <span className="text-4xl">＋</span>
                <span className="text-sm">Neue Kategorie</span>
              </button>
            )}
          </li>
        </ul>
      )}
    </div>
  )
}
