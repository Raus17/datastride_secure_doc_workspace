import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { formatRemaining, formatSize } from '../lib/format'
import { useNow } from '../lib/hooks'
import FileView from './FileView'
import { Loading } from './ui'

const POLL_MS = 15000

// Read-only view for a temporary link. Never uses the signed-in session.
// Polls the status endpoint and also counts down locally, so the page switches to
// "expired" on time even if the owner revokes the link or the poll is slow.
export default function PublicViewer({ token }) {
  const [info, setInfo] = useState(null)
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState(null)
  const [offset, setOffset] = useState(0) // server clock minus browser clock
  const now = useNow(1000) + offset

  useEffect(() => {
    let stop = false
    const check = async () => {
      try {
        const data = await api.publicInfo(token)
        if (stop) return
        setOffset(data.now - Date.now())
        setInfo(data)
      } catch (e) {
        if (stop) return
        if (e.status === 410) setExpired(true)
        else setError(e)
      }
    }
    check()
    const t = setInterval(check, POLL_MS)
    return () => { stop = true; clearInterval(t) }
  }, [token])

  const timedOut = info && info.expires_at <= now
  const gone = expired || timedOut

  return (
    <div className="public">
      <header className="public-bar">
        <span className="brand"><span className="brand-mark">▤</span> DocShare</span>
        {info && !gone && <span className="muted small">View only · expires in {formatRemaining(info.expires_at - now)}</span>}
      </header>

      <main className="public-main">
        {gone ? (
          <div className="state state-empty expired">
            <span className="expired-icon" aria-hidden="true">⏱</span>
            <strong>This link has expired</strong>
            <p className="muted">It may have run out of time or been revoked by the owner. Ask them for a new link.</p>
          </div>
        ) : error ? (
          <div className="state state-error"><p>{error.message}</p></div>
        ) : !info ? (
          <Loading text="Opening document…" />
        ) : (
          <>
            <h1 className="break">{info.name}</h1>
            <p className="muted small">{formatSize(info.size)}</p>
            <FileView type={info.type} reloadKey={token} load={() => fetch(api.publicFileUrl(token)).then((r) => {
              if (!r.ok) { setExpired(true); throw new Error('This link has expired') }
              return r
            })} />
          </>
        )}
      </main>
    </div>
  )
}
