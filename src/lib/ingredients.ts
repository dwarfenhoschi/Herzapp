// Parse German/English ingredient lines into amount, unit and name, and group them for shopping.

const UNITS: Record<string, string> = {
  g: 'g', gr: 'g', gramm: 'g', kg: 'kg', kilo: 'kg', mg: 'mg',
  ml: 'ml', l: 'l', liter: 'l', cl: 'cl', dl: 'dl',
  el: 'EL', essl: 'EL', esslöffel: 'EL', tbsp: 'EL',
  tl: 'TL', teel: 'TL', teelöffel: 'TL', tsp: 'TL',
  prise: 'Prise', prisen: 'Prise', pinch: 'Prise',
  stück: 'Stück', stk: 'Stück', st: 'Stück',
  dose: 'Dose', dosen: 'Dose', can: 'Dose',
  pck: 'Pck.', päckchen: 'Pck.', packung: 'Pck.', pkg: 'Pck.',
  bund: 'Bund', zehe: 'Zehe', zehen: 'Zehe', scheibe: 'Scheibe', scheiben: 'Scheibe',
  becher: 'Becher', glas: 'Glas', tasse: 'Tasse', tassen: 'Tasse', cup: 'Tasse', cups: 'Tasse',
  handvoll: 'Handvoll', msp: 'Msp.', zweig: 'Zweig', zweige: 'Zweig',
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }

function parseNumber(s: string): number | null {
  s = s.replace(',', '.')
  if (FRACTIONS[s] !== undefined) return FRACTIONS[s]
  const mixed = s.match(/^(\d+)([½¼¾⅓⅔⅛])$/)
  if (mixed) return Number(mixed[1]) + FRACTIONS[mixed[2]]
  const frac = s.match(/^(\d+)\/(\d+)$/)
  if (frac) return Number(frac[1]) / Number(frac[2])
  const range = s.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/)
  if (range) return Number(range[2])
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

export type ParsedIngredient = { amount: number | null; unit: string | null; name: string; category: string }

export function parseIngredient(line: string): ParsedIngredient {
  let rest = line.trim().replace(/\s+/g, ' ')
  let amount: number | null = null
  let unit: string | null = null

  const num = rest.match(/^(\d+\s+\d+\/\d+|\d+\s+[½¼¾⅓⅔⅛]|\d+[.,]?\d*\s*-\s*\d+[.,]?\d*|\d+[½¼¾⅓⅔⅛]|\d+\/\d+|\d+[.,]?\d*|[½¼¾⅓⅔⅛])\s*/)
  if (num) {
    const token = num[1].replace(/\s+/g, '')
    const parts = num[1].trim().split(/\s+/)
    amount = parts.length === 2 && !num[1].includes('-') ? Number(parts[0]) + (parseNumber(parts[1]) ?? 0) : parseNumber(token)
    rest = rest.slice(num[0].length)
  }

  const word = rest.match(/^([A-Za-zÄÖÜäöüß]+)\.?\s+/)
  if (word && UNITS[word[1].toLowerCase()]) {
    unit = UNITS[word[1].toLowerCase()]
    rest = rest.slice(word[0].length)
  } else {
    const glued = rest.match(/^(g|kg|ml|l)\b\s*/i)
    if (glued && amount !== null) {
      unit = UNITS[glued[1].toLowerCase()]
      rest = rest.slice(glued[0].length)
    }
  }

  const name = rest.replace(/^(of|von)\s+/i, '').trim() || line.trim()
  return { amount, unit, name, category: categorize(name) }
}

const CATEGORIES: [string, RegExp][] = [
  ['Obst & Gemüse', /(apfel|banane|zitrone|limette|orange|beere|tomate|gurke|paprika|zwiebel|knoblauch|kartoffel|karotte|möhre|salat|spinat|zucchini|aubergine|pilz|champignon|lauch|porree|sellerie|brokkoli|blumenkohl|kohl|ingwer|chili|avocado|kräuter|petersilie|basilikum|koriander|schnittlauch|minze|rucola|mais|erbse|bohne|kürbis|frühlingszwiebel|schalotte|obst|gemüse|mango|ananas|traube|birne)/i],
  ['Milch & Käse', /(milch|sahne|butter|joghurt|quark|käse|parmesan|mozzarella|feta|schmand|crème|creme|frischkäse|ricotta|mascarpone|ei\b|eier)/i],
  ['Fleisch & Fisch', /(hähnchen|huhn|hühner|pute|rind|schwein|hack|speck|schinken|wurst|lachs|thunfisch|fisch|garnele|shrimp|fleisch|steak|chorizo|salami)/i],
  ['Brot & Backwaren', /(brot|brötchen|toast|baguette|tortilla|wrap|fladenbrot|blätterteig|pizzateig)/i],
  ['Gewürze & Öle', /(salz|pfeffer|paprikapulver|curry|kreuzkümmel|zimt|muskat|oregano|thymian|rosmarin|lorbeer|öl|essig|senf|sojasauce|sojasoße|brühe|fond|gewürz|vanille|kurkuma)/i],
  ['Vorrat', /(mehl|zucker|reis|nudel|pasta|spaghetti|penne|linsen|kichererbse|haferflocken|backpulver|hefe|honig|sirup|tomatenmark|passata|dose|kokosmilch|nüsse|mandel|schokolade|kakao|stärke|couscous|bulgur|quinoa)/i],
  ['Getränke', /(wein|bier|saft|wasser)/i],
]

export function categorize(name: string): string {
  for (const [cat, re] of CATEGORIES) if (re.test(name)) return cat
  return 'Sonstiges'
}

export const CATEGORY_ORDER = ['Obst & Gemüse', 'Milch & Käse', 'Fleisch & Fisch', 'Brot & Backwaren', 'Vorrat', 'Gewürze & Öle', 'Getränke', 'Sonstiges']

export function formatAmount(amount: number | null, unit: string | null): string {
  if (amount === null) return unit ?? ''
  const rounded = Math.round(amount * 100) / 100
  const s = rounded.toLocaleString('de-DE', { maximumFractionDigits: 2 })
  return unit ? `${s} ${unit}` : s
}

export const ingredientKey = (name: string, unit: string | null) =>
  `${name.toLowerCase().replace(/[^a-zäöüß ]/g, '').trim()}|${unit ?? ''}`
