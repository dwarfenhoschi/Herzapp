import type { Profile } from '../../lib/profiles'
import type { RadarAction } from '../../lib/radar'
import { supabase } from '../../lib/supabase'

export default function ActionRow({ action, me, byId, onDelete }: { action: RadarAction; me: Profile | null; byId: Record<string, Profile>; onDelete?: () => void }) {
  const owner = action.owner_id ? byId[action.owner_id] : null
  const doneBy = action.completed_by ? byId[action.completed_by] : null

  const toggle = () =>
    supabase.from('radar_actions').update(
      action.completed_at ? { completed_at: null, completed_by: null } : { completed_at: new Date().toISOString(), completed_by: me?.id ?? null },
    ).eq('id', action.id).then()

  return (
    <li className="bg-white rounded-2xl p-3 shadow-sm flex gap-3 items-start">
      <button onClick={toggle} aria-label="Erledigt"
        className={`mt-0.5 w-6 h-6 shrink-0 rounded-full border-2 text-sm ${action.completed_at ? 'bg-rose-400 border-rose-400 text-white' : 'border-rose-300'}`}>
        {action.completed_at ? '✓' : ''}
      </button>
      <div className="flex-1 min-w-0">
        <p className={action.completed_at ? 'line-through text-rose-900/50' : ''}>{action.text}</p>
        <p className="text-xs text-rose-900/50 mt-1">
          {owner ? <span style={{ color: owner.color }}>{owner.avatar_emoji} {owner.display_name}</span> : '💑 Beide'}
          {doneBy && <> · erledigt von <span style={{ color: doneBy.color }}>{doneBy.avatar_emoji} {doneBy.display_name}</span></>}
        </p>
      </div>
      {onDelete && <button onClick={onDelete} className="text-rose-300 px-1" aria-label="Löschen">✕</button>}
    </li>
  )
}
