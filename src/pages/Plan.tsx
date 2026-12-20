import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadMeta } from '../data'
import { SUBJECT_SHORT } from '../schemes'
import { loadAttempts } from '../storage'
import { dayKey, getSettings, saveSettings, type Settings } from '../store'
import type { Meta, SubjectKey } from '../types'
import DatePicker from '../components/DatePicker'
import { Play, ArrowRight } from 'lucide-react'

const DAY = 86400000
const MIN_PER_TASK = 40 // a 25 question set (25 min) plus about 15 minutes of review
const PATTERN: SubjectKey[] = ['maths', 'reasoning', 'gs', 'english', 'maths', 'reasoning', 'gs', 'english', 'maths', 'computer']

interface Task { label: string; to: string; kind: 'topic' | 'mock' | 'revise' | 'review' }
interface PlanDay { date: Date; daysLeft: number | null; tasks: Task[] }

export function buildPlan(meta: Meta, s: Settings, from: Date, days: number): PlanDay[] {
  const perDay = Math.max(1, Math.floor((s.hoursPerDay * 60) / MIN_PER_TASK))
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const exam = s.examDate ? new Date(s.examDate + 'T00:00:00') : null
  const topics = new Map<SubjectKey, { name: string; idx: number }[]>()
  for (const sub of meta.subjects) {
    // most frequent topics first; "Mixed" buckets go last
    const t = sub.topics.map((x, idx) => ({ name: x.name, idx, count: x.count })).sort((a, b) => Number(/^Mixed|Awareness & Tech/.test(a.name)) - Number(/^Mixed|Awareness & Tech/.test(b.name)) || b.count - a.count)
    topics.set(sub.key, t)
  }
  const cursor: Record<string, number> = {}
  let n = 0
  const out: PlanDay[] = []
  for (let d = 0; d < days; d++) {
    const date = new Date(start.getTime() + d * DAY)
    const left = exam ? Math.round((exam.getTime() - date.getTime()) / DAY) : null
    const tasks: Task[] = []
    for (let slot = 0; slot < perDay; slot++) {
      if (left !== null && left < 0) break
      if (left !== null && left <= 2) {
        tasks.push({ kind: 'revise', label: slot === 0 ? 'Revise all due mistakes and saved questions' : 'Re-read your formula and one-liner notes', to: '/revise' })
      } else if (left !== null && left <= 21 && slot === 0 && left % 3 === 0) {
        tasks.push({ kind: 'mock', label: 'Full Tier 1 mock (60 minutes)', to: '/mocks' })
      } else if (left !== null && left <= 21 && slot === 0 && left % 3 === 2) {
        tasks.push({ kind: 'review', label: 'Review yesterday’s mock and clear the revision queue', to: '/revise' })
      } else {
        const sub = PATTERN[n % PATTERN.length]
        n++
        const list = topics.get(sub)!
        const c = (cursor[sub] = (cursor[sub] ?? 0) + 1) - 1
        const t = list[Math.floor(c / 2) % list.length] // two sets per topic, then the next topic
        tasks.push({ kind: 'topic', label: `${SUBJECT_SHORT[sub]}: ${t.name} (set ${(c % 2) + 1} of 2)`, to: `/practice?s=${sub}&t=${t.idx}` })
      }
    }
    out.push({ date, daysLeft: left, tasks })
  }
  return out
}

export default function Plan() {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [s, setS] = useState<Settings>(getSettings())
  useEffect(() => { loadMeta().then(setMeta) }, [])
  const upd = (p: Partial<Settings>) => { const n = { ...s, ...p }; setS(n); saveSettings(p) }
  const plan = useMemo(() => (meta ? buildPlan(meta, s, new Date(), 14) : []), [meta, s])
  const doneToday = loadAttempts().filter((a) => dayKey(a.finishedAt) === dayKey(Date.now())).length
  if (!meta) return <div className="center-note">Loading…</div>

  const exam = s.examDate ? new Date(s.examDate + 'T00:00:00') : null
  const daysLeft = exam ? Math.ceil((exam.getTime() - Date.now()) / DAY) : null
  const today = plan[0]

  return (
    <div className="page">
      <h1>Study plan</h1>
      <p className="muted">A 14-day plan that rotates through the subjects and gives more time to the topics that appear most often in 10 years of papers. It switches to mocks and revision in the last three weeks.</p>

      <div className="card">
        <div className="form" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
          <div className="flabel">Exam date<DatePicker value={s.examDate} onChange={(v) => upd({ examDate: v })} min={new Date().toISOString().slice(0, 10)} placeholder="Choose your exam date" /></div>
          <label>Study hours per day
            <select value={s.hoursPerDay} onChange={(e) => upd({ hoursPerDay: Number(e.target.value) })}>{[1, 1.5, 2, 3, 4, 5, 6, 8].map((h) => <option key={h} value={h}>{h} h</option>)}</select>
          </label>
          <div className="planstat"><div className="muted small">Days left</div><div className="bigstat">{daysLeft === null ? '–' : Math.max(0, daysLeft)}</div></div>
          <div className="planstat"><div className="muted small">Tasks per day</div><div className="bigstat">{Math.max(1, Math.floor((s.hoursPerDay * 60) / MIN_PER_TASK))}</div></div>
        </div>
        <p className="muted small">One task is a 25-question set plus review, about {MIN_PER_TASK} minutes. {daysLeft === null && 'Set your exam date to get the mock and revision phases.'}</p>
      </div>

      {today && today.tasks.length > 0 && (
        <div className="card">
          <div className="row between"><h3>Today</h3><span className="muted small">{doneToday} test{doneToday === 1 ? '' : 's'} finished today · {today.tasks.length} planned</span></div>
          <div className="progress"><div style={{ width: `${Math.min(100, (doneToday / today.tasks.length) * 100)}%` }} /></div>
          {today.tasks.map((t, i) => (
            <div key={i} className="task">
              <span className={`kind ${t.kind}`}>{t.kind === 'topic' ? 'Practice' : t.kind === 'mock' ? 'Mock' : 'Revise'}</span>
              <span className="tl">{t.label}</span>
              <Link className="btn small primary" to={t.to}><Play size={13} />Start</Link>
            </div>
          ))}
        </div>
      )}
      {today && today.tasks.length === 0 && <div className="card muted">The exam date has passed. Update the date to build a new plan.</div>}

      <h2>Next days</h2>
      {plan.slice(1).map((d) => (
        <div key={d.date.getTime()} className="card plan-day">
          <div className="row between">
            <b>{d.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</b>
            <span className="muted small">{d.daysLeft !== null ? `${d.daysLeft} days to exam` : ''}</span>
          </div>
          {d.tasks.map((t, i) => (
            <div key={i} className="task small"><span className={`kind ${t.kind}`}>{t.kind === 'topic' ? 'Practice' : t.kind === 'mock' ? 'Mock' : 'Revise'}</span><span className="tl">{t.label}</span><Link to={t.to} className="openlink">Open <ArrowRight size={13} /></Link></div>
          ))}
        </div>
      ))}
    </div>
  )
}
