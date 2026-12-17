import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

// Loads data and reloads whenever one of the given tables changes (realtime) or the app comes back to the foreground.
export function useLive<T>(tables: string[], loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => setData(await loaderRef.current()), deps)

  useEffect(() => {
    reload()
    let timer: ReturnType<typeof setTimeout> | undefined
    const debounced = () => {
      clearTimeout(timer)
      timer = setTimeout(reload, 150)
    }
    const channel = supabase.channel(`live-${tables.join('-')}-${Math.random().toString(36).slice(2)}`)
    for (const table of tables) channel.on('postgres_changes', { event: '*', schema: 'public', table }, debounced)
    channel.subscribe()
    const onVisible = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, tables.join(',')])

  return { data, setData, reload }
}
