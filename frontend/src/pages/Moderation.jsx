import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import { messageFor, reportsUrl } from '../services/collaboration'

export default function Moderation() {
  const { user } = useAuth()
  if (!['ADMINISTRATOR','COMMUNITY_MODERATOR'].includes(user.role)) return <Navigate to="/dashboard" replace/>
  return <ReviewQueue/>
}

function ReviewQueue() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    api.get(reportsUrl).then(({ data }) => { if (active) setItems(data) })
      .catch(err => { if (active) setError(messageFor(err)) })
    return () => { active = false }
  }, [])

  async function review(event, item) {
    event.preventDefault()
    const action = event.nativeEvent.submitter.value
    const notes = new FormData(event.currentTarget).get('notes')
    if (action === 'remove' && !window.confirm('Remove this comment and resolve the report?')) return
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(reportsUrl+'/'+item.id+'/'+(action === 'reject' ? 'reject' : 'resolve'),
        { notes, removeComment: action === 'remove' })
      setItems(old => old.map(r => r.id === data.id ? data : r))
    } catch (err) { setError(messageFor(err)) }
    finally { setBusy(false) }
  }
  return <main className="mx-auto max-w-3xl px-5 py-9 text-slate-900">
    <Link to="/dashboard" className="font-semibold text-indigo-700">← Dashboard</Link>
    <h1 className="my-7 text-3xl font-bold">Review reports</h1>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!items && !error && <p>Loading reports…</p>}
    {items?.length === 0 && <p>No reports to review.</p>}
    {items?.map(r => <article key={r.id} className="mb-4 space-y-3 rounded-xl border border-slate-200 p-5 shadow-sm">
      <p className="text-xs font-semibold text-indigo-700">{r.targetType} · {r.status}</p>
      <p className="wrap-anywhere">{r.reason}</p>
      {r.targetPreview && <blockquote className="wrap-anywhere rounded-lg bg-slate-100 p-3">{r.targetPreview}</blockquote>}
      {['PENDING','REVIEWED'].includes(r.status) ? <form onSubmit={e => review(e,r)}>
        <textarea className="mb-3 w-full rounded-lg border p-3" name="notes" aria-label="Resolution notes" required maxLength={1000} placeholder="Record your reason for this decision"/>
        <fieldset disabled={busy} className="flex flex-wrap gap-4 text-sm font-semibold">
          <button value="resolve" className="text-indigo-700">Resolve</button>
          <button value="reject">Reject report</button>
          {r.targetType === 'COMMENT' && r.targetPreview && <button value="remove" className="text-red-700">Remove comment and resolve</button>}
        </fieldset>
      </form> : <p className="wrap-anywhere text-slate-600">{r.resolutionNotes}</p>}
    </article>)}
  </main>
}
