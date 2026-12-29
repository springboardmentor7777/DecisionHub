import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import NotificationCard from './NotificationCard'
import { getNotifications, markRead, messageFor } from '../services/collaboration'

// Slides in over the current page, so nobody has to leave it to read notifications.
export default function NotificationDrawer({ onClose, onUnread }) {
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const closeButton = useRef(null)
  const unread = items?.filter(n => !n.isRead).length || 0

  useEffect(() => {
    let active = true
    getNotifications().then(data => { if (active) setItems(data) })
      .catch(err => { if (active) setError(messageFor(err)) })
    return () => { active = false }
  }, [])

  useEffect(() => { if (items) onUnread(unread) }, [items, unread, onUnread])

  useEffect(() => {
    const opener = document.activeElement
    closeButton.current?.focus()
    return () => opener?.focus?.()
  }, [])

  useEffect(() => {
    const escape = event => { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [onClose])

  async function read(id) {
    setError('')
    try {
      const updated = await markRead(id)
      setItems(old => old.map(n => n.id === id ? updated : n))
    } catch (err) { setError(messageFor(err)) }
  }

  return <div className="fixed inset-0 z-50 text-slate-900">
    <button type="button" tabIndex={-1} aria-label="Close notifications overlay" onClick={onClose}
      className="absolute inset-0 bg-slate-900/30" />
    <section role="dialog" aria-modal="true" aria-label="Notifications"
      onClick={event => { if (event.target.closest('a')) onClose() }}
      className="absolute right-0 top-0 flex h-full w-full max-w-sm flex-col bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 p-5">
        <div>
          <h2 className="text-xl font-bold">Notifications</h2>
          <p className="text-sm text-slate-600">{unread} unread</p>
        </div>
        <button ref={closeButton} type="button" aria-label="Close notifications" onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-600 hover:bg-slate-200">
          &times;</button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {error && <p role="alert" className="p-5 text-red-700">{error}</p>}
        {!items && !error && <p className="p-5">Loading notifications…</p>}
        {items && !items.length && <p className="p-5">No notifications yet.</p>}
        {items?.map(n => <NotificationCard key={n.id} notification={n} onRead={read}
          className="border-b border-slate-100 p-5 text-sm" />)}
      </div>
      <Link to="/notifications" className="border-t border-slate-200 p-4 text-center text-sm font-semibold text-indigo-700">
        Open full page</Link>
    </section>
  </div>
}
