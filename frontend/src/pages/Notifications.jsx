import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getNotifications, markRead, messageFor } from '../services/collaboration'

export default function Notifications() {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)

  useEffect(() => {
    let active = true
    getNotifications().then(data => { if (active) setItems(data) })
      .catch(err => { if (active) setError(messageFor(err)) })
    return () => { active = false }
  }, [])

  async function read(id) {
    setError('')
    try {
      const updated = await markRead(id)
      setItems(old => old.map(n => n.id === id ? updated : n))
    } catch (err) { setError(messageFor(err)) }
  }

  const unread = items?.filter(n => !n.isRead) || []
  const visible = unreadOnly ? unread : items
  return <main className="min-h-screen bg-slate-50 px-5 py-9 text-slate-900">
    <div className="mx-auto max-w-3xl">
      <Link className="font-semibold text-indigo-700" to="/dashboard">← Back to Dashboard</Link>
      <div className="my-7 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Notifications</h1>
        <label className="text-sm font-medium">
          <input type="checkbox" className="mr-2 accent-indigo-600" checked={unreadOnly}
            onChange={e => setUnreadOnly(e.target.checked)} />Unread only ({unread.length})
        </label>
      </div>
      {error && <p role="alert" className="mb-4 text-red-700">{error}</p>}
      {!items && !error && <p>Loading notifications…</p>}
      {items && !visible.length && <p>{unreadOnly ? 'All caught up.' : 'No notifications yet.'}</p>}
      {visible?.map(n => <article key={n.id} className="mb-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
          {!n.isRead && '● '}{n.type.replaceAll('_',' ')} · {new Date(n.createdAt+'Z').toLocaleString()}
        </p>
        <p className="my-3 wrap-anywhere">{n.message}</p>
        <div className="flex flex-wrap gap-5 text-sm font-semibold text-indigo-700">
          {n.relatedEntityId && n.type !== 'REPORT' && <Link to={n.type === 'INVITATION'
            ? '/communities' : '/discussion/'+n.relatedEntityId}>View {n.type === 'INVITATION' ? 'communities' : 'discussion'}</Link>}
          {!n.isRead && <button onClick={() => read(n.id)}>Mark as read</button>}
        </div>
      </article>)}
    </div>
  </main>
}
