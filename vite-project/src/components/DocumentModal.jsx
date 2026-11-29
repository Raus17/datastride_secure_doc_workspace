import { useState } from 'react'
import Modal from './Modal'
import { can, effectiveLevel, LEVEL_LABELS } from '../lib/permissions'
import { formatDate, formatSize } from '../lib/format'

export default function DocumentModal({ doc, user, users, onClose, onSave }) {
  const editable = can.edit(user, doc)
  const [name, setName] = useState(doc.name)
  const [description, setDescription] = useState(doc.description)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const owner = users.find((u) => u.id === doc.ownerId)
  const dirty = name !== doc.name || description !== doc.description

  const save = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await onSave(doc.id, { name, description })
      setSaved(true)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Modal
      title="Document details"
      onClose={onClose}
      footer={
        <>
          {doc.dataUrl && <a className="btn" href={doc.dataUrl} download={doc.name}>Download</a>}
          {editable ? (
            <button className="btn btn-primary" form="doc-form" disabled={!dirty}>Save changes</button>
          ) : (
            <button className="btn btn-primary" onClick={onClose}>Close</button>
          )}
        </>
      }
    >
      <Preview doc={doc} />

      <form id="doc-form" className="stack" onSubmit={save}>
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => { setName(e.target.value); setSaved(false) }} readOnly={!editable} />
        </label>
        <label className="field">
          <span>Description</span>
          <textarea rows={3} value={description} onChange={(e) => { setDescription(e.target.value); setSaved(false) }} readOnly={!editable} />
        </label>
      </form>

      {error && <p className="error">{error}</p>}
      {saved && !dirty && <p className="success small">Saved.</p>}

      <dl className="meta">
        <div><dt>Owner</dt><dd>{owner?.name ?? 'Unknown'}</dd></div>
        <div><dt>Your access</dt><dd>{LEVEL_LABELS[effectiveLevel(user, doc)]}</dd></div>
        <div><dt>Size</dt><dd>{formatSize(doc.size)}</dd></div>
        <div><dt>Uploaded</dt><dd>{formatDate(doc.createdAt)}</dd></div>
        <div><dt>Last updated</dt><dd>{formatDate(doc.updatedAt)}</dd></div>
        <div><dt>Shared with</dt><dd>{Object.keys(doc.shares).length} people</dd></div>
      </dl>
    </Modal>
  )
}

function Preview({ doc }) {
  if (!doc.dataUrl) {
    return <div className="preview preview-empty muted small">No preview available for this sample file.</div>
  }
  if (doc.type.startsWith('image/')) {
    return <div className="preview"><img src={doc.dataUrl} alt={doc.name} /></div>
  }
  if (doc.type === 'application/pdf' || doc.type.startsWith('text/')) {
    return <div className="preview"><iframe src={doc.dataUrl} title={doc.name} /></div>
  }
  return <div className="preview preview-empty muted small">Preview isn’t supported for this file type — download it to open.</div>
}
