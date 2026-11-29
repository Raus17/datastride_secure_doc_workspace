// Global roles decide what a user can do in the app overall.
// Per-document permissions decide what they can do with a given document.
// A user's effective access is the document permission, capped by their role.

export const ROLES = {
  admin: { label: 'Admin', description: 'Full access to every document and user management' },
  editor: { label: 'Editor', description: 'Can upload documents and edit or share what they have access to' },
  viewer: { label: 'Viewer', description: 'Read-only: can view documents shared with them' },
}

// Ordered from least to most access.
export const LEVELS = ['view', 'edit', 'manage', 'owner']

export const LEVEL_LABELS = {
  view: 'Can view',
  edit: 'Can edit',
  manage: 'Can manage',
  owner: 'Owner',
}

const ROLE_CAP = { admin: 'owner', editor: 'manage', viewer: 'view' }

const rank = (level) => LEVELS.indexOf(level)

export function effectiveLevel(user, doc) {
  if (!user || !doc) return null
  if (user.role === 'admin' || doc.ownerId === user.id) return 'owner'
  const granted = doc.shares[user.id]
  if (!granted) return null
  const cap = ROLE_CAP[user.role]
  return rank(granted) <= rank(cap) ? granted : cap
}

const atLeast = (user, doc, level) => {
  const lvl = effectiveLevel(user, doc)
  return lvl !== null && rank(lvl) >= rank(level)
}

export const can = {
  upload: (user) => user.role !== 'viewer',
  manageUsers: (user) => user.role === 'admin',
  view: (user, doc) => atLeast(user, doc, 'view'),
  edit: (user, doc) => atLeast(user, doc, 'edit'),
  share: (user, doc) => atLeast(user, doc, 'manage'),
  delete: (user, doc) => atLeast(user, doc, 'owner'),
}
