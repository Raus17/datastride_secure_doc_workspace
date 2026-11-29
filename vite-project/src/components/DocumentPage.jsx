import { useState } from 'react'
import { api, downloadVersion } from '../lib/api'
import { useLoad, navigate } from '../lib/hooks'
import { can, LEVEL_LABELS } from '../lib/permissions'
import { formatDateTime, formatSize, fileKind } from '../lib/format'
import { Async } from './ui'
import { useAction, useToast } from './toast'
import { ConfirmModal } from './Modal'
import FileView from './FileView'
import UploadModal from './UploadModal'
import SharePanel from './SharePanel'
import LinksPanel from './LinksPanel'

export default function DocumentPage({ id, user, onChanged }) {
  const result = useLoad(() => api.getDoc(id), [id])

  return (
    <section className="panel">
      <a href="#/" className="back-link">← Back to documents</a>
      <Async result={result} loadingText="Loading document…">
        {(doc) => <DocumentView doc={doc} user={user} reload={result.reload} onChanged={onChanged} />}
      </Async>
    </section>
  )
}

function DocumentView({ doc, user, reload, onChanged }) {
  const notify = useToast()
  const [run, busy] = useAction()
  const [modal, setModal] = useState(null)
  const latest = doc.versions[0]
  const trashed = !!doc.deleted_at

  const refresh = () => { reload(); onChanged() }

  const addVersion = async (file) => {
    const { num } = await api.addVersion(doc.id, file)
    notify(`Uploaded version ${num}`)
    refresh()
  }

  const trash = async () => {
    if (await run(() => api.moveToTrash(doc.id), 'Moved to trash. It can be restored for 7 days.')) {
      onChanged()
      navigate('/')
    }
  }
  const restore = async () => { if (await run(() => api.restore(doc.id), 'Document restored')) refresh() }
  const destroy = async () => {
    if (await run(() => api.deleteForever(doc.id), 'Document permanently deleted')) {
      onChanged()
      navigate('/trash')
    }
  }

  return (
    <>
      {trashed && (
        <div className="banner banner-warn">
          <span>This document is in the trash. It will be permanently deleted 7 days after it was removed.</span>
          <span className="row">
            <button className="btn btn-sm" disabled={busy} onClick={restore}>Restore</button>
            <button className="btn btn-sm btn-danger" onClick={() => setModal('destroy')}>Delete forever</button>
          </span>
        </div>
      )}

      <div className="doc-head">
        <span className={`kind kind-lg kind-${fileKind(doc.name).toLowerCase()}`}>{fileKind(doc.name)}</span>
        <div className="doc-head-text">
          <h1 className="break">{doc.name}</h1>
          <p className="muted small">
            {formatSize(doc.size)} · Owner {doc.owner_id === user.id ? 'you' : doc.owner} · Updated {formatDateTime(doc.updated_at)}
          </p>
        </div>
        <span className={`badge level-${doc.access}`}>{LEVEL_LABELS[doc.access]}</span>
      </div>

      <div className="row">
        <button className="btn" onClick={() => run(() => downloadVersion(doc.id, latest))}>Download</button>
        {can.edit(doc) && !trashed && <button className="btn" onClick={() => setModal('version')}>Upload new version</button>}
        {can.own(doc) && !trashed && <button className="btn btn-danger" onClick={() => setModal('trash')}>Move to trash</button>}
      </div>

      <div className="doc-grid">
        <div className="stack">
          <FileView type={doc.type} reloadKey={`${doc.id}:${latest.num}`} load={() => api.fileResponse(doc.id, latest.num, true)} />
        </div>

        <aside className="stack">
          <Card title={`Versions (${doc.versions.length})`}>
            <ul className="list">
              {doc.versions.map((v) => (
                <li key={v.num}>
                  <span className="list-main">
                    <strong>v{v.num}</strong> <span className="truncate">{v.name}</span>
                    <span className="muted small">{formatSize(v.size)} · {v.uploaded_by} · {formatDateTime(v.uploaded_at)}</span>
                  </span>
                  <button className="btn btn-sm" onClick={() => run(() => downloadVersion(doc.id, v))}>Download</button>
                </li>
              ))}
            </ul>
          </Card>

          {can.share(doc) && !trashed && (
            <Card title="Sharing">
              <SharePanel doc={doc} user={user} onChanged={refresh} />
            </Card>
          )}

          {can.own(doc) && !trashed && (
            <Card title="Temporary links">
              <LinksPanel doc={doc} onChanged={reload} />
            </Card>
          )}
        </aside>
      </div>

      {modal === 'version' && (
        <UploadModal title="Upload new version" note="The current version is kept in the history." onClose={() => setModal(null)} onUpload={addVersion} />
      )}
      {modal === 'trash' && (
        <ConfirmModal title="Move to trash?" confirmLabel="Move to trash" danger busy={busy} onClose={() => setModal(null)} onConfirm={trash}>
          <p>“{doc.name}” will be hidden from everyone. You can restore it from the trash within 7 days, with all versions and sharing intact.</p>
        </ConfirmModal>
      )}
      {modal === 'destroy' && (
        <ConfirmModal title="Delete forever?" confirmLabel="Delete forever" danger busy={busy} onClose={() => setModal(null)} onConfirm={destroy}>
          <p>“{doc.name}” and all {doc.versions.length} versions will be permanently deleted. This can't be undone.</p>
        </ConfirmModal>
      )}
    </>
  )
}

export function Card({ title, children }) {
  return (
    <section className="card">
      <h2 className="card-title">{title}</h2>
      {children}
    </section>
  )
}
