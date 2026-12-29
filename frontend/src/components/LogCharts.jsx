import { useState } from 'react'

const card = 'min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm'
const SEVERITY = [
  { name: 'INFO', color: '#0aac23', icon: '✓', label: 'Info' },
  { name: 'WARN', color: '#fbb315', icon: '!', label: 'Warning' },
  { name: 'ERROR', color: '#dc3c3d', icon: '✕', label: 'Error' },
]

const formatBucket = (value, bucket) => new Date(value).toLocaleString(undefined, bucket === 'hour'
  ? { day: 'numeric', month: 'short', hour: 'numeric' }
  : { timeZone: 'UTC', ...(bucket === 'day' ? { day: 'numeric', month: 'short' } : { month: 'short', year: 'numeric' }) })

// Round the top of the axis up to a value that divides evenly by four.
function axisTop(max) {
  const step = Math.max(1, max / 4)
  const unit = 10 ** Math.floor(Math.log10(step))
  return 4 * [1, 2, 5, 10].map(n => n * unit).find(n => n >= step)
}

function Traffic({ points, bucket, total }) {
  const [active, setActive] = useState(null)
  const W = 640, H = 250, left = 44, right = 14, top = 12, bottom = 30
  const max = axisTop(Math.max(0, ...points.map(p => p.total)))
  const x = i => points.length < 2 ? (left + W - right) / 2 : left + i * (W - left - right) / (points.length - 1)
  const y = v => top + (1 - v / max) * (H - top - bottom)
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.total)}`).join('')
  const last = points.length - 1
  const move = event => {
    const box = event.currentTarget.getBoundingClientRect()
    const at = (event.clientX - box.left) / box.width * W
    setActive(Math.max(0, Math.min(last, Math.round((at - left) / (W - left - right) * last))))
  }
  const point = active == null ? null : points[active]
  return <section className={card + ' lg:col-span-2'}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">Activity over time</h2>
      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
        {total.toLocaleString()} {total === 1 ? 'entry' : 'entries'} · per {bucket}</span>
    </div>
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" tabIndex={0}
        aria-label={`Log entries per ${bucket}`} onPointerMove={move} onPointerLeave={() => setActive(null)}
        onFocus={() => setActive(last)} onBlur={() => setActive(null)}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft') setActive(i => Math.max(0, (i ?? last) - 1))
          if (e.key === 'ArrowRight') setActive(i => Math.min(last, (i ?? 0) + 1))
        }}>
        {[0, 1, 2, 3, 4].map(n => <g key={n}>
          <line x1={left} x2={W - right} y1={y(max * n / 4)} y2={y(max * n / 4)} stroke={n ? '#e7e7e7' : '#c2c2c2'} />
          <text x={left - 8} y={y(max * n / 4) + 4} textAnchor="end" fontSize="11" fill="#64748b">{max * n / 4}</text>
        </g>)}
        {points.length > 1 && <>
          <path d={`${line}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`} fill="#4f46e5" opacity="0.1" />
          <path d={line} fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinejoin="round" />
        </>}
        {point && <line x1={x(active)} x2={x(active)} y1={top} y2={y(0)} stroke="#94a3b8" />}
        {(point || points.length === 1) &&
          <circle cx={x(active ?? 0)} cy={y(points[active ?? 0].total)} r="5" fill="#4f46e5" stroke="#fff" strokeWidth="2" />}
        <text x={points.length < 2 ? x(0) : left} y={H - 8} fontSize="11" fill="#64748b"
          textAnchor={points.length < 2 ? 'middle' : 'start'}>{formatBucket(points[0].at, bucket)}</text>
        {last > 0 && <text x={W - right} y={H - 8} textAnchor="end" fontSize="11" fill="#64748b">{formatBucket(points[last].at, bucket)}</text>}
      </svg>
      {point && <div className="pointer-events-none absolute top-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md"
        style={x(active) > W / 2 ? { right: `${(1 - x(active) / W) * 100 + 2}%` } : { left: `${x(active) / W * 100 + 2}%` }}>
        <strong className="block text-sm">{point.total.toLocaleString()}</strong>{formatBucket(point.at, bucket)}
      </div>}
    </div>
  </section>
}

function SeverityRing({ rows, total }) {
  const counts = SEVERITY.map(s => ({ ...s, total: rows.find(r => r.name === s.name)?.total || 0 }))
  const shown = counts.filter(s => s.total)
  const R = 60, length = 2 * Math.PI * R, gap = shown.length > 1 ? 3 : 0
  const arcs = shown.map((s, i) => ({
    ...s,
    dash: Math.max(1.5, s.total / total * length - gap),
    offset: shown.slice(0, i).reduce((sum, r) => sum + r.total, 0) / total * length,
  }))
  return <section className={card}>
    <h2 className="mb-3 font-semibold">Severity</h2>
    <svg viewBox="0 0 160 160" className="mx-auto block w-44" role="img"
      aria-label={counts.map(s => `${s.label}: ${s.total}`).join(', ')}>
      {arcs.map(s => <circle key={s.name} cx="80" cy="80" r={R} fill="none" stroke={s.color} strokeWidth="16"
        strokeDasharray={`${s.dash} ${length - s.dash}`} strokeDashoffset={-s.offset} transform="rotate(-90 80 80)">
        <title>{`${s.total} ${s.label}`}</title></circle>)}
      <text x="80" y="82" textAnchor="middle" fontSize="26" fontWeight="700" fill="#0f172a">{total.toLocaleString()}</text>
      <text x="80" y="100" textAnchor="middle" fontSize="11" fill="#64748b">total</text>
    </svg>
    <ul className="mt-4 space-y-2 text-sm">
      {counts.map(s => <li key={s.name} className="flex items-center gap-2">
        <span aria-hidden="true" className="h-3 w-3 rounded-full" style={{ background: s.color }} />
        <span aria-hidden="true" className="w-3 text-center font-bold text-slate-500">{s.icon}</span>{s.label}
        <strong className="ml-auto">{s.total.toLocaleString()}</strong>
      </li>)}
    </ul>
  </section>
}

function Bars({ title, rows, wide }) {
  const max = Math.max(1, ...rows.map(r => r.total))
  return <section className={card + (wide ? ' lg:col-span-2' : '')}>
    <h2 className="mb-4 font-semibold">{title}</h2>
    <ul className="space-y-4 text-sm">
      {rows.map(r => <li key={r.name} title={`${r.name}: ${r.total}`}>
        <div className="mb-1 flex justify-between gap-3">
          <span className="min-w-0 truncate">{r.name}</span><strong>{r.total.toLocaleString()}</strong>
        </div>
        <div className="h-3 rounded-r bg-indigo-600" style={{ width: `${r.total / max * 100}%` }} />
      </li>)}
    </ul>
  </section>
}

export default function LogCharts({ data }) {
  if (!data.total) return <p className={card}>No log entries match these filters.</p>
  return <div className="grid gap-5 lg:grid-cols-3">
    <Traffic points={data.traffic} bucket={data.bucket} total={data.total} />
    <SeverityRing rows={data.bySeverity} total={data.total} />
    <Bars title="Most active modules" rows={data.modules} wide />
    <Bars title="Most active users" rows={data.actors} />
  </div>
}
