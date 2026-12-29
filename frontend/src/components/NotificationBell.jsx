import { useCallback, useEffect, useState } from 'react'
import NotificationDrawer from './NotificationDrawer'
import { getNotifications } from '../services/collaboration'

export default function NotificationBell({ floating }) {
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    let active = true
    // The panel reports loading problems; a missing count should not disturb the page.
    getNotifications().then(data => { if (active) setUnread(data.filter(n => !n.isRead).length) })
      .catch(() => {})
    return () => { active = false }
  }, [])

  return <>
    <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}
      aria-label={`Notifications, ${unread} unread`}
      className={'border border-slate-200 bg-white p-3 leading-none hover:bg-slate-100 ' + (floating
        ? 'fixed bottom-5 right-5 z-40 rounded-full text-2xl shadow-lg' : 'relative rounded-xl text-lg')}>
      <span aria-hidden="true">🔔</span>
      {unread > 0 && <span aria-hidden="true"
        className="absolute -right-2 -top-2 rounded-full bg-red-600 px-1.5 py-1 text-xs font-bold leading-none text-white">
        {unread > 99 ? '99+' : unread}</span>}
    </button>
    {open && <NotificationDrawer onClose={close} onUnread={setUnread} />}
  </>
}
