import { useCallback, useRef, useState } from 'react'
import { ToastContext } from './toast'
import { initials } from '../lib/format'

export function Loading({ text = 'Loading…' }) {
  return (
    <div className="state" role="status">
      <span className="spinner" aria-hidden="true" /> {text}
    </div>
  )
}

export function ErrorBox({ error, onRetry }) {
  return (
    <div className="state state-error" role="alert">
      <p>{error?.message || 'Something went wrong.'}</p>
      {onRetry && <button className="btn btn-sm" onClick={onRetry}>Try again</button>}
    </div>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="state state-empty">
      <strong>{title}</strong>
      {children && <p className="muted">{children}</p>}
    </div>
  )
}

// Renders the right state for a useLoad() result, or children(data) once loaded.
export function Async({ result, children, loadingText }) {
  if (result.error && !result.data) return <ErrorBox error={result.error} onRetry={result.reload} />
  if (!result.data) return <Loading text={loadingText} />
  return (
    <>
      {result.error && <ErrorBox error={result.error} onRetry={result.reload} />}
      {children(result.data)}
    </>
  )
}

export function Avatar({ email, small }) {
  return <span className={`avatar ${small ? 'sm' : ''}`} aria-hidden="true">{initials(email)}</span>
}

export function FieldError({ children }) {
  return children ? <p className="field-error" role="alert">{children}</p> : null
}

// ---------- toasts ----------
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const timer = useRef()
  const notify = useCallback((text, kind = 'ok') => {
    clearTimeout(timer.current)
    setToast({ text, kind })
    timer.current = setTimeout(() => setToast(null), 3200)
  }, [])
  return (
    <ToastContext.Provider value={notify}>
      {children}
      {toast && <div className={`toast toast-${toast.kind}`} role="status">{toast.text}</div>}
    </ToastContext.Provider>
  )
}
