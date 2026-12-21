import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadMeta } from '../data'
import { SUBJECT_SHORT } from '../schemes'
import SubjectIcon from '../components/SubjectIcon'
import { ArrowRight, BookCheck, CalendarRange, ClipboardList, Flame, Library, Target, Timer, Trophy, ListChecks, LineChart, Filter } from 'lucide-react'
import { clearProgress, loadAttempts, loadLastPractice, loadProgress } from '../storage'
import { answeredPerDay, dayKey, dueIds, getSettings, streakOf } from '../store'
import type { Meta, SubjectKey } from '../types'

export default function Home() {
  const [meta, setMeta] = useState<Meta | null>(null)
  const [prog, setProg] = useState(loadProgress())
  const att = loadAttempts()
  const lastPractice = loadLastPractice()
  useEffect(() => { loadMeta().then(setMeta) }, [])
  const perDay = answeredPerDay(att)
  const todayN = perDay.get(dayKey(Date.now())) ?? 0
  const goal = getSettings().dailyGoal
  const streak = streakOf(perDay)
  const due = dueIds().length
  const avg = att.length ? att.reduce((a, x) => a + (x.score / x.maxScore) * 100, 0) / att.length : 0
  const total = meta?.subjects.reduce((a, s) => a + s.count, 0) ?? 0
  return (
    <div className="page">
      <section className="hero">
        <h1>SSC CGL practice from 10 years of papers</h1>
        <p>{total ? `${total.toLocaleString()} real questions` : 'Real questions'} from SSC CGL 2017–2026 (Tier 1 and Tier 2), with topic filters, timed tests, official-style mocks, negative marking and a full analysis after every test.</p>
        <div className="row">
          <Link className="btn primary big" to="/practice"><ClipboardList size={18} />Practice by topic</Link>
          <Link className="btn big" to="/mocks"><Timer size={18} />Take a full mock</Link>
        </div>
      </section>

      {prog && (
        <div className="card resume">
          <div><b>Test in progress:</b> {prog.config.title}<div className="muted small">Started {new Date(prog.startedAt).toLocaleString()}</div></div>
          <div className="row">
            <Link className="btn primary" to="/test">Resume</Link>
            <button className="btn ghost" onClick={() => { clearProgress(); setProg(null) }}>Discard</button>
          </div>
        </div>
      )}

      {!prog && lastPractice && (
        <Link
          className="card resume resume-link"
          to={`/practice?s=${lastPractice.subject}${lastPractice.topics.length ? `&t=${lastPractice.topics.join(',')}` : ''}`}
        >
          <div>
            <b>Continue practising</b>
            <div className="muted small">
              {lastPractice.topicNames.length > 0
                ? `${lastPractice.topicNames.slice(0, 3).join(', ')}${lastPractice.topicNames.length > 3 ? ` +${lastPractice.topicNames.length - 3} more` : ''}`
                : 'All topics'
              } · {SUBJECT_SHORT[lastPractice.subject as SubjectKey]}
            </div>
          </div>
          <span className="btn primary">Go <ArrowRight size={15} /></span>
        </Link>
      )}

      <div className="stats">
        <div className="stat"><div className="muted"><Trophy size={14} /> Tests taken</div><div className="sv">{att.length}</div></div>
        <div className="stat"><div className="muted"><Target size={14} /> Average score</div><div className="sv">{att.length ? `${avg.toFixed(1)}%` : '–'}</div></div>
        <div className="stat"><div className="muted"><Library size={14} /> Papers in the bank</div><div className="sv">{meta?.papers.length ?? '–'}</div></div>
      </div>
      <div className="stats">
        <Link to="/progress" className="stat linkstat"><div className="muted"><Flame size={14} /> Day streak</div><div className="sv">{streak}</div></Link>
        <Link to="/progress" className="stat linkstat"><div className="muted"><ListChecks size={14} /> Today’s goal</div><div className="sv">{todayN}<small className="muted"> / {goal}</small></div><div className="progress"><div style={{ width: `${Math.min(100, (todayN / goal) * 100)}%` }} /></div></Link>
        <Link to="/revise" className="stat linkstat"><div className="muted"><BookCheck size={14} /> Revision due</div><div className="sv" style={{ color: due ? 'var(--amber)' : undefined }}>{due}</div></Link>
        <Link to="/plan" className="stat linkstat"><div className="muted"><CalendarRange size={14} /> Study plan</div><div className="sv small-sv">Open today’s tasks <ArrowRight size={14} /></div></Link>
      </div>

      <h2>Practice a subject</h2>
      <div className="subjects">
        {meta?.subjects.map((s) => (
          <Link key={s.key} className="subj" to={`/practice?s=${s.key}`}>
            <SubjectIcon s={s.key} size={22} tile />
            <b>{SUBJECT_SHORT[s.key]}</b>
            <span className="muted">{s.count.toLocaleString()} questions · {s.topics.length} topics</span>
          </Link>
        ))}
      </div>

      <h2>How it works</h2>
      <div className="grid3">
        <div className="card step"><span className="stepicon"><Filter size={18} /></span><h3>1. Filter</h3><p className="muted">Pick a subject and any topics (for example Number System with HCF &amp; LCM), a year range and the exam stage.</p></div>
        <div className="card step"><span className="stepicon"><Timer size={18} /></span><h3>2. Test</h3><p className="muted">25 questions in 25 minutes by default. Tier 1 mocks run 100 questions in 60 minutes; Tier 2 uses the official sectional timers.</p></div>
        <div className="card step"><span className="stepicon"><LineChart size={18} /></span><h3>3. Analyse</h3><p className="muted">Correct, wrong and skipped counts, net score with negative marking, accuracy charts and a question-by-question review.</p></div>
      </div>
      <p className="muted small">Questions come from the papers in the bundle. Answers were read from each paper’s printed key by a parser, so a few may be wrong. Topics are assigned by keywords.</p>
    </div>
  )
}
