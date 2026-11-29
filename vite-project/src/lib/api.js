// Thin client for the backend. Requests go to /api, which Vite proxies to localhost:5000.

const TOKEN_KEY = 'docshare-token'

export const MAX_FILE_SIZE = 5 * 1024 * 1024 // must match the backend
export const ALLOWED_EXTENSIONS = ['.pdf', '.txt', '.csv']

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

export const session = {
  get token() {
    try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
  },
  set token(value) {
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value)
      else localStorage.removeItem(TOKEN_KEY)
    } catch { /* storage unavailable: stay logged in for this tab only */ }
  },
  onExpired: () => {},
}

async function request(method, path, { body, file, raw, anonymous } = {}) {
  const headers = {}
  if (session.token && !anonymous) headers.Authorization = `Bearer ${session.token}`
  let payload
  if (file) {
    payload = new FormData()
    payload.append('file', file)
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let res
  try {
    res = await fetch(`/api${path}`, { method, headers, body: payload })
  } catch {
    throw new ApiError('Could not reach the server. Check that the backend is running.', 0)
  }

  if (res.status === 401 && session.token && !anonymous && !path.startsWith('/auth/')) {
    session.token = null
    session.onExpired()
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status)
  }
  if (raw) return res
  return res.status === 204 ? null : res.json()
}

// Returns an error message, or null if the file can be uploaded.
export function validateFile(file) {
  if (!file) return 'Choose a file to upload.'
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!ALLOWED_EXTENSIONS.includes(ext)) return 'Only PDF, TXT and CSV files are allowed.'
  if (file.size === 0) return 'The file is empty.'
  if (file.size > MAX_FILE_SIZE) return 'File exceeds the 5 MB limit.'
  return null
}

const qs = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString()
  return s ? `?${s}` : ''
}

export const api = {
  // auth
  login: (email, password) => request('POST', '/auth/login', { body: { email, password } }),
  register: (email, password) => request('POST', '/auth/register', { body: { email, password } }),
  me: () => request('GET', '/me'),
  directory: () => request('GET', '/directory'),

  // documents
  listDocs: (scope, q) => request('GET', `/docs${qs({ scope, q })}`),
  stats: () => request('GET', '/docs/stats'),
  getDoc: (id) => request('GET', `/docs/${id}`),
  upload: (file) => request('POST', '/docs', { file }),
  addVersion: (id, file) => request('POST', `/docs/${id}/versions`, { file }),
  fileResponse: (id, num, inline) => request('GET', `/docs/${id}/versions/${num}/file${inline ? '?inline=1' : ''}`, { raw: true }),

  // sharing
  share: (id, grantee, level) => request('POST', `/docs/${id}/shares`, { body: { ...grantee, level } }),
  updateShare: (id, sid, level) => request('PATCH', `/docs/${id}/shares/${sid}`, { body: { level } }),
  unshare: (id, sid) => request('DELETE', `/docs/${id}/shares/${sid}`),

  // trash
  trash: () => request('GET', '/trash'),
  moveToTrash: (id) => request('DELETE', `/docs/${id}`),
  restore: (id) => request('POST', `/docs/${id}/restore`),
  deleteForever: (id) => request('DELETE', `/docs/${id}/permanent`),

  // temporary links
  createLink: (id, minutes) => request('POST', `/docs/${id}/links`, { body: { minutes } }),
  revokeLink: (id, lid) => request('DELETE', `/docs/${id}/links/${lid}`),
  // public link routes never send the signed-in user's token
  publicInfo: (token) => request('GET', `/public/${encodeURIComponent(token)}`, { anonymous: true }),
  publicFileUrl: (token) => `/api/public/${encodeURIComponent(token)}/file`,

  // admin
  users: () => request('GET', '/users'),
  setRole: (uid, role) => request('PATCH', `/users/${uid}`, { body: { role } }),
  groups: () => request('GET', '/groups'),
  createGroup: (name) => request('POST', '/groups', { body: { name } }),
  renameGroup: (gid, name) => request('PATCH', `/groups/${gid}`, { body: { name } }),
  deleteGroup: (gid) => request('DELETE', `/groups/${gid}`),
  addMember: (gid, userId) => request('POST', `/groups/${gid}/members`, { body: { userId } }),
  removeMember: (gid, uid) => request('DELETE', `/groups/${gid}/members/${uid}`),
  audit: (documentId) => request('GET', `/audit${qs({ documentId, limit: 200 })}`),
}

// Downloads a version through fetch so the auth header is sent.
export async function downloadVersion(docId, version) {
  const res = await api.fileResponse(docId, version.num, false)
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: version.name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
