import { Link } from 'react-router-dom'

export default function NotificationCard({ notification: n, onRead, className }) {
  return <article className={className}>
    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
      {!n.isRead && '● '}{n.type.replaceAll('_',' ')} · {new Date(n.createdAt+'Z').toLocaleString()}
    </p>
    <p className="my-3 wrap-anywhere">{n.message}</p>
    <div className="flex flex-wrap gap-5 text-sm font-semibold text-indigo-700">
      {n.relatedEntityId && n.type !== 'REPORT' && <Link to={n.type === 'INVITATION'
        ? '/communities' : '/discussion/'+n.relatedEntityId}>View {n.type === 'INVITATION' ? 'communities' : 'discussion'}</Link>}
      {!n.isRead && <button type="button" onClick={() => onRead(n.id)}>Mark as read</button>}
    </div>
  </article>
}
