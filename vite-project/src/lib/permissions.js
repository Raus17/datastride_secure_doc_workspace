// Display labels only. The backend decides access and returns it as `access` on each document.

export const ROLES = {
  admin: { label: 'Admin', description: 'Full access to every document, users and groups' },
  editor: { label: 'Editor', description: 'Can upload, edit shared documents and share with view access' },
  viewer: { label: 'Viewer', description: 'Read-only: always limited to view, even if given edit' },
}

export const LEVEL_LABELS = { view: 'Can view', edit: 'Can edit', owner: 'Owner' }

export const can = {
  upload: (user) => user.role !== 'viewer',
  admin: (user) => user.role === 'admin',
  edit: (doc) => doc.access === 'edit' || doc.access === 'owner',
  share: (doc) => doc.access === 'edit' || doc.access === 'owner',
  own: (doc) => doc.access === 'owner',
}
