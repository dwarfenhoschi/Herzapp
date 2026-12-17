import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { removeToolFiles, type CheatCategory, type CheatTool } from '../../lib/cheat'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'

export default function CategoryView() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [editing, setEditing] = useState<{ name: string; emoji: string } | null>(null)

  const { data } = useLive(['cheat_categories', 'cheat_tools', 'cheat_media'], async () => {
    const [c, t, m] = await Promise.all([
      supabase.from('cheat_categories').select('*').eq('id', id).maybeSingle(),
      supabase.from('cheat_tools').select('*').eq('category_id', id).order('position'),
      supabase.from('cheat_media').select('tool_id, kind'),
    ])
    return { category: c.data as CheatCategory | null, tools: (t.data ?? []) as CheatTool[], media: (m.data ?? []) as { tool_id: string; kind: string }[] }
  }, [id])

  if (!data) return <p className="text-center py-10 animate-pulse">🧰</p>
  const { category, tools, media } = data
  if (!category) return <p className="text-center py-10">Kategorie nicht gefunden. <Link to="/spickzettel" className="underline">Zurück</Link></p>

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    const { data: t } = await supabase.from('cheat_tools').insert({ category_id: id, title: title.trim() }).select('id').single()
    setTitle('')
    if (t) navigate(`/spickzettel/werkzeug/${t.id}?bearbeiten=1`)
  }

  async function saveCategory() {
    if (!editing?.name.trim()) return setEditing(null)
    await supabase.from('cheat_categories').update({ name: editing.name.trim(), emoji: editing.emoji || '💡' }).eq('id', id)
    setEditing(null)
  }

  async function removeCategory() {
    if (!confirm(`Kategorie „${category!.name}“ mit ${tools.length} Werkzeugen löschen?`)) return
    await removeToolFiles(tools.map((t) => t.id))
    await supabase.from('cheat_categories').delete().eq('id', id)
    navigate('/spickzettel')
  }

  async function moveUp(i: number) {
    if (i === 0) return
    const position = i > 1 ? (tools[i - 2].position + tools[i - 1].position) / 2 : tools[i - 1].position - 1
    await supabase.from('cheat_tools').update({ position }).eq('id', tools[i].id)
  }

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <Link to="/spickzettel" className="text-sm text-rose-600">‹ Spickzettel</Link>

      {editing ? (
        <div className="flex gap-2">
          <input value={editing.emoji} onChange={(e) => setEditing({ ...editing, emoji: e.target.value })} className="w-14 text-center text-2xl rounded-2xl border border-rose-200 bg-white" />
          <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="flex-1 rounded-2xl border border-rose-200 bg-white px-3" />
          <button onClick={saveCategory} className="rounded-2xl bg-rose-500 text-white px-4">✓</button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-rose-600 flex-1">{category.emoji} {category.name}</h1>
          <button onClick={() => setEditing({ name: category.name, emoji: category.emoji })} aria-label="Umbenennen">✏️</button>
          <button onClick={removeCategory} aria-label="Löschen">🗑️</button>
        </div>
      )}

      <ul className="flex flex-col gap-2">
        {tools.map((t, i) => {
          const m = media.filter((x) => x.tool_id === t.id)
          return (
            <li key={t.id} className="flex items-center gap-2">
              <Link to={`/spickzettel/werkzeug/${t.id}`} className="flex-1 bg-white rounded-2xl p-4 shadow-sm active:scale-[0.98] transition">
                <p className="font-semibold text-rose-800">{t.title}</p>
                {t.description && <p className="text-sm text-rose-900/60 line-clamp-2 mt-1">{t.description}</p>}
                {m.length > 0 && (
                  <p className="text-xs text-rose-900/40 mt-1">
                    {m.some((x) => x.kind === 'photo') && '📷 '}{m.some((x) => x.kind === 'video') && '🎬 '}{m.some((x) => x.kind === 'link') && '🔗'}
                  </p>
                )}
              </Link>
              {i > 0 && <button onClick={() => moveUp(i)} className="text-rose-300 px-1" aria-label="Nach oben">↑</button>}
            </li>
          )
        })}
        {tools.length === 0 && <li className="text-center text-rose-900/50 py-6">Noch keine Werkzeuge in dieser Kategorie.</li>}
      </ul>

      <form onSubmit={add} className="flex gap-2">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Neues Werkzeug …"
          className="flex-1 rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />
        <button className="rounded-2xl bg-rose-500 text-white px-4 text-xl">＋</button>
      </form>
    </div>
  )
}
