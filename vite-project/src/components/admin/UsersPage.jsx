import { api } from '../../lib/api'
import { useLoad } from '../../lib/hooks'
import { ROLES } from '../../lib/permissions'
import { formatDate } from '../../lib/format'
import { Async, Avatar, Empty } from '../ui'
import { useAction } from '../toast'

export default function UsersPage({ user, onRoleChanged }) {
  const result = useLoad(() => api.users(), [])
  const [run, busy] = useAction()

  const setRole = async (u, role) => {
    if (await run(() => api.setRole(u.id, role), `${u.email} is now ${ROLES[role].label}`)) {
      result.reload()
      if (u.id === user.id) onRoleChanged()
    }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h1>Users &amp; roles</h1>
          <p className="muted">A role sets the most someone can do. Changes apply on their next action.</p>
        </div>
      </div>

      <Async result={result}>
        {(users) => users.length === 0 ? <Empty title="No users" /> : (
          <div className="table-wrap">
            <table className="table cards-sm">
              <thead><tr><th>User</th><th>Role</th><th>What they can do</th><th>Joined</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span className="person">
                        <Avatar email={u.email} small />
                        <span className="truncate">{u.email}{u.id === user.id && <span className="muted"> (you)</span>}</span>
                      </span>
                    </td>
                    <td data-label="Role">
                      <select value={u.role} disabled={busy} onChange={(e) => setRole(u, e.target.value)} aria-label={`Role for ${u.email}`}>
                        {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
                      </select>
                    </td>
                    <td data-label="Can" className="muted small">{ROLES[u.role].description}</td>
                    <td data-label="Joined" className="muted">{formatDate(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Async>
    </section>
  )
}
