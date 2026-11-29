export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function fileKind(doc) {
  const ext = doc.name.split('.').pop().toLowerCase()
  if (['pdf'].includes(ext)) return 'PDF'
  if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) return 'DOC'
  if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) return 'XLS'
  if (['ppt', 'pptx', 'odp'].includes(ext)) return 'PPT'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) return 'IMG'
  if (['txt', 'md'].includes(ext)) return 'TXT'
  return 'FILE'
}

export function initials(name) {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}
