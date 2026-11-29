import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

// Loads data and tracks the loading / error states every screen needs.
// `reload` refetches without clearing what's on screen.
export function useLoad(fn, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps)

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await load()
      setState({ data, error: null, loading: false })
    } catch (error) {
      setState((s) => ({ ...s, error, loading: false }))
    }
  }, [load])

  useEffect(() => { reload() }, [reload])
  return { ...state, reload }
}

// Minimal hash router: "#/doc/abc" → "/doc/abc".
const subscribe = (cb) => {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}
const getHash = () => window.location.hash.slice(1) || '/'

export function useRoute() {
  return useSyncExternalStore(subscribe, getHash)
}

export const navigate = (path) => { window.location.hash = path }

// Re-renders every `ms` milliseconds (for countdowns).
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}
