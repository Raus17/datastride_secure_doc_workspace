import { api } from '../../lib/api'
import { useLoad } from '../../lib/hooks'
import { formatDateTime } from '../../lib/format'
import { Async, Empty } from '../ui'

const LABELS = {
  'user.register': 'registered',
  'user.role': 'changed a role',
  'document.upload': 'uploaded',
  'document.version': 'uploaded a new version',
  'document.trash': 'moved to trash',
  'document.restore': 'restored',
  'document.delete': 'permanently deleted',
  'share.add': 'shared',
  'share.update': 'changed access',
  'share.remove': 'removed access',
  'link.create': 'created a link',
  'link.revoke': 'revoked a link',
  'group.create': 'created a group',
  'group.rename': 'renamed a group',
  'group.delete': 'deleted a group',
  'group.member_add': 'added a group member',
  'group.member_remove': 'removed a group member',
  'group.leave': 'left a group',
}

function describe(e) {
  const d = e.details || {}
  switch (e.action) {
    case 'user.role': return `${d.email}: ${d.from} → ${d.to}`
    case 'share.add': case 'share.update': return [d.user || d.group, d.level].filter(Boolean).join(' · ')
    case 'link.create': return `${d.minutes} min`
    case 'document.version': return `v${d.num} · ${d.name}`
    case 'group.member_add': return `${d.email} → ${d.group}`
    case 'group.rename': return `${d.from} → ${d.to}`
    default: return d.name || d.email || ''
  }
}

export default function AuditPage() {
  const result = useLoad(() => api.audit(), [])

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h1>Activity</h1>
          <p className="muted">Who did what, most recent first (last 200 events).</p>
        </div>
        <button className="btn" onClick={result.reload} disabled={result.loading}>Refresh</button>
      </div>

      <Async result={result}>
        {(events) => events.length === 0 ? <Empty title="No activity yet" /> : (
          <div className="table-wrap">
            <table className="table cards-sm">
              <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="muted nowrap">{formatDateTime(e.created_at)}</td>
                    <td data-label="Who">{e.actor || 'deleted user'}</td>
                    <td data-label="Action">
                      {LABELS[e.action] || e.action}
                      {e.document_id && e.action !== 'document.delete' && <> · <a href={`#/doc/${e.document_id}`}>open</a></>}
                    </td>
                    <td data-label="Details" className="muted small break">{describe(e)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Async>
    </section>
  )
}
