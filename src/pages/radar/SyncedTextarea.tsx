import { useEffect, useRef, useState } from 'react'

// A textarea that saves while typing (debounced) and accepts remote updates only when not focused.
export default function SyncedTextarea({ value, onSave, placeholder, rows = 4 }: { value: string; onSave: (v: string) => void; placeholder?: string; rows?: number }) {
  const [local, setLocal] = useState(value)
  const focused = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (!focused.current) setLocal(value)
  }, [value])

  return (
    <textarea value={local} rows={rows} placeholder={placeholder}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false
        clearTimeout(timer.current)
        if (local !== value) onSave(local)
      }}
      onChange={(e) => {
        const v = e.target.value
        setLocal(v)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => onSave(v), 800)
      }}
      className="w-full rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400" />
  )
}
