import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Bar, Doughnut } from 'react-chartjs-2'
import '../components/charts'
import { COLORS } from '../components/charts'
import { loadAll, loadMeta } from '../data'
import { SUBJECT_SHORT } from '../schemes'
import { fmtScore, fmtTime, markingFor, statusOf, summarize, verdict } from '../scoring'
import { getAttempt } from '../storage'
import { getSettings, saveSettings } from '../store'
import QuestionTools from '../components/QuestionTools'
import QImage from '../components/QImage'
import { CheckCircle2, Clock, Crosshair, Download, MinusCircle, RotateCcw, Target, XCircle, History as HistoryIcon, ShieldCheck } from 'lucide-react'
import type { Meta, Question, SubjectKey } from '../types'

export default function Result() {
  const { id } = useParams()
  const att = useMemo(() => (id ? getAttempt(id) : undefined), [id])
  const [qs, setQs] = useState<Record<string, Question> | null>(null)
  const [meta, setMeta] = useState<Meta | null>(null)
  const [filter, setFilter] = useState<'all' | 'correct' | 'wrong' | 'skipped'>('all')
  const [subj, setSubj] = useState<'all' | SubjectKey>('all')
  const [target, setTarget] = useState(getSettings().targetCutoff)

  useEffect(() => {
    loadAll().then((all) => {
      const m: Record<string, Question> = {}
      for (const k of Object.keys(all) as SubjectKey[]) for (const q of all[k]) m[q.id] = q
      setQs(m)
    })
    loadMeta().then(setMeta)
  }, [])

  if (!att) return <div className="page"><p>Result not found. <Link to="/">Go home</Link></p></div>
  if (!qs || !meta) return <div className="center-note">Preparing your analysis…</div>

  const cfg = att.config
  const all = summarize(cfg, qs, att.responses)
  const v = verdict(all.percentage)
  const subjects = Array.from(new Set(cfg.sections.flatMap((s) => s.ids.map((i) => qs[i]?.sub!)))).filter(Boolean) as SubjectKey[]
  const bySub = subjects.map((s) => ({ s, sum: summarize(cfg, qs, att.responses, s) }))
  const attempted = all.correct + all.wrong
  const pct = (n: number) => (all.total ? Math.round((n / all.total) * 1000) / 10 : 0)

  // topic-wise accuracy
  const topicMap = new Map<string, { name: string; c: number; w: number; s: number }>()
  for (const sec of cfg.sections) for (const i of sec.ids) {
    const q = qs[i]; if (!q) continue
    const tn = meta.subjects.find((x) => x.key === q.sub)?.topics[q.tp]?.name ?? 'Other'
    const key = `${q.sub}:${tn}`
    const e = topicMap.get(key) ?? { name: `${SUBJECT_SHORT[q.sub!]}: ${tn}`, c: 0, w: 0, s: 0 }
    const st = statusOf(q, att.responses[i])
    if (st === 'correct') e.c++; else if (st === 'wrong') e.w++; else e.s++
    topicMap.set(key, e)
  }
  const topics = [...topicMap.values()].filter((t) => t.c + t.w + t.s >= 2).sort((a, b) => (a.c / (a.c + a.w + a.s)) - (b.c / (b.c + b.w + b.s)))

  const visible = cfg.sections.flatMap((s) => s.ids).filter((i) => {
    const q = qs[i]; if (!q) return false
    if (subj !== 'all' && q.sub !== subj) return false
    return filter === 'all' || statusOf(q, att.responses[i]) === filter
  })

  return (
    <div className="page result">
      <div className="res-top card">
        <div>
          <div className="muted">{cfg.kind === 'mock' ? 'Mock test' : cfg.kind === 'paper' ? 'Previous year paper' : 'Practice test'} · {new Date(att.finishedAt).toLocaleString()}</div>
          <h1>{cfg.title}</h1>
          <div className="verdict" style={{ color: v.color }}>{v.label}</div>
          <p className="muted">{v.tip}</p>
          {(att.warnings ?? 0) > 0 && <p className="warnline">You left the test screen {att.warnings} time{att.warnings === 1 ? '' : 's'} during this test.</p>}
          <div className="row">
            <Link className="btn" to="/practice"><RotateCcw size={16} />Practice again</Link>
            <Link className="btn ghost" to="/history"><HistoryIcon size={16} />All attempts</Link>
            <button className="btn ghost" onClick={() => import('../reportExcel').then(m => m.downloadReport(att, qs!, meta!))}><Download size={16} />Download report</button>
          </div>
        </div>
        <div className="scorebox">
          <div className="big">{fmtScore(Math.round(all.score * 100) / 100)}<small> / {fmtScore(all.maxScore)}</small></div>
          <div className="muted">Net score ({cfg.marking.label})</div>
          <div className="pct" style={{ color: v.color }}>{all.percentage.toFixed(1)}%</div>
        </div>
      </div>

      <div className="stats">
        <Stat label="Correct" value={all.correct} sub={`${pct(all.correct)}%`} color={COLORS.correct} />
        <Stat label="Wrong" value={all.wrong} sub={`${pct(all.wrong)}%`} color={COLORS.wrong} />
        <Stat label="Skipped" value={all.skipped} sub={`${pct(all.skipped)}%`} color={COLORS.skipped} />
        <Stat label="Accuracy" value={`${all.accuracy.toFixed(1)}%`} sub={`${all.correct} of ${attempted} attempted`} color={COLORS.blue} />
        <Stat label="Attempted" value={`${attempted}/${all.total}`} sub={`${pct(attempted)}%`} color={COLORS.amber} />
        <Stat label="Time taken" value={fmtTime(att.durationSec)} sub={attempted ? `${Math.round(att.durationSec / attempted)} s per attempted` : ''} color="#8f8f8f" />
      </div>

      <div className="grid2">
        <div className="card">
          <h3>Performance split (% of questions)</h3>
          <div className="chart-sm">
            <Doughnut
              data={{ labels: ['Correct', 'Wrong', 'Skipped'], datasets: [{ data: [all.correct, all.wrong, all.skipped], backgroundColor: [COLORS.correct, COLORS.wrong, COLORS.skipped], borderWidth: 3, borderColor: '#1e1e1e' }] }}
              options={{ maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => `${c.label}: ${c.parsed} (${pct(c.parsed)}%)` } } } }}
            />
            <div className="donut-center"><b>{all.percentage.toFixed(0)}%</b><span>score</span></div>
          </div>
        </div>
        <div className="card">
          <h3>Subject-wise result (% of questions)</h3>
          <div className="chart-sm">
            <Bar
              data={{
                labels: bySub.map((x) => SUBJECT_SHORT[x.s]),
                datasets: [
                  { label: 'Correct %', data: bySub.map((x) => (x.sum.total ? (x.sum.correct / x.sum.total) * 100 : 0)), backgroundColor: COLORS.correct },
                  { label: 'Wrong %', data: bySub.map((x) => (x.sum.total ? (x.sum.wrong / x.sum.total) * 100 : 0)), backgroundColor: COLORS.wrong },
                  { label: 'Skipped %', data: bySub.map((x) => (x.sum.total ? (x.sum.skipped / x.sum.total) * 100 : 0)), backgroundColor: COLORS.skipped },
                ],
              }}
              options={{ maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true, max: 100, ticks: { callback: (v) => `${v}%` } } }, plugins: { legend: { position: 'bottom' } } }}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Section summary</h3>
        <table className="tbl">
          <thead><tr><th>Subject</th><th>Questions</th><th>Correct</th><th>Wrong</th><th>Skipped</th><th>Score</th><th>Accuracy</th><th>Time</th></tr></thead>
          <tbody>
            {bySub.map((x) => {
              const m = markingFor(cfg, x.s)
              return (
                <tr key={x.s}>
                  <td>{SUBJECT_SHORT[x.s]}</td><td>{x.sum.total}</td>
                  <td className="g">{x.sum.correct}</td><td className="r">{x.sum.wrong}</td><td>{x.sum.skipped}</td>
                  <td><b>{fmtScore(Math.round(x.sum.score * 100) / 100)}</b> / {fmtScore(x.sum.maxScore)} <span className="muted">(+{m.correct}, −{m.wrong})</span></td>
                  <td>{x.sum.accuracy.toFixed(0)}%</td><td>{fmtTime(x.sum.time)}</td>
                </tr>
              )
            })}
            <tr className="tot"><td>Total</td><td>{all.total}</td><td className="g">{all.correct}</td><td className="r">{all.wrong}</td><td>{all.skipped}</td><td><b>{fmtScore(Math.round(all.score * 100) / 100)}</b> / {fmtScore(all.maxScore)}</td><td>{all.accuracy.toFixed(0)}%</td><td>{fmtTime(all.time)}</td></tr>
          </tbody>
        </table>
      </div>

      {topics.length > 1 && (
        <div className="card">
          <h3>Topic-wise accuracy (weakest first)</h3>
          <div style={{ height: Math.max(180, topics.length * 26 + 60) }}>
            <Bar
              data={{
                labels: topics.map((t) => t.name),
                datasets: [{ label: 'Correct % of topic questions', data: topics.map((t) => Math.round((t.c / (t.c + t.w + t.s)) * 100)), backgroundColor: topics.map((t) => { const p = t.c / (t.c + t.w + t.s); return p >= 0.7 ? COLORS.correct : p >= 0.4 ? COLORS.amber : COLORS.wrong }) }],
              }}
              options={{ indexAxis: 'y', maintainAspectRatio: false, scales: { x: { max: 100, ticks: { callback: (v) => `${v}%` } } }, plugins: { legend: { display: false }, tooltip: { callbacks: { afterLabel: (c) => { const t = topics[c.dataIndex]; return `${t.c} correct · ${t.w} wrong · ${t.s} skipped` } } } } }}
            />
          </div>
        </div>
      )}

      {cfg.kind !== 'practice' && (() => {
        const scaled = (all.score / all.maxScore) * 200
        const gap = target - scaled
        const lost = bySub.map((x) => { const m = markingFor(cfg, x.s); return { s: x.s, wrong: x.sum.wrong * (m.correct + m.wrong), skipped: x.sum.skipped * m.correct } })
        const worst = [...lost].sort((a, b) => b.wrong - a.wrong)[0]
        return (
          <div className="card">
            <h3>Score against your target</h3>
            <div className="row" style={{ gap: 20, alignItems: 'flex-start' }}>
              <div>
                <div className="muted small">Your score on the 200-mark scale</div>
                <div className="bigstat">{scaled.toFixed(1)}</div>
              </div>
              <div>
                <div className="muted small">Target cutoff (out of 200)</div>
                <input type="number" min={0} max={200} value={target} onChange={(e) => { const v = Math.max(0, Math.min(200, Number(e.target.value))); setTarget(v); saveSettings({ targetCutoff: v }) }} style={{ width: 100 }} />
              </div>
              <div>
                <div className="muted small">{gap > 0 ? 'Marks still needed' : 'Above target by'}</div>
                <div className="bigstat" style={{ color: gap > 0 ? 'var(--red)' : 'var(--green)' }}>{Math.abs(gap).toFixed(1)}</div>
              </div>
            </div>
            <p className="muted small">The 200-mark scale is this test’s score scaled to 200. Set the target from the cutoff of your post and category in the last notification; it is not an official prediction and the real exam is normalised across shifts.</p>
            {worst && worst.wrong > 0 && <p>Biggest loss: <b>{SUBJECT_SHORT[worst.s]}</b> lost {fmtScore(worst.wrong)} marks to wrong answers. Skipping a question you are unsure of costs nothing; a wrong one costs {fmtScore(cfg.marking.correct + cfg.marking.wrong)} marks including the lost chance.</p>}
          </div>
        )
      })()}

      {(() => {
        const ordered = cfg.sections.flatMap((s) => s.ids).filter((i) => qs[i])
        const times = ordered.map((i) => att.responses[i]?.time ?? 0)
        const bench = (cfg.totalMinutes * 60) / Math.max(1, ordered.length)
        const stat = ordered.map((i) => statusOf(qs[i], att.responses[i]))
        const perSub = subjects.map((s) => {
          const ids = ordered.filter((i) => qs[i].sub === s)
          const tot = ids.reduce((a, i) => a + (att.responses[i]?.time ?? 0), 0)
          return { s, avg: ids.length ? tot / ids.length : 0 }
        })
        const rows = ordered.map((id, k) => ({ id, k, t: times[k], st: stat[k] }))
        const slowest = [...rows].sort((a, b) => b.t - a.t).slice(0, 5)
        const fastWrong = rows.filter((x) => x.st === 'wrong' && x.t > 0 && x.t < 10)
        const slowWrong = rows.filter((x) => x.st === 'wrong' && x.t > bench * 2)
        return (
          <div className="card">
            <h3>Time analysis</h3>
            <p className="muted small">Time allowed per question in this test: about {Math.round(bench)} seconds.</p>
            <div style={{ height: 220 }}>
              <Bar
                data={{ labels: ordered.map((_, k) => `Q${k + 1}`), datasets: [{ label: 'Seconds', data: times, backgroundColor: stat.map((s) => (s === 'correct' ? COLORS.correct : s === 'wrong' ? COLORS.wrong : COLORS.skipped)) }] }}
                options={{ maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${c.parsed.y}s · ${stat[c.dataIndex]}` } } }, scales: { x: { ticks: { maxTicksLimit: 20 } }, y: { ticks: { callback: (v) => `${v}s` } } } }}
              />
            </div>
            <div className="grid3" style={{ marginTop: 14 }}>
              <div>
                <h3>Average time per question</h3>
                {perSub.map((x) => (
                  <div key={x.s} className="trow"><span>{SUBJECT_SHORT[x.s]}</span><b style={{ color: x.avg > bench ? 'var(--amber)' : 'var(--green)' }}>{Math.round(x.avg)}s</b></div>
                ))}
                <div className="muted small">Amber means slower than the {Math.round(bench)}s you have per question.</div>
              </div>
              <div>
                <h3>Slowest five</h3>
                {slowest.map((x) => <div key={x.id} className="trow"><span>Q{x.k + 1} <span className={`tag ${x.st}`}>{x.st}</span></span><b>{fmtTime(x.t)}</b></div>)}
              </div>
              <div>
                <h3>Habits to fix</h3>
                <div className="trow"><span>Wrong in under 10 s (rushed)</span><b>{fastWrong.length}</b></div>
                <div className="trow"><span>Wrong after {Math.round(bench * 2)}+ s (stuck)</span><b>{slowWrong.length}</b></div>
                <div className="muted small">Rushed answers need a second read; long ones should be skipped and revisited.</div>
              </div>
            </div>
          </div>
        )
      })()}

      <div className="card">
        <div className="row between">
          <h3>Solutions and review</h3>
          <div className="row">
            {(['all', 'correct', 'wrong', 'skipped'] as const).map((f) => (
              <button key={f} className={`pill ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
            ))}
            <select value={subj} onChange={(e) => setSubj(e.target.value as 'all' | SubjectKey)}>
              <option value="all">All subjects</option>
              {subjects.map((s) => <option key={s} value={s}>{SUBJECT_SHORT[s]}</option>)}
            </select>
          </div>
        </div>
        <p className="muted small">The papers give the correct option but no written explanation, so each review shows your answer, the right answer and when the question was asked.</p>
        {visible.map((qid, k) => {
          const q = qs[qid]
          const r = att.responses[qid]
          const stt = statusOf(q, r)
          const topic = meta.subjects.find((x) => x.key === q.sub)?.topics[q.tp]?.name
          return (
            <div key={qid} className={`rev ${stt}`}>
              <div className="rev-head">
                <b>#{k + 1}</b> <span className={`tag ${stt}`}>{stt}</span>
                <span className="muted"> {SUBJECT_SHORT[q.sub!]} · {topic} · asked {q.y} Tier {q.t}{q.m ? ' (memory-based paper)' : ''}</span>
                {(q.c ?? 1) > 1 && <span className="chip hot">asked ×{q.c}: {q.ys?.join(', ')}</span>}
                {q.v >= 2 && <span className="chip ok" title="The answer key was read the same way by two or more independent checks"><ShieldCheck size={12} /> key verified</span>}
                <span className="right"><QuestionTools key={q.id} q={q} /> <span className="muted">{fmtTime(r?.time ?? 0)}</span></span>
              </div>
              {q.img ? <QImage q={q} /> : <p className="qtext">{q.q}</p>}
              <div className="ropts">
                {q.o.map((o, i) => (
                  <div key={i} className={`ropt ${i === q.a ? 'right' : ''} ${r?.sel === i && i !== q.a ? 'bad' : ''}`}>
                    <span className="num">{i + 1}</span>{o}
                    {i === q.a && <em> ✓ correct answer</em>}
                    {r?.sel === i && i !== q.a && <em> ✗ your answer</em>}
                    {r?.sel === i && i === q.a && <em> (your answer)</em>}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
        {visible.length === 0 && <p className="muted">No questions in this view.</p>}
      </div>
    </div>
  )
}

const STAT_ICON: Record<string, typeof Clock> = { Correct: CheckCircle2, Wrong: XCircle, Skipped: MinusCircle, Accuracy: Crosshair, Attempted: Target, 'Time taken': Clock }
function Stat({ label, value, sub, color }: { label: string; value: string | number; sub?: string; color: string }) {
  const I = STAT_ICON[label]
  return (
    <div className="stat" style={{ borderTopColor: color }}>
      <div className="muted">{I && <I size={14} style={{ color }} />} {label}</div>
      <div className="sv">{value}</div>
      <div className="muted small">{sub}</div>
    </div>
  )
}
