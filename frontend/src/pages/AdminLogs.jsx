import { Fragment, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import LogCharts from '../components/LogCharts'
import NotificationBell from '../components/NotificationBell'
import { useAuth } from '../context/AuthContext'
import { getLogAnalytics, getLogs, purgeLogs } from '../services/adminLogService'
import { messageFor } from '../services/collaboration'

const badges = {
  INFO: { icon: '✓', label: 'Info', style: 'border-green-300 bg-green-50 text-green-800' },
  WARN: { icon: '!', label: 'Warning', style: 'border-amber-300 bg-amber-50 text-amber-900' },
  ERROR: { icon: '✕', label: 'Error', style: 'border-red-300 bg-red-50 text-red-800' },
}
const field = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal text-slate-900'
const button = 'rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50'

export default function AdminLogs() {
  const { user } = useAuth()
  if (user?.role !== 'ADMINISTRATOR') return <Navigate to="/dashboard" replace />
  return <LogsPage />
}

function LogsPage() {
  const [view, setView] = useState('stream')
  const [filters, setFilters] = useState({ severity: '', hours: 0, page: 0, size: 20, oldestFirst: false })
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [purging, setPurging] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const params = { hours: filters.hours, ...(filters.severity && { severity: filters.severity }) }
    const request = view === 'stream'
      ? getLogs({ ...params, page: filters.page, size: filters.size, oldestFirst: filters.oldestFirst })
      : getLogAnalytics(params)
    request.then(data => { if (active) setResult({ view, data }) })
      .catch(err => { if (active) setError(messageFor(err)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [view, filters, refresh])

  // Any filter change goes back to the first page.
  const change = values => setFilters(old => ({ ...old, page: 0, ...values }))
  const data = result?.view === view ? result.data : null

  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
    <div className="mx-auto max-w-6xl space-y-5">
      <Link to="/dashboard" className="font-semibold text-indigo-700">← Dashboard</Link>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">System logs</h1>
          <p className="mt-1 text-sm text-slate-600">Changes, sign-ins, refused requests and errors across DecisionHub.</p>
        </div>
        <div className="flex items-center gap-4"><NotificationBell />
        <div className="flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="View">
          {[['stream', 'Audit stream'], ['analytics', 'Analytics']].map(([key, label]) =>
            <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}
              className={button + (view === key ? ' bg-indigo-600 text-white' : ' text-slate-600 hover:bg-slate-100')}>{label}</button>)}
        </div></div>
      </header>

      <div className="grid items-end gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto]">
        <label className="text-sm font-semibold text-slate-600">Severity
          <select className={field} value={filters.severity} onChange={e => change({ severity: e.target.value })}>
            <option value="">All levels</option>
            {Object.entries(badges).map(([key, b]) => <option key={key} value={key}>{b.label}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-600">Time window
          <select className={field} value={filters.hours} onChange={e => change({ hours: Number(e.target.value) })}>
            <option value={0}>All history</option>
            <option value={24}>Last 24 hours</option>
            <option value={168}>Last 7 days</option>
            <option value={720}>Last 30 days</option>
          </select>
        </label>
        <button type="button" disabled={loading} onClick={() => setRefresh(n => n + 1)}
          className={button + ' bg-indigo-600 text-white hover:bg-indigo-700'}>{loading ? 'Loading…' : 'Refresh'}</button>
        <button type="button" onClick={() => { setNotice(''); setPurging(true) }}
          className={button + ' border border-red-300 text-red-700 hover:bg-red-50'}>Purge logs</button>
      </div>

      {purging && <Purge close={() => setPurging(false)} done={count => {
        setPurging(false)
        setNotice(`${count} log ${count === 1 ? 'entry' : 'entries'} deleted.`)
        change({})
      }} />}
      {notice && <p role="status" className="text-green-800">{notice}</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {!data && !error && <p>Loading logs…</p>}
      {data && <div aria-busy={loading} className={loading ? 'opacity-60' : ''}>
        {view === 'stream' ? <Stream data={data} filters={filters} loading={loading} change={change} /> : <LogCharts data={data} />}
      </div>}
    </div>
  </main>
}

function Purge({ close, done }) {
  const [days, setDays] = useState(90)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      done((await purgeLogs(days)).deleted)
    } catch (err) {
      setError(messageFor(err))
      setBusy(false)
    }
  }
  return <form onSubmit={submit} className="rounded-xl border border-red-300 bg-red-50 p-5">
    <h2 className="font-semibold text-red-900">Delete old log entries</h2>
    <p className="mt-1 text-sm text-red-900">This cannot be undone. The purge itself stays in the log with your name.</p>
    <div className="mt-4 flex flex-wrap items-end gap-3">
      <label className="text-sm font-semibold text-red-900">Entries to delete
        <select className={field} value={days} onChange={e => setDays(Number(e.target.value))}>
          <option value={90}>Older than 90 days</option>
          <option value={30}>Older than 30 days</option>
          <option value={7}>Older than 7 days</option>
          <option value={0}>All history</option>
        </select>
      </label>
      <button disabled={busy} className={button + ' bg-red-700 text-white'}>{busy ? 'Deleting…' : 'Delete entries'}</button>
      <button type="button" disabled={busy} onClick={close} className={button + ' text-slate-700'}>Cancel</button>
    </div>
    {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
  </form>
}

function Stream({ data, filters, loading, change }) {
  const [open, setOpen] = useState(null)
  const pages = Math.max(1, Math.ceil(data.total / data.size))
  return <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead className="border-b border-slate-200 text-xs text-slate-600">
          <tr>
            <th className="p-4" aria-sort={filters.oldestFirst ? 'ascending' : 'descending'}>
              <button type="button" onClick={() => change({ oldestFirst: !filters.oldestFirst })} className="font-bold">
                Time {filters.oldestFirst ? '↑' : '↓'}</button></th>
            <th className="p-4">Severity</th><th className="p-4">User</th><th className="p-4">Module</th>
            <th className="p-4">Operation</th><th className="p-4"><span className="sr-only">Details</span></th>
          </tr>
        </thead>
        <tbody>
          {data.items.map(log => {
            const badge = badges[log.severity] || badges.INFO
            const time = new Date(log.createdAt)
            const expanded = open === log.id
            return <Fragment key={log.id}>
              <tr className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap p-4"><span className="font-semibold">{time.toLocaleDateString()}</span>
                  <span className="block text-xs text-slate-500">{time.toLocaleTimeString()}</span></td>
                <td className="p-4"><span className={'inline-flex gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ' + badge.style}>
                  <span aria-hidden="true">{badge.icon}</span>{badge.label}</span></td>
                <td className="max-w-56 p-4"><span className="block truncate font-semibold" title={log.actor || ''}>{log.actor || 'Not signed in'}</span>
                  <span className="text-xs text-slate-500">{log.ipAddress || 'Unknown address'}</span></td>
                <td className="p-4 font-semibold text-indigo-700">{log.module || 'Other'}
                  <span className="block font-mono text-xs font-normal text-slate-500">{log.action}</span></td>
                <td className="max-w-72 p-4"><span className="block truncate">{log.details}</span></td>
                <td className="p-4"><button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : log.id)}
                  className="font-semibold text-indigo-700">{expanded ? 'Hide' : 'Details'}</button></td>
              </tr>
              {expanded && <tr className="bg-slate-50"><td colSpan={6} className="p-4">
                <p className="wrap-anywhere">{log.details}</p>
                <p className="mt-2 text-xs text-slate-600">{log.actorName ? log.actorName + ' · ' : ''}{time.toLocaleString()} · Entry {log.id}</p>
              </td></tr>}
            </Fragment>
          })}
        </tbody>
      </table>
    </div>
    {!data.items.length && <p className="p-5">No log entries match these filters.</p>}
    <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 p-4 text-sm">
      <span>Page {data.page + 1} of {pages} · {data.total.toLocaleString()} {data.total === 1 ? 'entry' : 'entries'}</span>
      <select aria-label="Entries per page" className="rounded-lg border border-slate-300 bg-white p-2" value={filters.size}
        onChange={e => change({ size: Number(e.target.value) })}>
        {[20, 50, 100].map(n => <option key={n} value={n}>{n} per page</option>)}
      </select>
      <div className="ml-auto flex gap-2">
        <button type="button" disabled={loading || data.page === 0} onClick={() => change({ page: data.page - 1 })}
          className={button + ' border border-slate-300'}>← Previous</button>
        <button type="button" disabled={loading || data.page + 1 >= pages} onClick={() => change({ page: data.page + 1 })}
          className={button + ' border border-slate-300'}>Next →</button>
      </div>
    </div>
  </section>
}
