import { createContext, useCallback, useContext, useState } from 'react'

export const ToastContext = createContext(() => {})

export const useToast = () => useContext(ToastContext)

// Runs an API action, shows success or error as a toast, and reports whether it worked.
export function useAction() {
  const notify = useToast()
  const [busy, setBusy] = useState(false)
  const run = useCallback(async (fn, success) => {
    setBusy(true)
    try {
      const result = await fn()
      if (success) notify(success)
      return result ?? true
    } catch (e) {
      notify(e.message, 'error')
      return false
    } finally {
      setBusy(false)
    }
  }, [notify])
  return [run, busy]
}
