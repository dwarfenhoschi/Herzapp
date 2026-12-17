import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { RadarTopic } from '../../lib/radar'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'

export default function RadarTopics() {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('💬')
  const { data } = useLive(['radar_topics'], async () =>
    ((await supabase.from('radar_topics').select('*').order('position')).data ?? []) as RadarTopic[])
  const topics = data ?? []

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await supabase.from('radar_topics').insert({ name: name.trim(), emoji: emoji || '💬', position: (topics.at(-1)?.position ?? 0) + 1 })
    setName('')
    setEmoji('💬')
  }

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <Link to="/radar" className="text-sm text-rose-600">‹ Zurück</Link>
      <h1 className="text-2xl font-bold text-rose-600">RADAR-Themen</h1>
      <p className="text-sm text-rose-900/60">Ausgeblendete Themen werden bei der Agenda nicht vorgeschlagen.</p>
      <ul className="flex flex-col gap-2">
        {topics.map((t) => (
          <li key={t.id} className={`bg-white rounded-2xl p-3 shadow-sm flex items-center gap-3 ${t.hidden ? 'opacity-50' : ''}`}>
            <span className="text-2xl">{t.emoji}</span>
            <span className="flex-1">{t.name}</span>
            <button onClick={() => supabase.from('radar_topics').update({ hidden: !t.hidden }).eq('id', t.id).then()} className="text-sm text-rose-600">
              {t.hidden ? 'Einblenden' : 'Ausblenden'}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex gap-2">
        <input value={emoji} onChange={(e) => setEmoji(e.target.value)} className="w-14 text-center rounded-2xl border border-rose-200 bg-white" aria-label="Emoji" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Neues Thema" className="flex-1 rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />
        <button className="rounded-2xl bg-rose-500 text-white px-4 text-xl">＋</button>
      </form>
    </div>
  )
}
