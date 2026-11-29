import { useState } from 'react'
import Modal from './Modal'
import { formatSize } from '../lib/format'

export default function UploadModal({ onClose, onUpload }) {
  const [file, setFile] = useState(null)
  const [description, setDescription] = useState('')
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!file) return setError('Choose a file to upload.')
    setBusy(true)
    setError('')
    try {
      await onUpload(file, description)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Upload document"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="upload-form" disabled={busy || !file}>
            {busy ? 'Uploading…' : 'Upload'}
          </button>
        </>
      }
    >
      <form id="upload-form" onSubmit={submit} className="stack">
        <label
          className={`dropzone ${dragging ? 'dragging' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0])
          }}
        >
          <input type="file" hidden onChange={(e) => setFile(e.target.files[0] || null)} />
          {file ? (
            <>
              <strong>{file.name}</strong>
              <span className="muted small">{formatSize(file.size)} · click to change</span>
            </>
          ) : (
            <>
              <strong>Drop a file here</strong>
              <span className="muted small">or click to browse</span>
            </>
          )}
        </label>
        <label className="field">
          <span>Description <span className="muted">(optional)</span></span>
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <p className="muted small">New documents are private to you until you share them.</p>
        {error && <p className="error">{error}</p>}
      </form>
    </Modal>
  )
}
