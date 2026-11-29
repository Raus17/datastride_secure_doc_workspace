import { useState } from 'react'
import { api } from '../lib/api'
import { useLoad } from '../lib/hooks'
import { can, ROLES } from '../lib/permissions'
import { Async, Avatar, Empty, FieldError } from './ui'
import { useAction } from './toast'
import { ConfirmModal } from './Modal'

export default function GroupsPage({ user }) {
  const groups = useLoad(() => api.groups(), [])
  const directory = useLoad(() => api.directory(), [])
  const [run, busy] = useAction()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(null)
  const canCreate = can.upload(user) // editors and admins

  const create = async (e) => {
    e.preventDefault()
    if (!name.trim()) return setError('Enter a group name.')
    setError('')
    if (await run(() => api.createGroup(name.trim()), `Created “${name.trim()}”. Add your teammates below.`)) {
      setName('')
      groups.reload()
    }
  }

  const confirmed = async () => {
    const { group, action } = confirm
    const ok = action === 'delete'
      ? await run(() => api.deleteGroup(group.id), 'Group deleted')
      : await run(() => api.removeMember(group.id, user.id), `You left “${group.name}”`)
    if (ok) groups.reload()
    setConfirm(null)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h1>Groups</h1>
          <p className="muted">
            Put your teammates in a group, then share a document with the group to give everyone in it access.
            People added later get access too; anyone removed loses it straight away.
          </p>
        </div>
      </div>

      {canCreate ? (
        <>
          <form className="row" onSubmit={create}>
            <input placeholder="New group name, e.g. Marketing team" value={name} aria-label="New group name" aria-invalid={!!error}
              maxLength={80} onChange={(e) => { setName(e.target.value); setError('') }} />
            <button className="btn btn-primary" disabled={busy}>Create group</button>
          </form>
          <FieldError>{error}</FieldError>
        </>
      ) : (
        <p className="muted small note">Viewers can't create groups, but you can see the groups you belong to.</p>
      )}

      <Async result={groups}>
        {(list) => list.length === 0 ? (
          <Empty title={canCreate ? 'No groups yet' : "You're not in any groups yet"}>
            {canCreate && 'Create one above, then add your teammates to it.'}
          </Empty>
        ) : (
          <div className="group-grid">
            {list.map((g) => (
              <GroupCard key={g.id} group={g} user={user} allUsers={directory.data?.users || []} run={run} busy={busy}
                onChanged={groups.reload}
                onDelete={() => setConfirm({ group: g, action: 'delete' })}
                onLeave={() => setConfirm({ group: g, action: 'leave' })} />
            ))}
          </div>
        )}
      </Async>

      {confirm?.action === 'delete' && (
        <ConfirmModal title="Delete group?" confirmLabel="Delete group" danger busy={busy} onClose={() => setConfirm(null)} onConfirm={confirmed}>
          <p>“{confirm.group.name}” will be deleted, and its {confirm.group.members.length} members lose any access they had only through this group.</p>
        </ConfirmModal>
      )}
      {confirm?.action === 'leave' && (
        <ConfirmModal title="Leave group?" confirmLabel="Leave group" danger busy={busy} onClose={() => setConfirm(null)} onConfirm={confirmed}>
          <p>You'll lose access to documents shared with “{confirm.group.name}” unless they were also shared with you directly.</p>
        </ConfirmModal>
      )}
    </section>
  )
}

function GroupCard({ group, user, allUsers, run, busy, onChanged, onDelete, onLeave }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(group.name)
  const [adding, setAdding] = useState('')
  const memberIds = new Set(group.members.map((m) => m.id))
  const manage = group.can_manage
  const isMember = memberIds.has(user.id)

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
          <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-label="Group name" />
          <button className="btn btn-sm btn-primary" disabled={busy || !name.trim()}>Save</button>
          <button type="button" className="btn btn-sm" onClick={() => { setEditing(false); setName(group.name) }}>Cancel</button>
        </form>
      ) : (
        <div className="card-head">
          <div className="list-main">
            <h2 className="card-title truncate">{group.name} <span className="muted">· {group.members.length}</span></h2>
            <span className="muted small">
              {group.created_by === user.id ? 'You manage this group' : group.manager ? `Managed by ${group.manager}` : 'Managed by admins'}
            </span>
          </div>
          <span className="row nowrap">
            {manage && <button className="btn btn-sm btn-ghost" onClick={() => setEditing(true)}>Rename</button>}
            {manage && <button className="btn btn-sm btn-danger" onClick={onDelete}>Delete</button>}
            {!manage && isMember && <button className="btn btn-sm btn-ghost" onClick={onLeave}>Leave</button>}
          </span>
        </div>
      )}

      {group.members.length === 0 ? <p className="muted small">No members yet.</p> : (
        <ul className="list">
          {group.members.map((m) => (
            <li key={m.id}>
              <Avatar email={m.email} small />
              <span className="list-main">
                <span className="truncate">{m.email}{m.id === user.id && <span className="muted"> (you)</span>}</span>
                <span className="muted small">{ROLES[m.role].label}</span>
              </span>
              {manage && (
                <button className="icon-btn" disabled={busy} onClick={() => removeMember(m)} aria-label={`Remove ${m.email}`} title="Remove">×</button>
              )}
            </li>
          ))}
        </ul>
      )}

      {manage && (
        <form className="row nowrap" onSubmit={add}>
          <select value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Add member">
            <option value="">Add a teammate…</option>
            {allUsers.filter((u) => !memberIds.has(u.id)).map((u) => <option key={u.id} value={u.id}>{u.email}</option>)}
          </select>
          <button className="btn btn-sm" disabled={busy || !adding}>Add</button>
        </form>
      )}
    </section>
  )
}
