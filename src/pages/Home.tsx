import { useState } from 'react'

const GESTURES = [
  { type: 'kiss', emoji: '💋', label: 'Kuss' },
  { type: 'hug', emoji: '🤗', label: 'Umarmung' },
  { type: 'lick', emoji: '👅', label: 'Schlecker' },
] as const

export default function Home() {
  const [bursts, setBursts] = useState<{ id: number; emoji: string; x: number }[]>([])

  function send(emoji: string) {
    // Phase 6 stores this in connection_events and sends a push notification.
    const id = Date.now()
    setBursts((b) => [...b, { id, emoji, x: 20 + Math.random() * 60 }])
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1900)
  }

  return (
    <div className="p-6 flex flex-col items-center gap-8 pt-12">
      <h1 className="text-3xl font-bold text-rose-600">Hallo, Liebling 💕</h1>
      <p className="text-rose-900/70 text-center">Schick deinem Schatz etwas Liebes:</p>
      <div className="grid grid-cols-3 gap-4 w-full max-w-sm">
        {GESTURES.map((g) => (
          <button key={g.type} onClick={() => send(g.emoji)}
            className="aspect-square rounded-3xl bg-white shadow-lg shadow-rose-200 flex flex-col items-center justify-center gap-1 active:scale-90 transition">
            <span className="text-5xl">{g.emoji}</span>
            <span className="text-sm font-medium text-rose-700">{g.label}</span>
          </button>
        ))}
      </div>
      {bursts.map((b) => (
        <span key={b.id} className="float-up fixed bottom-24 text-6xl pointer-events-none" style={{ left: `${b.x}%` }}>
          {b.emoji}
        </span>
      ))}
    </div>
  )
}
