import { useState } from 'react'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/hooks'
import { ROLES } from '../../lib/permissions'
import { Async, Avatar, Empty, FieldError } from '../ui'
import { useAction } from '../toast'
import { ConfirmModal } from '../Modal'

export default function GroupsPage() {
  const groups = useLoad(() => api.groups(), [])
  const users = useLoad(() => api.users(), [])
  const [run, busy] = useAction()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(null)

  const create = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Enter a group name.')
    setError('')
    if (await run(() => api.createGroup(name.trim()), `Created “${name.trim()}”`)) {
      setName('')
      groups.reload()
    }
  }

  const remove = async () => {
    if (await run(() => api.deleteGroup(confirm.id), 'Group deleted')) groups.reload()
    setConfirm(null)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h1>Groups</h1>
          <p className="muted">Share a document with a group to give all its members access. Removing someone ends their access at once.</p>
        </div>
      </div>

      <form className="row" onSubmit={create}>
        <input placeholder="New group name" value={name} aria-label="New group name" aria-invalid={!!error}
          onChange={(e) => { setName(e.target.value); setError('') }} />
        <button className="btn btn-primary" disabled={busy}>Create group</button>
      </form>
      <FieldError>{error}</FieldError>

      <Async result={groups}>
        {(list) => list.length === 0 ? <Empty title="No groups yet">Create one above, then add people to it.</Empty> : (
          <div className="group-grid">
            {list.map((g) => (
              <GroupCard key={g.id} group={g} allUsers={users.data || []} run={run} busy={busy}
                onChanged={groups.reload} onDelete={() => setConfirm(g)} />
            ))}
          </div>
        )}
      </Async>

      {confirm && (
        <ConfirmModal title="Delete group?" confirmLabel="Delete group" danger busy={busy} onClose={() => setConfirm(null)} onConfirm={remove}>
          <p>“{confirm.name}” will be deleted, and its {confirm.members.length} members lose any access they had only through this group.</p>
        </ConfirmModal>
      )}
    </section>
  )
}

function GroupCard({ group, allUsers, run, busy, onChanged, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(group.name)
  const [adding, setAdding] = useState('')
  const memberIds = new Set(group.members.map((m) => m.id))

  const rename = async (e) => {
    e.preventDefault()
    if (!name.trim()) return
    if (await run(() => api.renameGroup(group.id, name.trim()), 'Group renamed')) {
      setEditing(false)
      onChanged()
    }
  }
  const add = async (e) => {
    e.preventDefault()
    if (!adding) return
    if (await run(() => api.addMember(group.id, Number(adding)), 'Member added')) {
      setAdding('')
      onChanged()
    }
  }
  const removeMember = async (m) => { if (await run(() => api.removeMember(group.id, m.id), `Removed ${m.email}`)) onChanged() }

  return (
    <section className="card">
      {editing ? (
        <form className="row nowrap" onSubmit={rename}>
          <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Group name" />
          <button className="btn btn-sm btn-primary" disabled={busy || !name.trim()}>Save</button>
          <button type="button" className="btn btn-sm" onClick={() => { setEditing(false); setName(group.name) }}>Cancel</button>
        </form>
      ) : (
        <div className="card-head">
          <h2 className="card-title">{group.name} <span className="muted">· {group.members.length}</span></h2>
          <span className="row nowrap">
            <button className="btn btn-sm btn-ghost" onClick={() => setEditing(true)}>Rename</button>
            <button className="btn btn-sm btn-danger" onClick={onDelete}>Delete</button>
          </span>
        </div>
      )}

      {group.members.length === 0 ? <p className="muted small">No members yet.</p> : (
        <ul className="list">
          {group.members.map((m) => (
            <li key={m.id}>
              <Avatar email={m.email} small />
              <span className="list-main"><span className="truncate">{m.email}</span><span className="muted small">{ROLES[m.role].label}</span></span>
              <button className="icon-btn" disabled={busy} onClick={() => removeMember(m)} aria-label={`Remove ${m.email}`} title="Remove">×</button>
            </li>
          ))}
        </ul>
      )}

      <form className="row nowrap" onSubmit={add}>
        <select value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Add member">
          <option value="">Add a member…</option>
          {allUsers.filter((u) => !memberIds.has(u.id)).map((u) => <option key={u.id} value={u.id}>{u.email}</option>)}
        </select>
        <button className="btn btn-sm" disabled={busy || !adding}>Add</button>
      </form>
    </section>
  )
}
