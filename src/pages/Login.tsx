import { useState, type FormEvent } from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError('Anmeldung fehlgeschlagen. Bitte E-Mail und Passwort prüfen.')
    setBusy(false)
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center p-6 gap-6">
      <div className="text-7xl animate-pulse">💞</div>
      <h1 className="text-3xl font-bold text-rose-600 text-center">Mäuschen &amp; Herz</h1>
      {!supabaseConfigured && (
        <p className="text-sm bg-amber-100 text-amber-900 rounded-xl p-3 max-w-sm">
          Die App ist noch nicht mit Supabase verbunden.
        </p>
      )}
      <form onSubmit={submit} className="w-full max-w-sm flex flex-col gap-3">
        <input className="rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400"
          type="email" placeholder="E-Mail" autoComplete="email" required
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="rounded-2xl border border-rose-200 bg-white px-4 py-3 outline-rose-400"
          type="password" placeholder="Passwort" autoComplete="current-password" required
          value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-sm text-rose-700">{error}</p>}
        <button disabled={busy || !supabaseConfigured}
          className="rounded-2xl bg-rose-500 text-white font-semibold py-3 shadow-lg shadow-rose-300 active:scale-95 transition disabled:opacity-50">
          {busy ? 'Einen Moment …' : 'Anmelden 💕'}
        </button>
      </form>
    </div>
  )
}
