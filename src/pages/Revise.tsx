import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import QuestionTools from '../components/QuestionTools'
import QImage from '../components/QImage'
import { loadAll, loadMeta } from '../data'
import { SUBJECT_SHORT } from '../schemes'
import { dueIds, getBookmarks, getFlags, getNotebook, INTERVALS_DAYS, markLearned, removeFromNotebook } from '../store'
import { loadProgress } from '../storage'
import { startTest } from '../startTest'
import { buildFromQuestions, shuffle } from '../testbuilder'
import type { Meta, Question, SubjectKey } from '../types'
import { BookmarkCheck, CheckCheck, Eye, EyeOff, Play, RotateCcw, Trash2 } from 'lucide-react'

type Tab = 'due' | 'mistakes' | 'saved' | 'reported'
const PAGE = 20

export default function Revise() {
  const nav = useNavigate()
  const [qs, setQs] = useState<Record<string, Question> | null>(null)
  const [meta, setMeta] = useState<Meta | null>(null)
  const [tab, setTab] = useState<Tab>('due')
  const [tick, setTick] = useState(0)
  const [subj, setSubj] = useState<'all' | SubjectKey>('all')
  const [shown, setShown] = useState(PAGE)
  const [reveal, setReveal] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState('')

  useEffect(() => {
    loadAll().then((all) => {
      const m: Record<string, Question> = {}
      for (const k of Object.keys(all) as SubjectKey[]) for (const q of all[k]) m[q.id] = q
      setQs(m)
    })
    loadMeta().then(setMeta)
  }, [])
  useEffect(() => setShown(PAGE), [tab, subj])

  const nb = useMemo(() => getNotebook(), [tick])
  const due = useMemo(() => dueIds(), [tick])
  const openIds = useMemo(() => Object.keys(nb).filter((i) => nb[i].status === 'open'), [nb])
  const learned = useMemo(() => Object.keys(nb).filter((i) => nb[i].status === 'learned'), [nb])
  const saved = useMemo(() => getBookmarks(), [tick])
  const flags = useMemo(() => getFlags(), [tick])
  if (!qs || !meta) return <div className="center-note">Loading your notebook…</div>

  const ids: string[] = tab === 'due' ? due : tab === 'mistakes' ? [...openIds, ...learned] : tab === 'saved' ? saved : Object.keys(flags)
  const list = ids.filter((i) => qs[i] && (subj === 'all' || qs[i].sub === subj))

  const start = (title: string, pool: string[], n: number) => {
    if (loadProgress() && !window.confirm('A test is already in progress. Starting a new one will discard it. Continue?')) return
    const chosen = shuffle(pool.filter((i) => qs[i])).slice(0, n).map((i) => qs[i])
    const cfg = buildFromQuestions(title, chosen)
    if (typeof cfg === 'string') { setMsg(cfg); return }
    startTest(cfg)
    nav('/test')
  }
  const topicOf = (q: Question) => meta.subjects.find((s) => s.key === q.sub)?.topics[q.tp]?.name ?? ''
  const dueText = (t: number) => {
    const d = Math.ceil((t - Date.now()) / 86400000)
    return d <= 0 ? 'due now' : `due in ${d} day${d > 1 ? 's' : ''}`
  }
  const refresh = () => setTick((t) => t + 1)

  return (
    <div className="page">
      <h1>Mistakes and revision</h1>
      <p className="muted">Every question you get wrong or skip after opening it is saved here. Revise it after {INTERVALS_DAYS.join(', ')} days; after correct answers at all three it is marked learned.</p>
      {msg && <div className="err">{msg}</div>}

      <div className="stats">
        <div className="stat"><div className="muted">Due for revision</div><div className="sv">{due.length}</div></div>
        <div className="stat"><div className="muted">Open mistakes</div><div className="sv">{openIds.length}</div></div>
        <div className="stat"><div className="muted">Learned</div><div className="sv">{learned.length}</div></div>
        <div className="stat"><div className="muted">Saved</div><div className="sv">{saved.length}</div></div>
      </div>
      <div className="row">
        <button className="btn primary" disabled={!due.length} onClick={() => start('Revision: questions due today', due, 25)}><Play size={16} />Revise due ({Math.min(due.length, 25)})</button>
        <button className="btn" disabled={!openIds.length} onClick={() => start('Retry my mistakes', openIds, 25)}><RotateCcw size={16} />Retry mistakes ({Math.min(openIds.length, 25)})</button>
        <button className="btn" disabled={!saved.length} onClick={() => start('Saved questions', saved, 50)}><BookmarkCheck size={16} />Practise saved ({Math.min(saved.length, 50)})</button>
      </div>

      <div className="tabs">
        {([['due', `Due today (${due.length})`], ['mistakes', `All mistakes (${openIds.length + learned.length})`], ['saved', `Saved (${saved.length})`], ['reported', `Reported (${Object.keys(flags).length})`]] as [Tab, string][]).map(([k, l]) => (
          <button key={k} className={`tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
        <select value={subj} onChange={(e) => setSubj(e.target.value as 'all' | SubjectKey)} style={{ marginLeft: 'auto' }}>
          <option value="all">All subjects</option>
          {(Object.keys(SUBJECT_SHORT) as SubjectKey[]).map((s) => <option key={s} value={s}>{SUBJECT_SHORT[s]}</option>)}
        </select>
      </div>

      {list.length === 0 && (
        <div className="card muted">
          {tab === 'due' ? 'Nothing is due. Take a practice test or a mock and your mistakes will appear here.' : tab === 'mistakes' ? 'No mistakes recorded yet.' : tab === 'saved' ? 'Tap ☆ Save on any question to keep it here.' : 'You have not reported any question.'}
        </div>
      )}
      {list.slice(0, shown).map((id) => {
        const q = qs[id]
        const n = nb[id]
        const f = flags[id]
        const open = reveal.has(id)
        return (
          <div key={id} className="card rev-card">
            <div className="rev-head">
              <span className="muted">{SUBJECT_SHORT[q.sub!]} · {topicOf(q)} · {q.y} Tier {q.t}</span>
              {n && <span className={`tag ${n.status === 'learned' ? 'correct' : 'wrong'}`}>{n.status === 'learned' ? 'learned' : dueText(n.due)}</span>}
              {n && <span className="muted small">wrong ×{n.wrong} · right ×{n.right}</span>}
              {(q.c ?? 1) > 1 && <span className="chip hot">asked ×{q.c}</span>}
              <span className="right"><QuestionTools q={q} onChange={refresh} /></span>
            </div>
            {q.img ? <QImage q={q} /> : <p className="qtext">{q.q}</p>}
            <div className="ropts">
              {q.o.map((o, i) => (
                <div key={i} className={`ropt ${open && i === q.a ? 'right' : ''}`}><span className="num">{i + 1}</span>{o}{open && i === q.a && <em>✓ correct answer</em>}</div>
              ))}
            </div>
            {f && <p className="small" style={{ color: 'var(--amber)' }}>Your report: {f.note || 'no note'}{f.fix !== undefined ? ` · you set option ${f.fix + 1} as correct` : ''}</p>}
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn small" onClick={() => setReveal((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x })}>{open ? <><EyeOff size={14} />Hide answer</> : <><Eye size={14} />Show answer</>}</button>
              {n && n.status === 'open' && <button className="btn small" onClick={() => { markLearned(id, true); refresh() }}><CheckCheck size={14} />Mark learned</button>}
              {n && n.status === 'learned' && <button className="btn small" onClick={() => { markLearned(id, false); refresh() }}><RotateCcw size={14} />Revise again</button>}
              {n && <button className="link" onClick={() => { removeFromNotebook(id); refresh() }}><Trash2 size={13} /> Remove</button>}
            </div>
          </div>
        )
      })}
      {list.length > shown && <div className="row" style={{ justifyContent: 'center' }}><button className="btn" onClick={() => setShown((s) => s + PAGE)}>Show more ({list.length - shown} left)</button></div>}
    </div>
  )
}
