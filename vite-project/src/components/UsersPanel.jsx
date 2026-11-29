import { initials } from '../lib/format'
import { ROLES } from '../lib/permissions'

export default function UsersPanel({ users, currentUser, onChangeRole }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h1>Users &amp; roles</h1>
          <p className="muted">A role sets the most a person can do. Document sharing can grant less, never more.</p>
        </div>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr><th>User</th><th>Email</th><th>Role</th><th className="hide-sm">What they can do</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <span className="person">
                    <span className="avatar sm">{initials(u.name)}</span>
                    {u.name}{u.id === currentUser.id && <span className="muted small"> (you)</span>}
                  </span>
                </td>
                <td className="muted">{u.email}</td>
                <td>
                  <select
                    value={u.role}
                    disabled={u.id === currentUser.id}
                    title={u.id === currentUser.id ? "You can't change your own role" : undefined}
                    onChange={(e) => onChangeRole(u.id, e.target.value)}
                    aria-label={`Role for ${u.name}`}
                  >
                    {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{r.label}</option>)}
                  </select>
                </td>
                <td className="muted small hide-sm">{ROLES[u.role].description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
