import { useState, type FormEvent } from 'react'
import { CATEGORY_ORDER, categorize, formatAmount, parseIngredient } from '../../lib/ingredients'
import { generateShoppingList, type ShoppingItem } from '../../lib/kitchen'
import { useProfiles } from '../../lib/profiles'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'
import WeekNav, { useWeekParam } from './WeekNav'

const STATUSES = [
  { value: 'have', emoji: '🏠', label: 'Hab ich' },
  { value: 'will_buy', emoji: '🛒', label: 'Kauf ich' },
  { value: 'bought', emoji: '✅', label: 'Gekauft' },
] as const

export default function Shopping() {
  const [week, setWeek] = useWeekParam()
  const { me, byId } = useProfiles()
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)

  const { data, setData } = useLive(['shopping_items'], async () => {
    const { data } = await supabase.from('shopping_items').select('*').eq('iso_year', week.year).eq('iso_week', week.week).order('name')
    return (data ?? []) as ShoppingItem[]
  }, [week.year, week.week])
  const items = data ?? []

  async function setStatus(item: ShoppingItem, status: ShoppingItem['status']) {
    const next = item.status === status ? 'none' : status
    const patch = { status: next, status_by: next === 'none' ? null : me?.id ?? null, status_at: next === 'none' ? null : new Date().toISOString() }
    setData(items.map((i) => (i.id === item.id ? { ...i, ...patch } : i)))
    await supabase.from('shopping_items').update(patch).eq('id', item.id)
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!draft.trim()) return
    const p = parseIngredient(draft)
    setDraft('')
    await supabase.from('shopping_items').insert({ iso_year: week.year, iso_week: week.week, name: p.name, amount: p.amount, unit: p.unit, category: categorize(p.name), source: 'manual' })
  }

  async function remove(item: ShoppingItem) {
    setData(items.filter((i) => i.id !== item.id))
    await supabase.from('shopping_items').delete().eq('id', item.id)
  }

  async function refresh() {
    setBusy(true)
    await generateShoppingList(week)
    setBusy(false)
  }

  const groups = CATEGORY_ORDER.map((cat) => ({
    cat,
    list: items.filter((i) => i.category === cat).sort((a, b) => Number(a.status === 'bought' || a.status === 'have') - Number(b.status === 'bought' || b.status === 'have')),
  })).filter((g) => g.list.length)
  const openCount = items.filter((i) => i.status === 'none' || i.status === 'will_buy').length

  return (
    <div className="flex flex-col gap-3">
      <WeekNav week={week} onChange={setWeek} />

      <div className="flex gap-2">
        <form onSubmit={add} className="flex-1 flex gap-2">
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="z. B. 1 l Milch"
            className="flex-1 min-w-0 rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />
          <button className="rounded-2xl bg-rose-500 text-white px-4 text-xl" aria-label="Hinzufügen">＋</button>
        </form>
        <button onClick={refresh} disabled={busy} className="rounded-2xl bg-white px-3 shadow-sm text-xl disabled:opacity-50" aria-label="Aus Wochenplan aktualisieren" title="Aus Wochenplan aktualisieren">
          {busy ? '…' : '🔄'}
        </button>
      </div>

      {items.length > 0 && <p className="text-sm text-rose-900/60 text-center">{openCount === 0 ? 'Alles erledigt! 🎉' : `Noch ${openCount} offen`}</p>}
      {items.length === 0 && (
        <p className="text-center text-rose-900/50 py-10">Die Liste ist leer. Plant Rezepte für diese Woche und tippt auf 🔄, oder fügt etwas von Hand hinzu.</p>
      )}

      {groups.map((g) => (
        <section key={g.cat}>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-rose-700/70 mb-1 px-1">{g.cat}</h2>
          <ul className="flex flex-col gap-2">
            {g.list.map((item) => {
              const done = item.status === 'bought' || item.status === 'have'
              const who = item.status_by ? byId[item.status_by] : undefined
              return (
                <li key={item.id} className={`bg-white rounded-2xl p-3 shadow-sm flex flex-col gap-2 ${done ? 'opacity-60' : ''}`}>
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className={done ? 'line-through' : ''}>
                        <span className="font-medium">{item.name}</span>
                        {(item.amount !== null || item.unit) && <span className="text-rose-900/60"> · {formatAmount(item.amount, item.unit)}</span>}
                      </p>
                      {item.recipe_titles.length > 0 && <p className="text-xs text-rose-900/40 truncate">für {item.recipe_titles.join(', ')}</p>}
                    </div>
                    {item.source === 'manual' && <button onClick={() => remove(item)} className="text-rose-300 px-1" aria-label="Löschen">✕</button>}
                  </div>
                  <div className="flex gap-1 items-center">
                    {STATUSES.map((s) => (
                      <button key={s.value} onClick={() => setStatus(item, s.value)}
                        className={`rounded-full px-2 py-1 text-xs transition active:scale-95 ${item.status === s.value ? 'bg-rose-500 text-white' : 'bg-rose-50 text-rose-800'}`}>
                        {s.emoji} {s.label}
                      </button>
                    ))}
                    {who && <span className="ml-auto text-xs" style={{ color: who.color }}>{who.avatar_emoji}</span>}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
