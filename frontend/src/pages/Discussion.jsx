import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../services/api'
import { loadThread, messageFor, reportsUrl } from '../services/collaboration'

const labels = { STANDARD: 'Comment', SUGGESTION: 'Suggestion', EXPERT_ADVICE: 'Expert advice' }
const action = 'text-sm font-semibold text-indigo-700 hover:underline'
const field = 'w-full rounded-lg border border-slate-300 bg-white p-3 text-sm'
const panel = 'rounded-xl border border-slate-200 bg-white p-5 shadow-sm'

function Composer({ mode, entry, onSave, cancel }) {
  const [text, setText] = useState(mode === 'Edit' ? entry.content : '')
  const [type, setType] = useState(mode === 'Edit' ? entry.commentType : 'STANDARD')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const report = mode === 'Report'
  async function submit(event) {
    event.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      await onSave(text.trim(), type)
      setText('')
    } catch (err) { setError(messageFor(err)) }
    finally { setBusy(false) }
  }
  return <form onSubmit={submit} className="mt-4 space-y-3">
    {entry && <p className="font-medium">{mode} · {entry.author}</p>}
    {!report && <select aria-label="Feedback type" value={type} onChange={e => setType(e.target.value)} className={field}>
      {Object.entries(labels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
    </select>}
    <textarea className={field} required rows={3} maxLength={report ? 2000 : 4000}
      aria-label={report ? 'Reason' : 'Feedback'} value={text} onChange={e => setText(e.target.value)}
      placeholder={report ? 'What should the moderator review?' : 'Share a reason, suggestion or question…'} />
    {error && <p role="alert" className="text-red-700">{error}</p>}
    <button disabled={busy || !text.trim()} className="mr-4 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
      {report ? 'Send report' : mode === 'Edit' ? 'Save changes' : mode === 'Reply' ? 'Post reply' : 'Post comment'}
    </button>
    {entry && <button type="button" className={action} onClick={cancel}>Cancel</button>}
  </form>
}

function Stats({ analytics: { summary, options, trend } }) {
  return <aside className={panel}>
    <h2 className="text-lg font-semibold">Poll activity</h2>
    <p className="my-4 text-sm text-slate-600">{summary.total_participants} {summary.total_participants === 1 ? 'participant' : 'participants'} · {summary.total_votes} {summary.total_votes === 1 ? 'selection' : 'selections'}</p>
    {options.map(o => <div key={o.option_id} className="mb-4">
      <div className="flex justify-between gap-4 text-sm">
        <span className="wrap-anywhere">{o.option_text}</span>
        <strong className="shrink-0">{o.average_rating == null ? o.vote_count : o.average_rating+' / 5'}</strong>
      </div>
      <progress className="w-full accent-indigo-600" aria-label={o.option_text}
        value={o.average_rating ?? o.vote_count} max={o.average_rating == null ? Math.max(1,summary.total_participants) : 5}/>
    </div>)}
    {!!trend.length && <details><summary className={action}>Daily participation (UTC)</summary>
      {trend.map(day => <p className="mt-2 text-sm" key={day.day}>{day.day} · {day.participants}</p>)}
    </details>}
  </aside>
}

export default function Discussion() {
  const { id } = useParams()
  return <BoardThread key={id} id={id} />
}

function BoardThread({ id }) {
  const [data, setData] = useState(null)
  const [editor, setEditor] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  useEffect(() => {
    let active = true
    loadThread(id).then(result => { if (active) setData(result) })
      .catch(err => { if (active) setError(messageFor(err)) })
    return () => { active = false }
  }, [id])

  async function save(text, type) {
    setSuccess('')
    const entry = editor?.entry
    const payload = { decisionId: id, content: text, commentType: type }
    if (editor?.mode === 'Report') {
      await api.post(reportsUrl, { targetType: 'COMMENT', targetId: entry.id, reason: text })
      setSuccess('Report submitted for review.')
    } else if (editor?.mode === 'Edit') {
      const result = await api.put('/comments/'+entry.id, payload)
      setData(old => ({ ...old, entries: old.entries.map(c => c.id === entry.id ? result.data : c) }))
    } else {
      const result = await api.post(entry ? '/comments/'+entry.id+'/reply' : '/comments', payload)
      setData(old => ({ ...old, entries: [...old.entries, result.data] }))
    }
    setEditor(null)
  }
  async function remove(entry) {
    if (!window.confirm('Remove this comment? Replies will remain.')) return
    try {
      await api.delete('/comments/'+entry.id)
      setData(await loadThread(id))
      setEditor(null)
    } catch (err) { setError(messageFor(err)) }
  }

  const children = new Map()
  for (const item of data?.entries || []) {
    if (!children.has(item.parentCommentId)) children.set(item.parentCommentId, [])
    children.get(item.parentCommentId).push(item)
  }
  const ordered = []
  const stack = (children.get(null) || []).map(c => [c,0]).reverse()
  while (stack.length) {
    const [c, depth] = stack.pop()
    ordered.push([c,depth])
    for (const child of [...(children.get(c.id) || [])].reverse()) stack.push([child,depth+1])
  }

  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900">
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap justify-between gap-3">
        <Link to="/decisions" className={action}>← Decision boards</Link>
        <Link to={'/voting?board='+id} className={action}>Voting and results →</Link>
      </div>
      {error && <p role="alert" className="mt-6 text-red-700">{error}</p>}
      {!data && !error && <p>Loading discussion…</p>}
      {data && <>
        <h1 className="my-6 wrap-anywhere text-3xl font-bold">{data.analytics.summary.title}</h1>
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_19rem]">
          <section className="min-w-0">
            <div className={panel}>
              <h2 className="text-lg font-semibold">Discussion · {data.entries.filter(c => !c.removed).length}</h2>
              {!editor && <Composer mode="Comment" onSave={save}/>}
              {success && <p role="status" className="mt-3 text-green-700">{success}</p>}
            </div>
            {ordered.map(([c,depth]) => <article key={c.id} style={{marginLeft: Math.min(depth,3)*14}}
              className={panel+' mt-3 '+(depth ? 'border-l-4 border-l-indigo-200' : '')}>
              <p className="wrap-anywhere text-sm font-semibold">{c.author}
                <span className="font-normal text-slate-500"> · {labels[c.commentType] || 'Comment'} · {new Date(c.createdAt+'Z').toLocaleString()}</span>
              </p>
              <p className="my-3 whitespace-pre-wrap wrap-anywhere">{c.content}</p>
              {!c.removed && <div className="flex flex-wrap gap-4">
                {(c.mine ? ['Reply','Edit'] : ['Reply','Report']).map(mode =>
                  <button className={action} key={mode} onClick={() => setEditor({mode,entry:c})}>{mode}</button>)}
                {c.mine && <button className="text-sm text-red-700" onClick={() => remove(c)}>Remove</button>}
              </div>}
              {editor?.entry.id === c.id && <Composer key={editor.mode} {...editor} onSave={save} cancel={() => setEditor(null)}/>}
            </article>)}
          </section>
          <Stats analytics={data.analytics}/>
        </div>
      </>}
    </div>
  </main>
}
