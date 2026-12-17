// ISO 8601 calendar weeks (Monday first), as used in Germany.
export type Week = { year: number; week: number }

export function isoWeekOf(date: Date): Week {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return { year: d.getUTCFullYear(), week: Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7) }
}

export function mondayOf({ year, week }: Week): Date {
  const jan4 = new Date(year, 0, 4)
  const jan4Day = jan4.getDay() || 7
  const monday = new Date(year, 0, 4 - jan4Day + 1)
  monday.setDate(monday.getDate() + (week - 1) * 7)
  return monday
}

export function shiftWeek(w: Week, delta: number): Week {
  const m = mondayOf(w)
  m.setDate(m.getDate() + delta * 7)
  return isoWeekOf(m)
}

export const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const short = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric' })

export function weekLabel(w: Week): string {
  const m = mondayOf(w)
  const s = new Date(m)
  s.setDate(m.getDate() + 6)
  return `KW ${w.week} · ${short.format(m)}–${short.format(s)}`
}

export function dayDate(w: Week, day: number): string {
  const d = mondayOf(w)
  d.setDate(d.getDate() + day - 1)
  return short.format(d)
}
