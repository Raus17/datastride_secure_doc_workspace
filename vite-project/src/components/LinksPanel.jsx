import { useState } from 'react'
import { api } from '../lib/api'
import { useNow } from '../lib/hooks'
import { formatRemaining } from '../lib/format'
import { FieldError } from './ui'
import { useAction, useToast } from './toast'

const PRESETS = [
  { label: '15 minutes', minutes: 15 },
  { label: '1 hour', minutes: 60 },
  { label: '1 day', minutes: 1440 },
  { label: '7 days', minutes: 10080 },
  { label: 'Custom…', minutes: 0 },
]

const linkUrl = (token) => `${window.location.origin}${window.location.pathname}#/link/${token}`

export default function LinksPanel({ doc, onChanged }) {
  const now = useNow(1000)
  const notify = useToast()
  const [run, busy] = useAction()
  const [preset, setPreset] = useState(60)
  const [custom, setCustom] = useState('')
  const [error, setError] = useState('')
  const [created, setCreated] = useState(null) // the token is only available right after creation

  const create = async (e) => {
    e.preventDefault()
    const minutes = preset || Number(custom)
    if (!(minutes > 0) || minutes > 43200) return setError('Enter a duration between 1 and 43,200 minutes (30 days).')
    setError('')
    const res = await run(() => api.createLink(doc.id, minutes), 'Link created')
    if (res) {
      setCreated(res)
      onChanged()
    }
  }

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      notify('Link copied')
    } catch {
      notify('Copy failed. Select the link and copy it manually.', 'error')
    }
  }

  const revoke = async (l) => {
    if (await run(() => api.revokeLink(doc.id, l.id), 'Link revoked')) {
      if (created?.id === l.id) setCreated(null)
      onChanged()
    }
  }

  return (
    <div className="stack">
      <p className="muted small">Anyone with a link can view the latest version without signing in, until it expires. They can't download, edit or see other documents.</p>
      <form className="link-form" onSubmit={create}>
        <select value={preset} onChange={(e) => setPreset(Number(e.target.value))} aria-label="Link duration">
          {PRESETS.map((p) => <option key={p.label} value={p.minutes}>{p.label}</option>)}
        </select>
        {preset === 0 && (
          <input type="number" min="1" max="43200" placeholder="Minutes" value={custom} aria-label="Minutes"
            onChange={(e) => setCustom(e.target.value)} />
        )}
        <button className="btn btn-primary" disabled={busy}>Create link</button>
      </form>
      <FieldError>{error}</FieldError>

      {created && created.expires_at > now && (
        <div className="new-link">
          <span className="small">Copy this link now. For security it won't be shown again.</span>
          <div className="row nowrap">
            <input readOnly value={linkUrl(created.token)} onFocus={(e) => e.target.select()} aria-label="New link" />
            <button className="btn btn-sm" onClick={() => copy(linkUrl(created.token))}>Copy</button>
          </div>
        </div>
      )}

      {doc.links.length === 0 ? (
        <p className="muted small">No active links.</p>
      ) : (
        <ul className="list">
          {doc.links.map((l) => (
            <li key={l.id}>
              <span className="list-main">
                <span>Link #{l.id}</span>
                <span className="muted small">
                  {l.expires_at > now ? `Expires in ${formatRemaining(l.expires_at - now)}` : 'Expired'} · by {l.created_by}
                </span>
              </span>
              <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => revoke(l)}>Revoke</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
