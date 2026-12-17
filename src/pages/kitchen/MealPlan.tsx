import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { generateShoppingList, type PlanEntry, type Recipe } from '../../lib/kitchen'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'
import { DAYS, dayDate } from '../../lib/week'
import WeekNav, { useWeekParam } from './WeekNav'

export default function MealPlan() {
  const [week, setWeek] = useWeekParam()
  const navigate = useNavigate()
  const [picker, setPicker] = useState<number | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)

  const { data } = useLive(['meal_plan_entries', 'recipes'], async () => {
    const [p, r] = await Promise.all([
      supabase.from('meal_plan_entries').select('*').eq('iso_year', week.year).eq('iso_week', week.week).order('created_at'),
      supabase.from('recipes').select('id, title, image_url, servings').order('title'),
    ])
    return { entries: (p.data ?? []) as PlanEntry[], recipes: (r.data ?? []) as Recipe[] }
  }, [week.year, week.week])

  const recipes = data?.recipes ?? []
  const entries = data?.entries ?? []
  const recipeById = Object.fromEntries(recipes.map((r) => [r.id, r]))

  async function add(recipe: Recipe, day: number | null) {
    setPicker(undefined)
    await supabase.from('meal_plan_entries').insert({ iso_year: week.year, iso_week: week.week, day, recipe_id: recipe.id, servings: recipe.servings })
  }
  const setServings = (e: PlanEntry, s: number) => supabase.from('meal_plan_entries').update({ servings: Math.max(1, s) }).eq('id', e.id).then()
  const moveTo = (e: PlanEntry, day: number | null) => supabase.from('meal_plan_entries').update({ day }).eq('id', e.id).then()
  const remove = (e: PlanEntry) => supabase.from('meal_plan_entries').delete().eq('id', e.id).then()

  async function makeList() {
    setBusy(true)
    await generateShoppingList(week)
    setBusy(false)
    navigate(`/kueche/einkauf?w=${week.year}-${week.week}`)
  }

  const sections: { day: number | null; label: string }[] = [
    { day: null, label: 'Diese Woche' },
    ...DAYS.map((d, i) => ({ day: i + 1, label: `${d}, ${dayDate(week, i + 1)}` })),
  ]

  return (
    <div className="flex flex-col gap-3">
      <WeekNav week={week} onChange={setWeek} />

      {sections.map((s) => {
        const list = entries.filter((e) => e.day === s.day)
        return (
          <section key={s.label} className="bg-white/80 rounded-2xl p-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-rose-700 text-sm">{s.label}</h2>
              <button onClick={() => setPicker(s.day)} className="text-rose-500 text-sm px-2">＋ Rezept</button>
            </div>
            <ul className="flex flex-col gap-2 mt-2 empty:hidden">
              {list.map((e) => {
                const r = recipeById[e.recipe_id]
                return (
                  <li key={e.id} className="bg-white rounded-xl p-2 shadow-sm flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      {r?.image_url ? <img src={r.image_url} alt="" className="w-10 h-10 rounded-lg object-cover" /> : <span className="w-10 text-center text-2xl">🍲</span>}
                      <Link to={`/kueche/rezept/${e.recipe_id}`} className="flex-1 min-w-0 text-sm leading-snug">{r?.title ?? '…'}</Link>
                      <button onClick={() => remove(e)} className="w-9 h-9 shrink-0 rounded-full bg-rose-50 text-rose-500" aria-label="Aus dem Wochenplan entfernen">🗑️</button>
                    </div>
                    <div className="flex items-center gap-2">
                      <select value={e.day ?? ''} onChange={(ev) => moveTo(e, ev.target.value ? Number(ev.target.value) : null)}
                        className="flex-1 rounded-lg border border-rose-200 bg-white px-2 py-1 text-sm" aria-label="Tag">
                        <option value="">Ganze Woche</option>
                        {DAYS.map((d, i) => <option key={d} value={i + 1}>{d}, {dayDate(week, i + 1)}</option>)}
                      </select>
                      <button onClick={() => setServings(e, e.servings - 1)} className="w-7 h-7 rounded-full bg-rose-50">−</button>
                      <span className="text-xs w-14 text-center">{e.servings} Port.</span>
                      <button onClick={() => setServings(e, e.servings + 1)} className="w-7 h-7 rounded-full bg-rose-50">＋</button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      <button onClick={makeList} disabled={busy || entries.length === 0}
        className="sticky bottom-24 rounded-2xl bg-rose-500 text-white py-3 font-semibold shadow-lg shadow-rose-300 disabled:opacity-50">
        {busy ? 'Einen Moment …' : '🛒 Einkaufsliste erstellen'}
      </button>

      {picker !== undefined && (
        <div className="fixed inset-0 z-20 bg-rose-950/30 flex items-end" onClick={() => setPicker(undefined)}>
          <RecipePicker recipes={recipes} onPick={(r) => add(r, picker)} />
        </div>
      )}
    </div>
  )
}

function RecipePicker({ recipes, onPick }: { recipes: Recipe[]; onPick: (r: Recipe) => void }) {
  const [q, setQ] = useState('')
  const list = recipes.filter((r) => r.title.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="bg-rose-50 w-full max-h-[75vh] rounded-t-3xl p-4 flex flex-col gap-3 pb-24" onClick={(e) => e.stopPropagation()}>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rezept suchen …"
        className="rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />
      <ul className="overflow-y-auto flex flex-col gap-2">
        {list.map((r) => (
          <li key={r.id}>
            <button onClick={() => onPick(r)} className="w-full text-left bg-white rounded-xl p-3 shadow-sm">{r.title}</button>
          </li>
        ))}
        {list.length === 0 && <li className="text-center text-rose-900/50 py-4">Keine Rezepte gefunden.</li>}
      </ul>
    </div>
  )
}
