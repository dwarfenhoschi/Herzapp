import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { formatAmount } from '../../lib/ingredients'
import type { Ingredient, Recipe, RecipeTag, Tag } from '../../lib/kitchen'
import { useProfiles } from '../../lib/profiles'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'
import { DAYS, isoWeekOf, shiftWeek, weekLabel } from '../../lib/week'
import TagChip from './TagChip'

export default function RecipeDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { me, byId } = useProfiles()
  const [newTag, setNewTag] = useState('')
  const [planOpen, setPlanOpen] = useState(false)

  const { data } = useLive(['recipes', 'recipe_ingredients', 'tags', 'recipe_tags'], async () => {
    const [r, i, t, rt] = await Promise.all([
      supabase.from('recipes').select('*').eq('id', id).maybeSingle(),
      supabase.from('recipe_ingredients').select('*').eq('recipe_id', id).order('position'),
      supabase.from('tags').select('*').order('name'),
      supabase.from('recipe_tags').select('recipe_id, tag_id').eq('recipe_id', id),
    ])
    return { recipe: r.data as Recipe | null, ingredients: (i.data ?? []) as Ingredient[], tags: (t.data ?? []) as Tag[], recipeTags: (rt.data ?? []) as RecipeTag[] }
  }, [id])

  if (!data) return <p className="text-center py-10 animate-pulse">🍝</p>
  const { recipe, ingredients, tags, recipeTags } = data
  if (!recipe) return <p className="text-center py-10">Rezept nicht gefunden. <Link to="/kueche" className="underline">Zurück</Link></p>

  const applied = new Set(recipeTags.map((rt) => rt.tag_id))
  const myTags = tags.filter((t) => t.owner_id === me?.id)
  const othersApplied = tags.filter((t) => t.owner_id !== me?.id && applied.has(t.id))

  async function toggleTag(tag: Tag) {
    if (applied.has(tag.id)) await supabase.from('recipe_tags').delete().eq('recipe_id', id).eq('tag_id', tag.id)
    else await supabase.from('recipe_tags').insert({ recipe_id: id, tag_id: tag.id })
  }

  async function addTag(e: FormEvent) {
    e.preventDefault()
    const name = newTag.trim()
    if (!name) return
    setNewTag('')
    const existing = myTags.find((t) => t.name.toLowerCase() === name.toLowerCase())
    const tagId = existing?.id ?? (await supabase.from('tags').insert({ name }).select('id').single()).data?.id
    if (tagId && !applied.has(tagId)) await supabase.from('recipe_tags').insert({ recipe_id: id, tag_id: tagId })
  }

  async function remove() {
    if (!confirm(`„${recipe!.title}“ wirklich löschen? Es verschwindet auch aus allen Wochenplänen.`)) return
    await supabase.from('recipes').delete().eq('id', id)
    navigate('/kueche')
  }

  return (
    <div className="flex flex-col gap-4">
      {recipe.image_url && <img src={recipe.image_url} alt="" className="w-full aspect-video object-cover rounded-3xl shadow" />}
      <div>
        <h1 className="text-2xl font-bold text-rose-700">{recipe.title}</h1>
        <p className="text-xs text-rose-900/50 mt-1">
          {recipe.servings} Portionen · hinzugefügt von {byId[recipe.created_by]?.avatar_emoji} {byId[recipe.created_by]?.display_name}
          {recipe.source_url && <> · <a href={recipe.source_url} target="_blank" rel="noreferrer" className="underline">Quelle</a></>}
        </p>
      </div>

      <div className="flex gap-2">
        <button onClick={() => setPlanOpen((o) => !o)} className="flex-1 rounded-2xl bg-rose-500 text-white py-3 font-semibold active:scale-95 transition">🗓️ In den Wochenplan</button>
        <Link to={`/kueche/rezept/${id}/bearbeiten`} className="rounded-2xl bg-white px-4 flex items-center shadow-sm">✏️</Link>
        <button onClick={remove} className="rounded-2xl bg-white px-4 shadow-sm">🗑️</button>
      </div>

      {planOpen && <AddToPlan recipe={recipe} onDone={() => setPlanOpen(false)} />}

      <section className="bg-white rounded-3xl p-4 flex flex-col gap-3">
        <h2 className="font-semibold text-rose-700">Tags</h2>
        <div className="flex flex-wrap gap-2">
          {myTags.map((t) => <TagChip key={t.id} tag={t} owner={me ?? undefined} active={applied.has(t.id)} onClick={() => toggleTag(t)} />)}
          {othersApplied.map((t) => <TagChip key={t.id} tag={t} owner={byId[t.owner_id]} />)}
        </div>
        <form onSubmit={addTag} className="flex gap-2">
          <input value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="Neuer Tag …"
            className="flex-1 rounded-xl border border-rose-200 px-3 py-2 text-sm outline-rose-400" />
          <button className="rounded-xl bg-rose-100 text-rose-700 px-3 text-sm">＋</button>
        </form>
      </section>

      <section className="bg-white rounded-3xl p-4">
        <h2 className="font-semibold text-rose-700 mb-2">Zutaten</h2>
        <ul className="flex flex-col gap-1">
          {ingredients.map((i) => (
            <li key={i.id} className="flex gap-3">
              <span className="w-20 shrink-0 text-right text-rose-900/60">{formatAmount(i.amount, i.unit)}</span>
              <span>{i.name}</span>
            </li>
          ))}
          {ingredients.length === 0 && <li className="text-rose-900/50">Keine Zutaten eingetragen.</li>}
        </ul>
      </section>

      {recipe.instructions && (
        <section className="bg-white rounded-3xl p-4">
          <h2 className="font-semibold text-rose-700 mb-2">Zubereitung</h2>
          <ol className="flex flex-col gap-3 list-decimal list-inside">
            {recipe.instructions.split(/\n\s*\n|\n/).filter((s) => s.trim()).map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </section>
      )}

      {recipe.notes && (
        <section className="bg-white rounded-3xl p-4">
          <h2 className="font-semibold text-rose-700 mb-2">Notizen</h2>
          <p className="whitespace-pre-wrap">{recipe.notes}</p>
        </section>
      )}
    </div>
  )
}

