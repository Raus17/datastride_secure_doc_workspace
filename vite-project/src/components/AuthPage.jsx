import { useState } from 'react'
import { api } from '../lib/api'
import { FieldError } from './ui'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function AuthPage({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const register = mode === 'register'

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!EMAIL.test(email.trim())) next.email = 'Enter a valid email address.'
    if (register ? password.length < 6 : !password) next.password = register ? 'Use at least 6 characters.' : 'Enter your password.'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      const { token, user } = await (register ? api.register : api.login)(email.trim(), password)
      onAuth(token, user)
    } catch (err) {
      setErrors({ form: err.message })
      setBusy(false)
    }
  }

  const switchMode = () => {
    setMode(register ? 'login' : 'register')
    setErrors({})
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="brand brand-lg"><span className="brand-mark">▤</span> DocShare</div>
        <div>
          <h1 className="login-title">{register ? 'Create your account' : 'Sign in'}</h1>
          <p className="muted small">
            {register ? 'The first account becomes the admin. Everyone after starts as an editor.' : 'Upload, manage and share documents with your team.'}
          </p>
        </div>

        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} aria-invalid={!!errors.email}
            onChange={(e) => setEmail(e.target.value)} />
          <FieldError>{errors.email}</FieldError>
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" autoComplete={register ? 'new-password' : 'current-password'} value={password}
            aria-invalid={!!errors.password} onChange={(e) => setPassword(e.target.value)} />
          <FieldError>{errors.password}</FieldError>
        </label>

        <FieldError>{errors.form}</FieldError>

        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
        </button>
        <p className="muted small center">
          {register ? 'Already have an account?' : 'New here?'}{' '}
          <button type="button" className="link-btn" onClick={switchMode}>{register ? 'Sign in' : 'Create an account'}</button>
        </p>
      </form>
    </div>
  )
}
