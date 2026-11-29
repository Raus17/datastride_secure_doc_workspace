import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from './lib/api'
import { can, ROLES } from './lib/permissions'
import Login from './components/Login'
import { initials } from './lib/format'
import DocumentList from './components/DocumentList'
import UploadModal from './components/UploadModal'
import DocumentModal from './components/DocumentModal'
import ShareModal from './components/ShareModal'
import UsersPanel from './components/UsersPanel'
import './App.css'

const SESSION_KEY = 'docshare-user'

const VIEWS = {
  all: { label: 'All documents', empty: 'No documents yet.' },
  mine: { label: 'My documents', empty: "You haven't uploaded anything yet." },
  shared: { label: 'Shared with me', empty: 'Nothing has been shared with you yet.' },
}

function App() {
  const [users, setUsers] = useState([])
  const [userId, setUserId] = useState(() => sessionStorage.getItem(SESSION_KEY))
  const [docs, setDocs] = useState([])
  const [view, setView] = useState('all')
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null) // { type: 'upload' | 'details' | 'share', docId? }
  const [toast, setToast] = useState(null)

  const user = users.find((u) => u.id === userId)

  const notify = useCallback((text, kind = 'ok') => {
    setToast({ text, kind })
    setTimeout(() => setToast(null), 2800)
  }, [])

  const refresh = useCallback(async () => {
    const list = await api.listUsers()
    setUsers(list)
    if (userId) setDocs(await api.listDocuments(userId))
  }, [userId])

  useEffect(() => { refresh() }, [refresh])

  const login = (id) => {
    sessionStorage.setItem(SESSION_KEY, id)
    setUserId(id)
    setView('all')
  }

  const logout = () => {
    sessionStorage.removeItem(SESSION_KEY)
    setUserId(null)
    setDocs([])
    setModal(null)
  }

  const counts = useMemo(() => ({
    all: docs.length,
    mine: docs.filter((d) => d.ownerId === userId).length,
    shared: docs.filter((d) => d.ownerId !== userId && d.shares[userId]).length,
  }), [docs, userId])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return docs
      .filter((d) => view !== 'mine' || d.ownerId === userId)
      .filter((d) => view !== 'shared' || (d.ownerId !== userId && d.shares[userId]))
      .filter((d) => !q || d.name.toLowerCase().includes(q) || d.description.toLowerCase().includes(q))
  }, [docs, view, query, userId])

  if (!user) {
    return users.length ? <Login users={users} onLogin={login} /> : null
  }

  const act = async (fn, success) => {
    try {
      await fn()
      await refresh()
      if (success) notify(success)
    } catch (err) {
      notify(err.message, 'error')
      throw err
    }
  }

  const handleUpload = (file, description) =>
    act(() => api.uploadDocument(user.id, file, description), `Uploaded “${file.name}”`)

  const handleSave = (docId, changes) => act(() => api.updateDocument(user.id, docId, changes), 'Changes saved')

  const handleShare = (docId, targetId, level) => act(() => api.setShare(user.id, docId, targetId, level))

  const handleDelete = (doc) => {
    if (!window.confirm(`Delete “${doc.name}”? This can't be undone.`)) return
    act(() => api.deleteDocument(user.id, doc.id), 'Document deleted').catch(() => {})
  }

  const handleRole = (id, role) =>
    act(() => api.updateUserRole(user.id, id, role), 'Role updated').catch(() => {})

  const resetDemo = async () => {
    if (!window.confirm('Reset all demo data to the original sample documents?')) return
    await api.resetDemo()
    await refresh()
    notify('Demo data reset')
  }

  const activeDoc = modal?.docId && docs.find((d) => d.id === modal.docId)

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">▤</span> DocShare</div>

        {can.upload(user) ? (
          <button className="btn btn-primary btn-block" onClick={() => setModal({ type: 'upload' })}>
            + Upload
          </button>
        ) : (
          <p className="muted small note">Viewers can open shared documents but can't upload.</p>
        )}

        <nav className="nav">
          {Object.entries(VIEWS).map(([key, v]) => (
            <button key={key} className={`nav-item ${view === key ? 'active' : ''}`} onClick={() => setView(key)}>
              {v.label}<span className="count">{counts[key]}</span>
            </button>
          ))}
          {can.manageUsers(user) && (
            <button className={`nav-item ${view === 'users' ? 'active' : ''}`} onClick={() => setView('users')}>
              Users &amp; roles<span className="count">{users.length}</span>
            </button>
          )}
        </nav>

        <div className="sidebar-foot">
          <div className="me">
            <span className="avatar">{initials(user.name)}</span>
            <span className="me-text">
              <strong className="truncate">{user.name}</strong>
              <span className={`badge role-${user.role}`}>{ROLES[user.role].label}</span>
            </span>
          </div>
          <div className="row">
            <button className="btn btn-sm" onClick={logout}>Switch user</button>
            <button className="btn btn-sm btn-ghost" onClick={resetDemo}>Reset demo</button>
          </div>
        </div>
      </aside>

      <main className="main">
        {view === 'users' && can.manageUsers(user) ? (
          <UsersPanel users={users} currentUser={user} onChangeRole={handleRole} />
        ) : (
          <section className="panel">
            <div className="panel-head">
              <div>
                <h1>{VIEWS[view].label}</h1>
                <p className="muted">
                  {user.role === 'admin'
                    ? 'As an admin you can see and manage every document.'
                    : 'You only see documents you own or that were shared with you.'}
                </p>
              </div>
              <input
                className="search"
                type="search"
                placeholder="Search documents…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <DocumentList
              docs={visible}
              user={user}
              users={users}
              onOpen={(id) => setModal({ type: 'details', docId: id })}
              onShare={(id) => setModal({ type: 'share', docId: id })}
              onDelete={handleDelete}
              emptyText={query ? 'No documents match your search.' : VIEWS[view].empty}
            />
          </section>
        )}
      </main>

      {modal?.type === 'upload' && <UploadModal onClose={() => setModal(null)} onUpload={handleUpload} />}
      {modal?.type === 'details' && activeDoc && (
        <DocumentModal key={activeDoc.id} doc={activeDoc} user={user} users={users} onClose={() => setModal(null)} onSave={handleSave} />
      )}
      {modal?.type === 'share' && activeDoc && (
        <ShareModal doc={activeDoc} users={users} onClose={() => setModal(null)} onShare={handleShare} />
      )}

      {toast && <div className={`toast toast-${toast.kind}`} role="status">{toast.text}</div>}
    </div>
  )
}

export default App
