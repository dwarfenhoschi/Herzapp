export type RadarTopic = { id: string; name: string; emoji: string; position: number; hidden: boolean }
export type Radar = {
  id: string
  date: string
  step: number
  status: 'in_progress' | 'done'
  review_notes: string
  reconnect_notes: string
  created_by: string
  completed_at: string | null
}
export type AgendaItem = { id: string; radar_id: string; topic_id: string | null; title: string; emoji: string; position: number; notes: string; discussed: boolean }
export type RadarAction = {
  id: string
  radar_id: string
  text: string
  owner_id: string | null
  created_by: string
  created_at: string
  completed_by: string | null
  completed_at: string | null
}

export const STEPS = [
  { key: 'review', emoji: '🔍', title: 'Rückblick', short: 'Rückblick' },
  { key: 'agenda', emoji: '🗂️', title: 'Agenda festlegen', short: 'Agenda' },
  { key: 'discuss', emoji: '💬', title: 'Besprechen', short: 'Besprechen' },
  { key: 'actions', emoji: '🎯', title: 'Aktionspunkte', short: 'Aktionen' },
  { key: 'reconnect', emoji: '💞', title: 'Wieder verbinden', short: 'Verbinden' },
] as const

export const dateLabel = (d: string) =>
  new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${d}T12:00:00`))
