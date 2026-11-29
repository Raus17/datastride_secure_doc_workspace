import { useCallback, useEffect, useState } from 'react'
import { api, session } from './lib/api'
import { navigate, useRoute } from './lib/hooks'
import { can, ROLES } from './lib/permissions'
import AuthPage from './components/AuthPage'
import DocumentList from './components/DocumentList'
import DocumentPage from './components/DocumentPage'
import TrashPage from './components/TrashPage'
import PublicViewer from './components/PublicViewer'
import UploadModal from './components/UploadModal'
import UsersPage from './components/admin/UsersPage'
import GroupsPage from './components/admin/GroupsPage'
import AuditPage from './components/admin/AuditPage'
import { Avatar, ErrorBox, Loading, ToastProvider } from './components/ui'
import { useToast } from './components/toast'
import './App.css'

export default function App() {
  const route = useRoute()
  const link = route.match(/^\/link\/(.+)$/)

  return (
    <ToastProvider>
      {link ? <PublicViewer token={decodeURIComponent(link[1])} /> : <SignedInApp route={route} />}
    </ToastProvider>
  )
}

function SignedInApp({ route }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(session.token ? 'loading' : 'signed-out')
  const [error, setError] = useState(null)

  const loadMe = useCallback(async () => {
    try {
      setUser(await api.me())
      setStatus('ready')
    } catch (e) {
      if (e.status === 401) setStatus('signed-out')
      else { setError(e); setStatus('error') }
    }
  }, [])

  useEffect(() => {
    session.onExpired = () => { setUser(null); setStatus('signed-out') }
    if (session.token) loadMe()
  }, [loadMe])

  // Background refresh after actions: keeps the role current, ignores network blips.
  const refreshMe = useCallback(() => api.me().then(setUser).catch(() => {}), [])

  const onAuth = (token, u) => {
    session.token = token
    setUser(u)
    setStatus('ready')
    navigate('/')
  }

  const logout = () => {
    session.token = null
    setUser(null)
    setStatus('signed-out')
  }

  if (status === 'signed-out') return <AuthPage onAuth={onAuth} />
  if (status === 'loading') return <div className="center-screen"><Loading /></div>
  if (status === 'error') return <div className="center-screen"><ErrorBox error={error} onRetry={() => { setStatus('loading'); loadMe() }} /></div>
  return <Shell user={user} route={route} onLogout={logout} refreshMe={refreshMe} />
}

const NAV = [
  { path: '/', label: 'All documents', count: 'all' },
  { path: '/mine', label: 'My documents', count: 'mine' },
  { path: '/shared', label: 'Shared with me', count: 'shared' },
  { path: '/trash', label: 'Trash', count: 'trash' },
]
const ADMIN_NAV = [
  { path: '/users', label: 'Users & roles' },
  { path: '/groups', label: 'Groups' },
  { path: '/activity', label: 'Activity' },
]

function Shell({ user, route, onLogout, refreshMe }) {
  const notify = useToast()
  const [stats, setStats] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [menuFor, setMenuFor] = useState(null) // the mobile menu closes when the route changes
  const menuOpen = menuFor === route

  // Re-read counts and the user's role whenever something changes or the page changes,
  // so a role change made by an admin shows up on the next action.
  const refresh = useCallback(() => {
    api.stats().then(setStats).catch(() => {})
    refreshMe()
  }, [refreshMe])
  useEffect(() => { refresh() }, [refresh, route, refreshKey])

  const changed = () => setRefreshKey((k) => k + 1)

  const upload = async (file) => {
    const { id } = await api.upload(file)
    notify(`Uploaded “${file.name}”`)
    changed()
    navigate(`/doc/${id}`)
  }

  const doc = route.match(/^\/doc\/([\w-]+)$/)
  const isAdmin = can.admin(user)
  let page
  if (doc) page = <DocumentPage key={doc[1]} id={doc[1]} user={user} onChanged={changed} />
  else if (route === '/mine') page = <DocumentList scope="mine" user={user} refreshKey={refreshKey} />
  else if (route === '/shared') page = <DocumentList scope="shared" user={user} refreshKey={refreshKey} />
  else if (route === '/trash') page = <TrashPage user={user} onChanged={changed} refreshKey={refreshKey} />
  else if (route === '/users' && isAdmin) page = <UsersPage user={user} onRoleChanged={refreshMe} />
  else if (route === '/groups' && isAdmin) page = <GroupsPage />
  else if (route === '/activity' && isAdmin) page = <AuditPage />
  else page = <DocumentList scope="all" user={user} refreshKey={refreshKey} />

  const navItem = (n) => (
    <a key={n.path} href={`#${n.path}`} className={`nav-item ${route === n.path || (n.path === '/' && route === '/') ? 'active' : ''}`}>
      {n.label}
      {n.count && stats && <span className="count">{stats[n.count]}</span>}
    </a>
  )

  return (
    <div className="app">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="sidebar-top">
          <a href="#/" className="brand"><span className="brand-mark">▤</span> DocShare</a>
          <button className="icon-btn menu-btn" onClick={() => setMenuFor(menuOpen ? null : route)} aria-label="Menu" aria-expanded={menuOpen}>☰</button>
        </div>

        <div className="sidebar-body">
          {can.upload(user) ? (
            <button className="btn btn-primary btn-block" onClick={() => setUploading(true)}>+ Upload</button>
          ) : (
            <p className="muted small note">Viewers can open shared documents but can't upload.</p>
          )}

          <nav className="nav" aria-label="Documents">{NAV.map(navItem)}</nav>
          {isAdmin && (
            <nav className="nav" aria-label="Admin">
              <span className="nav-label">Admin</span>
              {ADMIN_NAV.map(navItem)}
            </nav>
          )}

          <div className="sidebar-foot">
            <div className="me">
              <Avatar email={user.email} />
              <span className="me-text">
                <strong className="truncate">{user.email}</strong>
                <span className={`badge role-${user.role}`}>{ROLES[user.role].label}</span>
              </span>
            </div>
            <button className="btn btn-sm" onClick={onLogout}>Sign out</button>
          </div>
        </div>
      </aside>

      <main className="main">{page}</main>

      {uploading && <UploadModal onClose={() => setUploading(false)} onUpload={upload} note="New documents are private until you share them." />}
    </div>
  )
}
