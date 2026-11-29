import { useState } from 'react'
import { api } from '../lib/api'
import { useLoad, navigate } from '../lib/hooks'
import { LEVEL_LABELS } from '../lib/permissions'
import { fileKind, formatDate, formatSize } from '../lib/format'
import { Async, Empty } from './ui'

const TITLES = {
  all: ['All documents', 'Everything you own or that was shared with you.'],
  mine: ['My documents', 'Documents you uploaded.'],
  shared: ['Shared with me', 'Documents other people shared with you or your groups.'],
}
const EMPTY = {
  all: 'No documents yet',
  mine: "You haven't uploaded anything yet",
  shared: 'Nothing has been shared with you yet',
}

export default function DocumentList({ scope, user, refreshKey }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const result = useLoad(() => api.listDocs(scope, search), [scope, search, refreshKey])
  const [title, subtitle] = TITLES[scope]

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h1>{title}</h1>
          <p className="muted">{user.role === 'admin' && scope === 'all' ? 'As an admin you can see every document.' : subtitle}</p>
        </div>
        <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); setSearch(query.trim()) }}>
          <input type="search" placeholder="Search by name…" value={query} aria-label="Search documents"
            onChange={(e) => { setQuery(e.target.value); if (!e.target.value) setSearch('') }} />
        </form>
      </div>

      <Async result={result}>
        {(docs) =>
          docs.length === 0 ? (
            <Empty title={search ? `No documents match “${search}”` : EMPTY[scope]}>
              {!search && scope !== 'shared' && user.role !== 'viewer' && 'Use the Upload button to add a PDF, TXT or CSV file.'}
            </Empty>
          ) : (
            <div className="table-wrap">
              <table className="table cards-sm">
                <thead>
                  <tr><th>Name</th><th>Owner</th><th>Your access</th><th>Shared</th><th>Updated</th></tr>
                </thead>
                <tbody>
                  {docs.map((d) => (
                    <tr key={d.id} className="clickable" onClick={() => navigate(`/doc/${d.id}`)}>
                      <td>
                        <a className="doc-name" href={`#/doc/${d.id}`} onClick={(e) => e.stopPropagation()}>
                          <span className={`kind kind-${fileKind(d.name).toLowerCase()}`}>{fileKind(d.name)}</span>
                          <span className="doc-name-text">
                            <span className="truncate">{d.name}</span>
                            <span className="muted small">{formatSize(d.size)}</span>
                          </span>
                        </a>
                      </td>
                      <td data-label="Owner">{d.owner_id === user.id ? 'You' : d.owner}</td>
                      <td data-label="Your access"><span className={`badge level-${d.access}`}>{LEVEL_LABELS[d.access]}</span></td>
                      <td data-label="Shared" className="muted">{d.share_count ? `${d.share_count} ${d.share_count === 1 ? 'grant' : 'grants'}` : 'Private'}</td>
                      <td data-label="Updated" className="muted">{formatDate(d.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </Async>
    </section>
  )
}
