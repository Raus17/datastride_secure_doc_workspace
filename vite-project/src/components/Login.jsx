import { ROLES } from '../lib/permissions'
import { initials } from '../lib/format'

// Demo sign-in: pick a seeded user. Replace with a real auth flow later.
export default function Login({ users, onLogin }) {
  return (
    <div className="login">
      <div className="login-card">
        <div className="brand brand-lg">
          <span className="brand-mark">▤</span> DocShare
        </div>
        <p className="muted">Sign in as a demo user to see how roles and document permissions work.</p>
        <ul className="login-users">
          {users.map((u) => (
            <li key={u.id}>
              <button className="login-user" onClick={() => onLogin(u.id)}>
                <span className="avatar">{initials(u.name)}</span>
                <span className="login-user-text">
                  <strong>{u.name}</strong>
                  <span className="muted small">{u.email}</span>
                </span>
                <span className={`badge role-${u.role}`}>{ROLES[u.role].label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

