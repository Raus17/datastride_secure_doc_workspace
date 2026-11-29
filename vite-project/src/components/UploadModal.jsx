import { useState } from 'react'
import Modal from './Modal'
import { FieldError } from './ui'
import { ALLOWED_EXTENSIONS, validateFile } from '../lib/api'
import { formatSize } from '../lib/format'

// Used for both new documents and new versions of an existing one.
export default function UploadModal({ title = 'Upload document', note, onClose, onUpload }) {
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pick = (f) => {
    setFile(f)
    setError(f ? validateFile(f) || '' : '')
  }

  const submit = async (e) => {
    e.preventDefault()
    const problem = validateFile(file)
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      await onUpload(file)
      onClose()
    } catch (err) {
      setError(err.message) // server-side check, e.g. "This file is not a valid PDF"
      setBusy(false)
    }
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="upload-form" disabled={busy || !file || !!error}>
            {busy ? 'Uploading…' : 'Upload'}
          </button>
        </>
      }
    >
      <form id="upload-form" onSubmit={submit} className="stack">
        <label
          className={`dropzone ${dragging ? 'dragging' : ''} ${error ? 'invalid' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            pick(e.dataTransfer.files[0] || null)
          }}
        >
          <input type="file" hidden accept={ALLOWED_EXTENSIONS.join(',')} onChange={(e) => pick(e.target.files[0] || null)} />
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
        <p className="muted small">PDF, TXT or CSV · up to 5 MB.{note ? ` ${note}` : ''}</p>
        <FieldError>{error}</FieldError>
      </form>
    </Modal>
  )
}
