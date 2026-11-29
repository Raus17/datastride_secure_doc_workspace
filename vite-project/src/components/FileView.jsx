import { useEffect, useState } from 'react'
import { Loading, ErrorBox } from './ui'

const MAX_ROWS = 500

// Shows a PDF, TXT or CSV inline. `load` returns a fetch Response for the file.
export default function FileView({ type, load, reloadKey }) {
  const [state, setState] = useState({ loading: true })

  useEffect(() => {
    let cancelled = false
    let url
    setState({ loading: true })
    load()
      .then(async (res) => {
        if (type === 'application/pdf') {
          url = URL.createObjectURL(await res.blob())
          return { url }
        }
        return { text: await res.text() }
      })
      .then((data) => !cancelled && setState(data))
      .catch((error) => !cancelled && setState({ error }))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, reloadKey])

  if (state.loading) return <div className="viewer"><Loading text="Loading preview…" /></div>
  if (state.error) return <div className="viewer"><ErrorBox error={state.error} /></div>
  if (state.url) return <div className="viewer"><iframe src={state.url} title="Document preview" /></div>
  if (type === 'text/csv') return <div className="viewer viewer-scroll"><CsvTable text={state.text} /></div>
  return <div className="viewer viewer-scroll"><pre className="text-view">{state.text || '(empty file)'}</pre></div>
}

function CsvTable({ text }) {
  const rows = parseCsv(text)
  if (rows.length === 0) return <p className="muted small pad">(empty file)</p>
  const [head, ...body] = rows
  return (
    <>
      <table className="csv">
        <thead><tr>{head.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
        <tbody>
          {body.slice(0, MAX_ROWS).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}
        </tbody>
      </table>
      {body.length > MAX_ROWS && <p className="muted small pad">Showing the first {MAX_ROWS} of {body.length} rows.</p>}
    </>
  )
}

// Handles quoted fields, escaped quotes ("") and commas/newlines inside quotes.
function parseCsv(text) {
  const rows = []
  let row = [], field = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += c
  }
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows
}
