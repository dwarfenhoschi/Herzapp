import { ingredientKey, parseIngredient, type ParsedIngredient } from './ingredients'
import { supabase } from './supabase'
import type { Week } from './week'

export type Recipe = {
  id: string
  title: string
  source_url: string | null
  image_url: string | null
  servings: number
  instructions: string
  notes: string
  created_by: string
  created_at: string
}
export type Ingredient = { id: string; recipe_id: string; position: number; amount: number | null; unit: string | null; name: string; category: string }
export type Tag = { id: string; owner_id: string; name: string }
export type RecipeTag = { recipe_id: string; tag_id: string }
export type PlanEntry = { id: string; iso_year: number; iso_week: number; day: number | null; recipe_id: string; servings: number; created_by: string }
export type ShoppingItem = {
  id: string
  iso_year: number
  iso_week: number
  name: string
  amount: number | null
  unit: string | null
  category: string
  source: 'plan' | 'manual'
  recipe_titles: string[]
  status: 'none' | 'have' | 'will_buy' | 'bought'
  status_by: string | null
  status_at: string | null
  created_by: string
}

export async function saveIngredients(recipeId: string, lines: string[]) {
  await supabase.from('recipe_ingredients').delete().eq('recipe_id', recipeId)
  const rows = lines
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l, position) => ({ recipe_id: recipeId, position, ...parseIngredient(l) }))
  if (rows.length) await supabase.from('recipe_ingredients').insert(rows)
}

type Aggregated = ParsedIngredient & { recipe_titles: string[] }

// Rebuild the plan-based part of a week's shopping list, keeping statuses of items that stay.
export async function generateShoppingList(week: Week) {
  const { data: plan } = await supabase
    .from('meal_plan_entries')
    .select('servings, recipes(title, servings, recipe_ingredients(amount, unit, name, category))')
    .eq('iso_year', week.year)
    .eq('iso_week', week.week)

  const agg = new Map<string, Aggregated>()
  for (const entry of (plan ?? []) as unknown as {
    servings: number
    recipes: { title: string; servings: number; recipe_ingredients: ParsedIngredient[] } | null
  }[]) {
    const r = entry.recipes
    if (!r) continue
    const factor = entry.servings / (r.servings || 1)
    for (const ing of r.recipe_ingredients) {
      const key = ingredientKey(ing.name, ing.unit)
      const prev = agg.get(key)
      const amount = ing.amount === null ? null : ing.amount * factor
      if (prev) {
        prev.amount = prev.amount === null || amount === null ? prev.amount ?? amount : prev.amount + amount
        if (!prev.recipe_titles.includes(r.title)) prev.recipe_titles.push(r.title)
      } else {
        agg.set(key, { ...ing, amount, recipe_titles: [r.title] })
      }
    }
  }

  const { data: existing } = await supabase
    .from('shopping_items')
    .select('id, name, unit')
    .eq('iso_year', week.year)
    .eq('iso_week', week.week)
    .eq('source', 'plan')

  const existingByKey = new Map((existing ?? []).map((e) => [ingredientKey(e.name, e.unit), e.id as string]))
  const toDelete = [...existingByKey.entries()].filter(([k]) => !agg.has(k)).map(([, id]) => id)
  if (toDelete.length) await supabase.from('shopping_items').delete().in('id', toDelete)

  const inserts = []
  for (const [key, a] of agg) {
    const fields = { name: a.name, amount: a.amount, unit: a.unit, category: a.category, recipe_titles: a.recipe_titles }
    const id = existingByKey.get(key)
    if (id) await supabase.from('shopping_items').update(fields).eq('id', id)
    else inserts.push({ ...fields, iso_year: week.year, iso_week: week.week, source: 'plan' })
  }
  if (inserts.length) await supabase.from('shopping_items').insert(inserts)
}
