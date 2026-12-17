import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Recipe, RecipeTag, Tag } from '../../lib/kitchen'
import { useProfiles } from '../../lib/profiles'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'
import TagChip from './TagChip'

async function load() {
  const [r, t, rt] = await Promise.all([
    supabase.from('recipes').select('*').order('title'),
    supabase.from('tags').select('*').order('name'),
    supabase.from('recipe_tags').select('recipe_id, tag_id'),
  ])
  return { recipes: (r.data ?? []) as Recipe[], tags: (t.data ?? []) as Tag[], recipeTags: (rt.data ?? []) as RecipeTag[] }
}

export default function Recipes() {
  const { byId } = useProfiles()
  const { data } = useLive(['recipes', 'tags', 'recipe_tags'], load)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string[]>([])

  if (!data) return <p className="text-center py-10 animate-pulse">🍝</p>
  const { recipes, tags, recipeTags } = data
  const tagsOf = (id: string) => recipeTags.filter((rt) => rt.recipe_id === id).map((rt) => rt.tag_id)
  const visible = recipes.filter((r) => {
    if (query && !r.title.toLowerCase().includes(query.toLowerCase())) return false
    const ts = tagsOf(r.id)
    return filter.every((f) => ts.includes(f))
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rezept suchen …"
          className="flex-1 rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />
        <Link to="/kueche/neu" className="rounded-2xl bg-rose-500 text-white px-4 flex items-center font-semibold active:scale-95 transition">＋ Neu</Link>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((t) => (
            <TagChip key={t.id} tag={t} owner={byId[t.owner_id]} active={filter.includes(t.id)}
              onClick={() => setFilter((f) => (f.includes(t.id) ? f.filter((x) => x !== t.id) : [...f, t.id]))} />
          ))}
        </div>
      )}

      {visible.length === 0 && (
        <p className="text-center text-rose-900/50 py-10">
          {recipes.length === 0 ? 'Noch keine Rezepte. Fügt euer erstes Lieblingsrezept hinzu! 💕' : 'Kein Rezept passt zum Filter.'}
        </p>
      )}

      <ul className="grid grid-cols-2 gap-3">
        {visible.map((r) => (
          <li key={r.id}>
            <Link to={`/kueche/rezept/${r.id}`} className="block bg-white rounded-2xl overflow-hidden shadow-sm shadow-rose-100 active:scale-95 transition">
              {r.image_url
                ? <img src={r.image_url} alt="" className="w-full aspect-[4/3] object-cover" loading="lazy" />
                : <div className="w-full aspect-[4/3] bg-rose-100 flex items-center justify-center text-4xl">🍲</div>}
              <div className="p-2">
                <p className="font-medium text-sm leading-snug line-clamp-2">{r.title}</p>
                <p className="text-xs mt-1 truncate">
                  {tagsOf(r.id).map((id) => {
                    const t = tags.find((x) => x.id === id)
                    return t ? <span key={id} className="mr-1" style={{ color: byId[t.owner_id]?.color }}>#{t.name}</span> : null
                  })}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
