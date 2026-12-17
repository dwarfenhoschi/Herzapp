import type { Profile } from '../../lib/profiles'
import type { Tag } from '../../lib/kitchen'

export default function TagChip({ tag, owner, active = true, onClick }: { tag: Tag; owner?: Profile; active?: boolean; onClick?: () => void }) {
  const color = owner?.color ?? '#e11d48'
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className="rounded-full px-3 py-1 text-xs font-medium border transition active:scale-95"
      style={active ? { background: color, borderColor: color, color: 'white' } : { borderColor: color, color }}>
      {owner?.avatar_emoji} {tag.name}
    </button>
  )
}
