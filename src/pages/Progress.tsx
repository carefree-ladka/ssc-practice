import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bar } from 'react-chartjs-2'
import '../components/charts'
import { COLORS } from '../components/charts'
import { loadAll, loadMeta } from '../data'
import { SUBJECT_SHORT } from '../schemes'
import { loadAttempts, loadProgress, seenIds } from '../storage'
import { answeredPerDay, dayKey, getSettings, saveSettings, streakOf } from '../store'
import { startTest } from '../startTest'
import { buildFromQuestions, sampleWeak } from '../testbuilder'
import type { Meta, Question, SubjectKey } from '../types'
import { Crosshair, Flame, ListChecks, Sparkles, Target, Zap } from 'lucide-react'

interface Cell { a: number; c: number }
const MIN = 3

export default function Progress() {
  const nav = useNavigate()
  const [meta, setMeta] = useState<Meta | null>(null)
  const [all, setAll] = useState<Record<SubjectKey, Question[]> | null>(null)
  const [goal, setGoal] = useState(getSettings().dailyGoal)
  const attempts = useMemo(() => loadAttempts(), [])

  useEffect(() => { loadMeta().then(setMeta); loadAll().then(setAll) }, [])

  const perDay = useMemo(() => answeredPerDay(attempts), [attempts])
  const today = perDay.get(dayKey(Date.now())) ?? 0
  const streak = streakOf(perDay)
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86400000))

  const stats = useMemo(() => {
    const m = new Map<string, Cell>()
    if (!all) return m
    const byId = new Map<string, Question>()
    for (const k of Object.keys(all) as SubjectKey[]) for (const q of all[k]) byId.set(q.id, q)
    for (const a of attempts) for (const [id, r] of Object.entries(a.responses)) {
      if (r.sel === null || r.sel === undefined) continue
      const q = byId.get(id)
      if (!q) continue
      const key = `${q.sub}:${q.tp}`
      const c = m.get(key) ?? { a: 0, c: 0 }
      c.a++
      if (r.sel === q.a) c.c++
      m.set(key, c)
    }
    return m
  }, [all, attempts])

  if (!meta || !all) return <div className="center-note">Loading…</div>

  const total = [...stats.values()].reduce((a, c) => a + c.a, 0)
  const right = [...stats.values()].reduce((a, c) => a + c.c, 0)
  const weak = meta.subjects.flatMap((s) => s.topics.map((t, i) => ({ subject: s.key, topic: i, name: t.name, cell: stats.get(`${s.key}:${i}`) })))
    .filter((x) => x.cell && x.cell.a >= MIN)
    .map((x) => ({ ...x, acc: x.cell!.c / x.cell!.a }))
    .sort((a, b) => a.acc - b.acc)

  const practiceWeak = () => {
    if (loadProgress() && !window.confirm('A test is already in progress. Starting a new one will discard it. Continue?')) return
    const w = weak.slice(0, 3)
    const qs = sampleWeak(all, w, 25, seenIds())
    const cfg = buildFromQuestions(`Weak topics: ${w.map((x) => x.name).join(', ')}`, qs)
    if (typeof cfg === 'string') return
    startTest(cfg)
    nav('/test')
  }
  const shade = (acc: number) => (acc >= 0.75 ? 'g3' : acc >= 0.55 ? 'g2' : acc >= 0.35 ? 'g1' : 'g0')

  return (
    <div className="page">
      <h1>Your progress</h1>
      <p className="muted">Built from the tests you finish in this browser.</p>

      <div className="stats">
        <div className="stat"><div className="muted"><Flame size={14} /> Day streak</div><div className="sv">{streak}</div></div>
        <div className="stat"><div className="muted"><ListChecks size={14} /> Answered today</div><div className="sv">{today}<small className="muted"> / {goal}</small></div>
          <div className="progress"><div style={{ width: `${Math.min(100, (today / goal) * 100)}%` }} /></div></div>
        <div className="stat"><div className="muted"><Zap size={14} /> Questions answered</div><div className="sv">{total.toLocaleString()}</div></div>
        <div className="stat"><div className="muted"><Crosshair size={14} /> Overall accuracy</div><div className="sv">{total ? `${Math.round((right / total) * 100)}%` : '–'}</div></div>
        <div className="stat"><div className="muted"><Target size={14} /> Daily goal</div>
          <input type="number" min={5} max={500} step={5} value={goal} onChange={(e) => { const v = Math.max(5, Number(e.target.value)); setGoal(v); saveSettings({ dailyGoal: v }) }} style={{ width: 90, marginTop: 4 }} /></div>
      </div>

      <div className="card">
        <h3>Questions answered in the last 14 days</h3>
        <div style={{ height: 200 }}>
          <Bar
            data={{ labels: days.map((d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })), datasets: [{ label: 'Answered', data: days.map((d) => perDay.get(dayKey(d.getTime())) ?? 0), backgroundColor: days.map((d) => ((perDay.get(dayKey(d.getTime())) ?? 0) >= goal ? COLORS.correct : COLORS.blue)) }] }}
            options={{ maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }}
          />
        </div>
        <p className="muted small">Green bars reached your daily goal.</p>
      </div>

      <div className="card">
        <div className="row between">
          <h3>Weak-topic heatmap</h3>
          <button className="btn primary" disabled={weak.length === 0} onClick={practiceWeak}><Sparkles size={16} />Practise my 3 weakest topics</button>
        </div>
        {weak.length === 0 ? <p className="muted">Answer at least {MIN} questions in a topic and it appears here with its accuracy. Click a topic to practise it.</p> : (
          <p className="muted small">Weakest first: {weak.slice(0, 3).map((x) => `${x.name} (${Math.round(x.acc * 100)}%)`).join(' · ')}</p>
        )}
        <div className="legend-row">
          <span className="hm g0">under 35%</span><span className="hm g1">35–55%</span><span className="hm g2">55–75%</span><span className="hm g3">75%+</span><span className="hm none">fewer than {MIN} answers</span>
        </div>
        {meta.subjects.map((s) => (
          <div key={s.key} style={{ marginTop: 12 }}>
            <h3>{SUBJECT_SHORT[s.key]}</h3>
            <div className="chips">
              {s.topics.map((t, i) => {
                const c = stats.get(`${s.key}:${i}`)
                const acc = c && c.a >= MIN ? c.c / c.a : null
                return (
                  <Link key={i} to={`/practice?s=${s.key}&t=${i}`} className={`hm ${acc === null ? 'none' : shade(acc)}`} title={c ? `${c.c} of ${c.a} correct` : 'No answers yet'}>
                    {t.name}<small>{acc === null ? (c ? `${c.a}` : '–') : `${Math.round(acc * 100)}%`}</small>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
