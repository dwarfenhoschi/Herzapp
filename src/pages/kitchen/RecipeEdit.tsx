import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { formatAmount } from '../../lib/ingredients'
import { saveIngredients, type Ingredient } from '../../lib/kitchen'
import { supabase } from '../../lib/supabase'

type Form = { title: string; image_url: string; source_url: string; servings: number; ingredients: string; instructions: string; notes: string }
const empty: Form = { title: '', image_url: '', source_url: '', servings: 2, ingredients: '', instructions: '', notes: '' }

const field = 'w-full rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400'

export default function RecipeEdit() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [form, setForm] = useState<Form>(empty)
  const [importUrl, setImportUrl] = useState('')
  const [importing, setImporting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!id) return
    Promise.all([
      supabase.from('recipes').select('*').eq('id', id).single(),
      supabase.from('recipe_ingredients').select('*').eq('recipe_id', id).order('position'),
    ]).then(([r, i]) => {
      if (!r.data) return
      setForm({
        title: r.data.title, image_url: r.data.image_url ?? '', source_url: r.data.source_url ?? '', servings: r.data.servings,
        instructions: r.data.instructions, notes: r.data.notes,
        ingredients: ((i.data ?? []) as Ingredient[]).map((x) => `${formatAmount(x.amount, x.unit)} ${x.name}`.trim()).join('\n'),
      })
    })
  }, [id])

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  async function runImport() {
    if (!importUrl.trim()) return
    setImporting(true)
    setMessage(null)
    const { data, error } = await supabase.functions.invoke('import-recipe', { body: { url: importUrl.trim() } })
    setImporting(false)
    if (error || data?.error) {
      setMessage(data?.error ?? 'Import fehlgeschlagen. Ihr könnt das Rezept von Hand eintragen.')
      return
    }
    if (!data.found) {
      setForm((f) => ({ ...f, title: f.title || data.title, source_url: data.source_url }))
      setMessage('Auf dieser Seite wurden keine Rezeptdaten gefunden. Bitte den Rest von Hand ergänzen.')
      return
    }
    setForm({
      title: data.title, image_url: data.image_url ?? '', source_url: data.source_url, servings: data.servings ?? 2,
      ingredients: (data.ingredients as string[]).join('\n'), instructions: data.instructions ?? '', notes: form.notes,
    })
    setMessage('Rezept importiert ✨ Bitte kurz prüfen und speichern.')
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    const row = {
      title: form.title.trim(), image_url: form.image_url.trim() || null, source_url: form.source_url.trim() || null,
      servings: form.servings, instructions: form.instructions.trim(), notes: form.notes.trim(),
    }
    let recipeId = id
    if (id) {
      await supabase.from('recipes').update(row).eq('id', id)
    } else {
      const { data, error } = await supabase.from('recipes').insert(row).select('id').single()
      if (error || !data) {
        setSaving(false)
        setMessage('Speichern fehlgeschlagen.')
        return
      }
      recipeId = data.id
    }
    await saveIngredients(recipeId!, form.ingredients.split('\n'))
    navigate(`/kueche/rezept/${recipeId}`, { replace: true })
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold text-rose-600">{id ? 'Rezept bearbeiten' : 'Neues Rezept'}</h1>

      <div className="bg-rose-50 border border-rose-200 rounded-3xl p-3 flex flex-col gap-2">
        <label className="text-sm font-medium text-rose-700">Von einer Webseite importieren</label>
        <div className="flex gap-2">
          <input value={importUrl} onChange={(e) => setImportUrl(e.target.value)} placeholder="https://www.chefkoch.de/…" type="url"
            className="flex-1 rounded-xl border border-rose-200 bg-white px-3 py-2 outline-rose-400" />
          <button type="button" onClick={runImport} disabled={importing} className="rounded-xl bg-rose-500 text-white px-3 disabled:opacity-50">
            {importing ? '…' : 'Import'}
          </button>
        </div>
        {message && <p className="text-sm text-rose-800">{message}</p>}
      </div>

      <input required value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Titel" className={field} />
      <div className="flex gap-2 items-center">
        <label className="text-sm text-rose-800 shrink-0">Portionen</label>
        <input type="number" min={1} value={form.servings} onChange={(e) => set('servings', Math.max(1, Number(e.target.value)))} className={field} />
      </div>
      <label className="text-sm text-rose-800">Zutaten (eine pro Zeile, z. B. „200 g Mehl“)</label>
      <textarea value={form.ingredients} onChange={(e) => set('ingredients', e.target.value)} rows={8} className={field} />
      <label className="text-sm text-rose-800">Zubereitung</label>
      <textarea value={form.instructions} onChange={(e) => set('instructions', e.target.value)} rows={8} className={field} />
      <label className="text-sm text-rose-800">Notizen</label>
      <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={3} className={field} />
      <input value={form.image_url} onChange={(e) => set('image_url', e.target.value)} placeholder="Bild-URL (optional)" className={field} />
      <input value={form.source_url} onChange={(e) => set('source_url', e.target.value)} placeholder="Quelle (optional)" className={field} />

      <div className="flex gap-2 sticky bottom-24">
        <button type="button" onClick={() => navigate(-1)} className="rounded-2xl bg-white px-4 py-3 shadow">Abbrechen</button>
        <button disabled={saving} className="flex-1 rounded-2xl bg-rose-500 text-white py-3 font-semibold shadow-lg shadow-rose-300 disabled:opacity-50">
          {saving ? 'Speichern …' : 'Speichern 💕'}
        </button>
      </div>
    </form>
  )
}
