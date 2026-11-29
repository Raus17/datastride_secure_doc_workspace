import { useState } from 'react'
import { api } from '../lib/api'
import { useLoad, useNow } from '../lib/hooks'
import { fileKind, formatDateTime, formatRemaining } from '../lib/format'
import { Async, Empty } from './ui'
import { useAction } from './toast'
import { ConfirmModal } from './Modal'

export default function TrashPage({ user, onChanged, refreshKey }) {
  const result = useLoad(() => api.trash(), [refreshKey])
  const [run, busy] = useAction()
  const [confirm, setConfirm] = useState(null)
  const now = useNow(60000)

  const done = () => { result.reload(); onChanged() }
  const restore = async (d) => { if (await run(() => api.restore(d.id), `Restored “${d.name}”`)) done() }
  const destroy = async () => {
    if (await run(() => api.deleteForever(confirm.id), 'Permanently deleted')) done()
    setConfirm(null)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h1>Trash</h1>
          <p className="muted">Deleted documents stay here for 7 days, then they're removed for good.</p>
        </div>
      </div>

      <Async result={result}>
        {(docs) => docs.length === 0 ? <Empty title="Trash is empty" /> : (
          <div className="table-wrap">
            <table className="table cards-sm">
              <thead><tr><th>Name</th><th>Owner</th><th>Deleted</th><th>Removed for good in</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {docs.map((d) => {
                  const own = d.access === 'owner'
                  return (
                    <tr key={d.id}>
                      <td>
                        <span className="doc-name">
                          <span className={`kind kind-${fileKind(d.name).toLowerCase()}`}>{fileKind(d.name)}</span>
                          <span className="doc-name-text">
                            {own ? <a href={`#/doc/${d.id}`} className="truncate">{d.name}</a> : <span className="truncate">{d.name}</span>}
                            {!own && <span className="muted small">Shared with you · content unavailable</span>}
                          </span>
                        </span>
                      </td>
                      <td data-label="Owner">{d.owner_id === user.id ? 'You' : d.owner}</td>
                      <td data-label="Deleted" className="muted">{formatDateTime(d.deleted_at)} by {d.deleted_by === user.email ? 'you' : d.deleted_by}</td>
                      <td data-label="Removed in" className="muted">{formatRemaining(d.purge_at - now)}</td>
                      <td className="actions">
                        {own && (
                          <>
                            <button className="btn btn-sm" disabled={busy} onClick={() => restore(d)}>Restore</button>
                            <button className="btn btn-sm btn-danger" disabled={busy} onClick={() => setConfirm(d)}>Delete forever</button>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Async>

      {confirm && (
        <ConfirmModal title="Delete forever?" confirmLabel="Delete forever" danger busy={busy} onClose={() => setConfirm(null)} onConfirm={destroy}>
          <p>“{confirm.name}” and all its versions will be permanently deleted. This can't be undone.</p>
        </ConfirmModal>
      )}
    </section>
  )
}
