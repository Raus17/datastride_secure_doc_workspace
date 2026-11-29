import { useState } from 'react'
import { api } from '../lib/api'
import { useLoad } from '../lib/hooks'
import { LEVEL_LABELS, ROLES } from '../lib/permissions'
import { Avatar, FieldError, Loading, ErrorBox } from './ui'
import { useAction } from './toast'

export default function SharePanel({ doc, onChanged }) {
  const directory = useLoad(() => api.directory(), [])
  const [run, busy] = useAction()
  const [grantee, setGrantee] = useState('')
  const [level, setLevel] = useState('view')
  const [error, setError] = useState('')
  const isOwner = doc.access === 'owner'

  const sharedUsers = new Set(doc.shares.filter((s) => s.user_id).map((s) => s.user_id))
  const sharedGroups = new Set(doc.shares.filter((s) => s.group_id).map((s) => s.group_id))
  const roleOf = (uid) => directory.data?.users.find((u) => u.id === uid)?.role

  const add = async (e) => {
    e.preventDefault()
    if (!grantee) return setError('Choose a person or group.')
    setError('')
    const [kind, id] = grantee.split(':')
    const ok = await run(() => api.share(doc.id, kind === 'u' ? { userId: Number(id) } : { groupId: Number(id) }, level), 'Access granted')
    if (ok) {
      setGrantee('')
      onChanged()
    }
  }

  const change = async (s, newLevel) => { if (await run(() => api.updateShare(doc.id, s.id, newLevel), 'Access updated')) onChanged() }
  const remove = async (s) => { if (await run(() => api.unshare(doc.id, s.id), 'Access removed')) onChanged() }

  return (
    <div className="stack">
      {directory.error ? <ErrorBox error={directory.error} onRetry={directory.reload} /> : !directory.data ? <Loading /> : (
        <form className="share-add" onSubmit={add}>
          <select value={grantee} onChange={(e) => { setGrantee(e.target.value); setError('') }} aria-label="Person or group">
            <option value="">Add a person or group…</option>
            {directory.data.groups.length === 0 && <option disabled>No groups yet. Create one on the Groups page</option>}
            <optgroup label="Groups">
              {directory.data.groups.filter((g) => !sharedGroups.has(g.id)).map((g) => (
                <option key={g.id} value={`g:${g.id}`}>{g.name}{g.manager ? ` (managed by ${g.manager})` : ''}</option>
              ))}
            </optgroup>
            <optgroup label="People">
              {directory.data.users.filter((u) => u.id !== doc.owner_id && !sharedUsers.has(u.id)).map((u) => (
                <option key={u.id} value={`u:${u.id}`}>{u.email} ({ROLES[u.role].label})</option>
              ))}
            </optgroup>
          </select>
          <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Access level" disabled={!isOwner}>
            <option value="view">Can view</option>
            {isOwner && <option value="edit">Can edit</option>}
          </select>
          <button className="btn btn-primary" disabled={busy}>Share</button>
        </form>
      )}
      <FieldError>{error}</FieldError>
      {!isOwner && <p className="muted small">As an editor you can give view access. Only the owner can change or remove access.</p>}

      {doc.shares.length === 0 ? (
        <p className="muted small">Only {isOwner ? 'you' : 'the owner'} and admins can see this document.</p>
      ) : (
        <ul className="list">
          {doc.shares.map((s) => {
            const capped = s.user_id && s.level === 'edit' && roleOf(s.user_id) === 'viewer'
            return (
              <li key={s.id}>
                {s.user_id ? <Avatar email={s.email} small /> : <span className="avatar sm group" aria-hidden="true">G</span>}
                <span className="list-main">
                  <span className="truncate">{s.user_id ? s.email : `${s.group_name} (group)`}</span>
                  {capped
                    ? <span className="warn small">Limited to view by the Viewer role</span>
                    : <span className="muted small">Granted by {s.granted_by || 'unknown'}</span>}
                </span>
                {isOwner ? (
                  <>
                    <select value={s.level} disabled={busy} onChange={(e) => change(s, e.target.value)} aria-label="Access level">
                      <option value="view">Can view</option>
                      <option value="edit">Can edit</option>
                    </select>
                    <button className="icon-btn" disabled={busy} onClick={() => remove(s)} aria-label="Remove access" title="Remove access">×</button>
                  </>
                ) : (
                  <span className={`badge level-${s.level}`}>{LEVEL_LABELS[s.level]}</span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
