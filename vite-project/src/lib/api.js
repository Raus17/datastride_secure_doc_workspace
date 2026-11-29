// Mock API backed by localStorage. Every function is async and checks
// permissions server-style, so it can be replaced with fetch('/api/...') calls
// to a real backend without changing the components.

import { can } from './permissions'

const KEY = 'docshare-db-v1'
const MAX_INLINE_BYTES = 2 * 1024 * 1024 // larger files keep metadata only

const SEED = {
  users: [
    { id: 'u1', name: 'Asha Rao', email: 'asha@example.com', role: 'admin' },
    { id: 'u2', name: 'Ben Carter', email: 'ben@example.com', role: 'editor' },
    { id: 'u3', name: 'Chen Li', email: 'chen@example.com', role: 'editor' },
    { id: 'u4', name: 'Dana Fox', email: 'dana@example.com', role: 'viewer' },
  ],
  documents: [
    {
      id: 'd1', name: 'Q3 Financial Report.pdf', type: 'application/pdf', size: 482113,
      description: 'Quarterly numbers for the leadership review.',
      ownerId: 'u2', shares: { u3: 'view', u4: 'view' },
      createdAt: '2026-10-02T09:15:00Z', updatedAt: '2026-10-02T09:15:00Z', dataUrl: null,
    },
    {
      id: 'd2', name: 'Product Roadmap 2027.docx', type: 'application/msword', size: 120400,
      description: 'Draft roadmap – feedback welcome.',
      ownerId: 'u3', shares: { u2: 'edit', u4: 'edit' },
      createdAt: '2026-11-10T14:40:00Z', updatedAt: '2026-11-21T08:05:00Z', dataUrl: null,
    },
    {
      id: 'd3', name: 'Onboarding Checklist.txt', type: 'text/plain', size: 96,
      description: 'Steps for new team members.',
      ownerId: 'u1', shares: { u2: 'manage', u3: 'view', u4: 'view' },
      createdAt: '2026-09-18T11:00:00Z', updatedAt: '2026-09-18T11:00:00Z',
      dataUrl: 'data:text/plain;base64,' + btoa('1. Set up laptop\n2. Read handbook\n3. Meet your buddy\n4. Ship something small\n'),
    },
    {
      id: 'd4', name: 'Salary Bands.xlsx', type: 'application/vnd.ms-excel', size: 30500,
      description: 'Confidential – HR only.',
      ownerId: 'u1', shares: {},
      createdAt: '2026-08-01T10:00:00Z', updatedAt: '2026-08-01T10:00:00Z', dataUrl: null,
    },
  ],
}

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* fall through to seed */ }
  return structuredClone(SEED)
}

let db = load()

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    throw new Error('Browser storage is full. Delete some documents and try again.')
  }
}

const delay = (v) => new Promise((r) => setTimeout(() => r(v), 120))
const findUser = (id) => db.users.find((u) => u.id === id)

function getDocFor(userId, docId, check) {
  const user = findUser(userId)
  const doc = db.documents.find((d) => d.id === docId)
  if (!doc) throw new Error('Document not found')
  if (!check(user, doc)) throw new Error('You do not have permission to do that')
  return { user, doc }
}

const readFile = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })

export const api = {
  resetDemo() {
    db = structuredClone(SEED)
    save()
    return delay()
  },

  listUsers() {
    return delay(db.users.map((u) => ({ ...u })))
  },

  updateUserRole(actorId, userId, role) {
    if (!can.manageUsers(findUser(actorId))) throw new Error('Only admins can change roles')
    const u = findUser(userId)
    u.role = role
    save()
    return delay({ ...u })
  },

  listDocuments(userId) {
    const user = findUser(userId)
    return delay(
      db.documents
        .filter((d) => can.view(user, d))
        .map((d) => ({ ...d, shares: { ...d.shares } })),
    )
  },

  async uploadDocument(userId, file, description) {
    const user = findUser(userId)
    if (!can.upload(user)) throw new Error('Your role does not allow uploads')
    const dataUrl = file.size <= MAX_INLINE_BYTES ? await readFile(file) : null
    const now = new Date().toISOString()
    const doc = {
      id: 'd' + Date.now().toString(36),
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
      description: description.trim(),
      ownerId: userId,
      shares: {},
      createdAt: now,
      updatedAt: now,
      dataUrl,
    }
    db.documents.unshift(doc)
    save()
    return delay({ ...doc })
  },

  updateDocument(userId, docId, { name, description }) {
    const { doc } = getDocFor(userId, docId, can.edit)
    doc.name = name.trim() || doc.name
    doc.description = description.trim()
    doc.updatedAt = new Date().toISOString()
    save()
    return delay({ ...doc })
  },

  setShare(userId, docId, targetId, level) {
    const { doc } = getDocFor(userId, docId, can.share)
    if (targetId === doc.ownerId) throw new Error("The owner's access can't be changed")
    if (level) doc.shares[targetId] = level
    else delete doc.shares[targetId]
    save()
    return delay({ ...doc, shares: { ...doc.shares } })
  },

  deleteDocument(userId, docId) {
    getDocFor(userId, docId, can.delete)
    db.documents = db.documents.filter((d) => d.id !== docId)
    save()
    return delay()
  },
}
