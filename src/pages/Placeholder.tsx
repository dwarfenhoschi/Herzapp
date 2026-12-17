export default function Placeholder({ emoji, title, text }: { emoji: string; title: string; text: string }) {
  return (
    <div className="p-6 flex flex-col items-center text-center gap-3 pt-16">
      <div className="text-6xl">{emoji}</div>
      <h1 className="text-2xl font-bold text-rose-600">{title}</h1>
      <p className="text-rose-900/70 max-w-xs">{text}</p>
    </div>
  )
}
