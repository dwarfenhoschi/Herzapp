import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useProfiles } from '../../lib/profiles'
import { dateLabel, STEPS, type Radar, type RadarAction } from '../../lib/radar'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'
import ActionRow from './ActionRow'

export default function RadarOverview() {
  const { me, byId } = useProfiles()
  const navigate = useNavigate()
  const [date, setDate] = useState(() => new Date().toLocaleDateString('sv-SE'))
  const [creating, setCreating] = useState(false)

  const { data } = useLive(['radars', 'radar_actions'], async () => {
    const [r, a] = await Promise.all([
      supabase.from('radars').select('*').order('date', { ascending: false }),
      supabase.from('radar_actions').select('*').order('created_at'),
    ])
    return { radars: (r.data ?? []) as Radar[], actions: (a.data ?? []) as RadarAction[] }
  })

  async function start() {
    const { data: r } = await supabase.from('radars').insert({ date }).select('id').single()
    if (r) navigate(`/radar/${r.id}`)
  }

  const radars = data?.radars ?? []
  const actions = data?.actions ?? []
  const open = actions.filter((a) => !a.completed_at)
  const running = radars.find((r) => r.status === 'in_progress')
  const days = radars[0] ? Math.round((Date.now() - new Date(`${radars[0].date}T12:00:00`).getTime()) / 86400000) : null

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold text-rose-600">📡 RADAR</h1>
        <p className="text-sm text-rose-900/60">
          Euer monatlicher Beziehungs-Check-in.{days !== null && days >= 0 && ` Letzter RADAR vor ${days} ${days === 1 ? 'Tag' : 'Tagen'}.`}
        </p>
      </div>

      {running ? (
        <Link to={`/radar/${running.id}`} className="rounded-3xl bg-rose-500 text-white p-4 shadow-lg shadow-rose-300 active:scale-95 transition">
          <p className="font-semibold">▶ RADAR fortsetzen</p>
          <p className="text-sm opacity-90">{dateLabel(running.date)} · Schritt {running.step + 1}: {STEPS[running.step].title}</p>
        </Link>
      ) : creating ? (
        <div className="bg-white rounded-3xl p-4 flex flex-col gap-3 shadow-sm">
          <label className="text-sm text-rose-800">Datum des RADAR</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl border border-rose-200 px-3 py-2" />
          <div className="flex gap-2">
            <button onClick={() => setCreating(false)} className="rounded-2xl bg-rose-50 px-4 py-2">Abbrechen</button>
            <button onClick={start} className="flex-1 rounded-2xl bg-rose-500 text-white py-2 font-semibold">Los geht’s 💕</button>
          </div>
        </div>
      ) : (
        <button onClick={() => setCreating(true)} className="rounded-3xl bg-rose-500 text-white py-4 font-semibold shadow-lg shadow-rose-300 active:scale-95 transition">
          ＋ Neuen RADAR starten
        </button>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold text-rose-700">🎯 Offene Aktionspunkte ({open.length})</h2>
        {open.length === 0 && <p className="text-sm text-rose-900/50">Alles erledigt. Toll gemacht! 🎉</p>}
        <ul className="flex flex-col gap-2">
          {open.map((a) => <ActionRow key={a.id} action={a} me={me} byId={byId} />)}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold text-rose-700">🗓️ Bisherige RADARs</h2>
        {radars.length === 0 && <p className="text-sm text-rose-900/50">Noch kein RADAR. Startet euren ersten!</p>}
        <ul className="flex flex-col gap-2">
          {radars.map((r) => {
            const ra = actions.filter((a) => a.radar_id === r.id)
            const done = ra.filter((a) => a.completed_at).length
            return (
              <li key={r.id}>
                <Link to={`/radar/${r.id}`} className="bg-white rounded-2xl p-3 shadow-sm flex items-center gap-3">
                  <span className="text-2xl">{r.status === 'done' ? '💞' : '⏳'}</span>
                  <div className="flex-1">
                    <p className="font-medium">{dateLabel(r.date)}</p>
                    <p className="text-xs text-rose-900/50">
                      {r.status === 'done' ? 'abgeschlossen' : `läuft · Schritt ${r.step + 1}`} · {done}/{ra.length} Aktionspunkte erledigt
                    </p>
                  </div>
                  <span className="text-rose-300">›</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <Link to="/radar/themen" className="text-sm text-rose-600 text-center underline">Themen verwalten</Link>
    </div>
  )
}