function AddToPlan({ recipe, onDone }: { recipe: Recipe; onDone: () => void }) {
  const now = isoWeekOf(new Date())
  const [offset, setOffset] = useState(0)
  const [day, setDay] = useState<number | null>(null)
  const [servings, setServings] = useState(recipe.servings)
  const week = shiftWeek(now, offset)

  async function add() {
    await supabase.from('meal_plan_entries').insert({ iso_year: week.year, iso_week: week.week, day, recipe_id: recipe.id, servings })
    onDone()
  }

  return (
    <section className="bg-rose-50 border border-rose-200 rounded-3xl p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button onClick={() => setOffset((o) => o - 1)} className="px-3 text-xl">‹</button>
        <span className="font-medium">{weekLabel(week)}</span>
        <button onClick={() => setOffset((o) => o + 1)} className="px-3 text-xl">›</button>
      </div>
      <div className="flex flex-wrap gap-1 justify-center">
        <button onClick={() => setDay(null)} className={`rounded-full px-3 py-1 text-sm ${day === null ? 'bg-rose-500 text-white' : 'bg-white'}`}>Ganze Woche</button>
        {DAYS.map((d, i) => (
          <button key={d} onClick={() => setDay(i + 1)} className={`rounded-full px-3 py-1 text-sm ${day === i + 1 ? 'bg-rose-500 text-white' : 'bg-white'}`}>{d}</button>
        ))}
      </div>
      <div className="flex items-center justify-center gap-4">
        <button onClick={() => setServings((s) => Math.max(1, s - 1))} className="w-9 h-9 rounded-full bg-white text-xl">−</button>
        <span>{servings} Portionen</span>
        <button onClick={() => setServings((s) => s + 1)} className="w-9 h-9 rounded-full bg-white text-xl">＋</button>
      </div>
      <button onClick={add} className="rounded-2xl bg-rose-500 text-white py-2 font-semibold">Hinzufügen 💕</button>
    </section>
  )
}
