import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

// Loads data and reloads whenever one of the given tables changes (realtime) or the app comes back to the foreground.
// The last result is kept in localStorage, so pages still show data when the phone is offline.
export function useLive<T>(tables: string[], loader: () => Promise<T>, deps: unknown[] = []) {
  const cacheKey = `live:${location.hash.split('?')[0]}:${tables.join(',')}:${JSON.stringify(deps)}`
  const [data, setData] = useState<T | null>(() => {
    try {
      const cached = localStorage.getItem(cacheKey)
      return cached ? (JSON.parse(cached) as T) : null
    } catch {
      return null
    }
  })
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  const reload = useCallback(async () => {
    if (!navigator.onLine) return
    const result = await loaderRef.current()
    setData(result)
    try {
      localStorage.setItem(cacheKey, JSON.stringify(result))
    } catch {
      /* storage full: skip caching */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey])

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
    window.addEventListener('online', reload)
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', reload)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, tables.join(',')])

  return { data, setData, reload }
}
