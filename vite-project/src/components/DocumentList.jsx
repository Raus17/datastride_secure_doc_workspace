import { can, effectiveLevel, LEVEL_LABELS } from '../lib/permissions'
import { fileKind, formatDate, formatSize } from '../lib/format'

export default function DocumentList({ docs, user, users, onOpen, onShare, onDelete, emptyText }) {
  const nameOf = (id) => (id === user.id ? 'You' : users.find((u) => u.id === id)?.name ?? 'Unknown')

  if (docs.length === 0) {
    return <div className="empty muted">{emptyText}</div>
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Name</th>
            <th className="hide-sm">Owner</th>
            <th>Your access</th>
            <th className="hide-sm">Shared</th>
            <th className="hide-md">Updated</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {docs.map((doc) => {
            const level = effectiveLevel(user, doc)
            const shareCount = Object.keys(doc.shares).length
            return (
              <tr key={doc.id}>
                <td>
                  <button className="doc-name" onClick={() => onOpen(doc.id)}>
                    <span className={`kind kind-${fileKind(doc).toLowerCase()}`}>{fileKind(doc)}</span>
                    <span className="doc-name-text">
                      <span className="truncate">{doc.name}</span>
                      <span className="muted small">{formatSize(doc.size)}</span>
                    </span>
                  </button>
                </td>
                <td className="hide-sm">{nameOf(doc.ownerId)}</td>
                <td><span className={`badge level-${level}`}>{LEVEL_LABELS[level]}</span></td>
                <td className="hide-sm muted">{shareCount ? `${shareCount} ${shareCount === 1 ? 'person' : 'people'}` : 'Private'}</td>
                <td className="hide-md muted">{formatDate(doc.updatedAt)}</td>
                <td className="actions">
                  <button className="btn btn-sm" onClick={() => onOpen(doc.id)}>Open</button>
                  {can.share(user, doc) && (
                    <button className="btn btn-sm" onClick={() => onShare(doc.id)}>Share</button>
                  )}
                  {can.delete(user, doc) && (
                    <button className="btn btn-sm btn-danger" onClick={() => onDelete(doc)}>Delete</button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
