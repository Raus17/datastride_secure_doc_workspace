import { useState } from 'react'
import Modal from './Modal'
import { initials } from '../lib/format'
import { LEVEL_LABELS, ROLES, effectiveLevel } from '../lib/permissions'

const SHARE_LEVELS = ['view', 'edit', 'manage']

export default function ShareModal({ doc, users, onClose, onShare }) {
  const candidates = users.filter((u) => u.id !== doc.ownerId && !doc.shares[u.id])
  const [newUser, setNewUser] = useState('')
  const [newLevel, setNewLevel] = useState('view')
  const [error, setError] = useState('')

  const owner = users.find((u) => u.id === doc.ownerId)
  const shared = users.filter((u) => doc.shares[u.id])

  const run = async (targetId, level) => {
    setError('')
    try {
      await onShare(doc.id, targetId, level)
    } catch (err) {
      setError(err.message)
    }
  }

  const add = async (e) => {
    e.preventDefault()
    if (!newUser) return
    await run(newUser, newLevel)
    setNewUser('')
  }

  return (
    <Modal
      title={`Share “${doc.name}”`}
      onClose={onClose}
      footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}
    >
      <form className="share-add" onSubmit={add}>
        <select value={newUser} onChange={(e) => setNewUser(e.target.value)} aria-label="Person">
          <option value="">{candidates.length ? 'Add a person…' : 'Everyone already has access'}</option>
          {candidates.map((u) => (
            <option key={u.id} value={u.id}>{u.name} ({ROLES[u.role].label})</option>
          ))}
        </select>
        <select value={newLevel} onChange={(e) => setNewLevel(e.target.value)} aria-label="Permission">
          {SHARE_LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABELS[l]}</option>)}
        </select>
        <button className="btn btn-primary" disabled={!newUser}>Share</button>
      </form>

      {error && <p className="error">{error}</p>}

      <h3 className="section-title">People with access</h3>
      <ul className="people">
        {owner && (
          <li>
            <Person user={owner} />
            <span className="muted small">Owner</span>
          </li>
        )}
        {shared.map((u) => {
          const granted = doc.shares[u.id]
          const actual = effectiveLevel(u, doc)
          return (
            <li key={u.id}>
              <Person user={u} note={actual !== granted && u.role !== 'admin' ? `Limited to “${LEVEL_LABELS[actual]}” by ${ROLES[u.role].label} role` : null} />
              <select value={granted} onChange={(e) => run(u.id, e.target.value)} aria-label={`Permission for ${u.name}`}>
                {SHARE_LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABELS[l]}</option>)}
              </select>
              <button className="icon-btn" onClick={() => run(u.id, null)} aria-label={`Remove ${u.name}`} title="Remove access">×</button>
            </li>
          )
        })}
        {shared.length === 0 && <li className="muted small">Not shared with anyone yet.</li>}
      </ul>

      <dl className="legend small muted">
        <div><dt>Can view</dt><dd>open and download</dd></div>
        <div><dt>Can edit</dt><dd>+ rename and change the description</dd></div>
        <div><dt>Can manage</dt><dd>+ share with others and change access</dd></div>
      </dl>
    </Modal>
  )
}

function Person({ user, note }) {
  return (
    <span className="person">
      <span className="avatar sm">{initials(user.name)}</span>
      <span className="person-text">
        <span>{user.name} <span className={`badge role-${user.role}`}>{ROLES[user.role].label}</span></span>
        {note ? <span className="warn small">{note}</span> : <span className="muted small">{user.email}</span>}
      </span>
    </span>
  )
}
