import { useSearchParams } from 'react-router-dom'
import { isoWeekOf, shiftWeek, weekLabel, type Week } from '../../lib/week'

export function useWeekParam(): [Week, (w: Week) => void] {
  const [params, setParams] = useSearchParams()
  const m = params.get('w')?.match(/^(\d{4})-(\d{1,2})$/)
  const week = m ? { year: Number(m[1]), week: Number(m[2]) } : isoWeekOf(new Date())
  return [week, (w) => setParams({ w: `${w.year}-${w.week}` }, { replace: true })]
}

export default function WeekNav({ week, onChange }: { week: Week; onChange: (w: Week) => void }) {
  const now = isoWeekOf(new Date())
  const isNow = now.year === week.year && now.week === week.week
  return (
    <div className="flex items-center justify-between bg-white rounded-2xl px-2 py-2 shadow-sm">
      <button onClick={() => onChange(shiftWeek(week, -1))} className="px-3 text-2xl text-rose-500" aria-label="Vorherige Woche">‹</button>
      <button onClick={() => onChange(now)} className="text-center">
        <span className="font-semibold text-rose-700">{weekLabel(week)}</span>
        {!isNow && <span className="block text-xs text-rose-900/50">zurück zu heute</span>}
      </button>
      <button onClick={() => onChange(shiftWeek(week, 1))} className="px-3 text-2xl text-rose-500" aria-label="Nächste Woche">›</button>
    </div>
  )
}
