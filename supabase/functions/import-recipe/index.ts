// Fetches a recipe web page and reads its schema.org Recipe data (JSON-LD).
// Called from the app with the signed-in user's JWT (verify_jwt = true).

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

type Node = Record<string, unknown>

function isRecipe(n: Node): boolean {
  const t = n['@type']
  return t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))
}

function findRecipe(data: unknown): Node | null {
  if (!data || typeof data !== 'object') return null
  if (Array.isArray(data)) {
    for (const d of data) {
      const r = findRecipe(d)
      if (r) return r
    }
    return null
  }
  const n = data as Node
  if (isRecipe(n)) return n
  if (n['@graph']) return findRecipe(n['@graph'])
  if (n.mainEntity) return findRecipe(n.mainEntity)
  return null
}

const decode = (s: string) =>
  s.replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/\s+/g, ' ').trim()

function text(v: unknown): string {
  if (typeof v === 'string') return decode(v)
  if (typeof v === 'number') return String(v)
  return ''
}

function image(v: unknown): string | null {
  if (!v) return null
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return image(v[0])
  if (typeof v === 'object') return text((v as Node).url) || null
  return null
}

function servings(v: unknown): number | null {
  const s = Array.isArray(v) ? v.map(text).join(' ') : text(v)
  const m = s.match(/\d+/)
  return m ? Number(m[0]) : null
}

function steps(v: unknown): string[] {
  if (!v) return []
  if (typeof v === 'string') return decode(v).split(/\n+/).map((s) => s.trim()).filter(Boolean)
  if (Array.isArray(v)) return v.flatMap(steps)
  if (typeof v === 'object') {
    const n = v as Node
    if (n.itemListElement) return steps(n.itemListElement)
    const t = text(n.text) || text(n.name)
    return t ? [t] : []
  }
  return []
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  let url: URL
  try {
    const body = await req.json()
    url = new URL(String(body.url))
  } catch {
    return json({ error: 'Ungültige URL' }, 400)
  }
  if (!['http:', 'https:'].includes(url.protocol) || /^(localhost|\d+\.\d+\.\d+\.\d+|\[.*\])$/i.test(url.hostname)) {
    return json({ error: 'Nur öffentliche Webseiten sind erlaubt' }, 400)
  }

  let html: string
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RecipeImporter/1.0)', 'Accept-Language': 'de,en;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) return json({ error: `Seite antwortet mit ${res.status}` }, 502)
    html = (await res.text()).slice(0, 3_000_000)
  } catch {
    return json({ error: 'Seite konnte nicht geladen werden' }, 502)
  }

  let recipe: Node | null = null
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      recipe = findRecipe(JSON.parse(m[1].trim()))
      if (recipe) break
    } catch { /* ignore malformed blocks */ }
  }

  if (!recipe) {
    const title = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1]
      ?? html.match(/<title>([^<]+)/i)?.[1]
    return json({ found: false, title: title ? decode(title) : '', source_url: url.toString() })
  }

  return json({
    found: true,
    title: text(recipe.name),
    image_url: image(recipe.image),
    servings: servings(recipe.recipeYield),
    ingredients: (Array.isArray(recipe.recipeIngredient) ? recipe.recipeIngredient : []).map(text).filter(Boolean),
    instructions: steps(recipe.recipeInstructions).join('\n\n'),
    source_url: url.toString(),
  })
})
