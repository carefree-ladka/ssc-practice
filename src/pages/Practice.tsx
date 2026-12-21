import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { loadMeta, loadSubject } from '../data'
import { MARKING, SUBJECT_SHORT } from '../schemes'
import SubjectIcon from '../components/SubjectIcon'
import { Play, RotateCcw, Shuffle, Eye, CheckCircle2, CircleDot } from 'lucide-react'
import { deleteAttempts, loadAttempts, loadLastPractice, loadProgress, saveLastPractice, seenIds } from '../storage'
import { startTest } from '../startTest'
import { buildPractice, buildSet, makeSets, poolFor, setKeyOf } from '../testbuilder'
import type { Meta, Question, SubjectKey } from '../types'

const SUBJECTS: SubjectKey[] = ['maths', 'reasoning', 'english', 'gs', 'computer']

export default function Practice() {
  const nav = useNavigate()
  const [sp] = useSearchParams()
  const [meta, setMeta] = useState<Meta | null>(null)
  const [subject, setSubject] = useState<SubjectKey>(() => {
    const fromUrl = sp.get('s') as SubjectKey | null
    if (fromUrl) return fromUrl
    return (loadLastPractice()?.subject as SubjectKey) || 'maths'
  })
  const [qs, setQs] = useState<Question[]>([])
  const [topics, setTopics] = useState<number[]>(() => {
    const fromUrlSubject = sp.get('s') as SubjectKey | null
    const last = loadLastPractice()
    // If navigated from Home subject card (?s=xxx with no ?t=), clear topics
    if (fromUrlSubject && !sp.get('t')) return []
    // If URL has both s and t, use URL topics
    if (fromUrlSubject && sp.get('t')) return sp.get('t')!.split(',').map(Number).filter((n) => !Number.isNaN(n))
    // Otherwise restore last saved selection
    if (last) return last.topics
    return []
  })
  const [yearFrom, setYearFrom] = useState(2017)
  const [yearTo, setYearTo] = useState(2026)
  const [tiers, setTiers] = useState<(1 | 2)[]>([1, 2])
  const [mem, setMem] = useState(true)
  const [ver, setVer] = useState(true)
  const [rep, setRep] = useState(1)
  const [unseen, setUnseen] = useState(true)
  const [count, setCount] = useState(25)
  const [minutes, setMinutes] = useState(25)
  const [minTouched, setMinTouched] = useState(false)
  const [mk, setMk] = useState<'tier1' | 'tier2' | 'none'>('tier1')
  const [err, setErr] = useState('')
  const [mode, setMode] = useState<'sets' | 'random'>('sets')
  const [tick, setTick] = useState(0)

  useEffect(() => { loadMeta().then(setMeta) }, [])
  useEffect(() => {
    loadSubject(subject).then(setQs)
  }, [subject, sp])
  useEffect(() => { if (!minTouched) setMinutes(count) }, [count, minTouched])

  // Save selection to localStorage whenever subject/topics change
  useEffect(() => {
    if (!meta) return
    const sm = meta.subjects.find((s) => s.key === subject)
    if (!sm) return
    const topicNames = topics.map((i) => sm.topics[i]?.name).filter(Boolean) as string[]
    saveLastPractice({ subject, topics, topicNames, savedAt: Date.now() })
  }, [subject, topics, meta])

  const sm = meta?.subjects.find((s) => s.key === subject)
  const pool = useMemo(() => poolFor(qs, { topics, yearFrom, yearTo, tiers, includeMemory: mem, minRepeat: rep, verifiedOnly: ver }), [qs, topics, yearFrom, yearTo, tiers, mem, rep, ver])
  const topicCounts = useMemo(() => {
    const c = new Map<number, number>()
    for (const q of poolFor(qs, { topics: [], yearFrom, yearTo, tiers, includeMemory: mem, minRepeat: rep, verifiedOnly: ver })) c.set(q.tp, (c.get(q.tp) ?? 0) + 1)
    return c
  }, [qs, yearFrom, yearTo, tiers, mem, rep, ver])

  const optsNow = { subject, topics, yearFrom, yearTo, tiers, includeMemory: mem, minRepeat: rep, verifiedOnly: ver, count }
  const key = setKeyOf(optsNow)
  const sets = useMemo(() => makeSets(pool, count, key), [pool, count, key])
  const attempts = useMemo(() => loadAttempts(), [tick, sets])
  const seen = useMemo(() => seenIds(), [tick, sets])
  const done = pool.filter((q) => seen.has(q.id)).length
  const setStat = (i: number) => {
    const list = attempts.filter((a) => a.config.setKey === `${key}#${i}`)
    if (!list.length) return null
    const best = Math.max(...list.map((a) => (a.score / a.maxScore) * 100))
    return { n: list.length, best, lastPct: (list[0].score / list[0].maxScore) * 100, last: list[0].id, when: list[0].finishedAt }
  }

  if (!meta || !sm) return <div className="center-note">Loading…</div>
  const toggleTopic = (i: number) => setTopics((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]))
  const toggleTier = (t: 1 | 2) => setTiers((a) => (a.includes(t) ? a.filter((x) => x !== t) : [...a, t]))
  const years = Array.from({ length: 10 }, (_, i) => 2017 + i)

  const prog = loadProgress()
  const resumeIdx = (i: number) => prog?.config.setKey === `${key}#${i}`
  const resetSets = () => {
    if (!window.confirm(`Clear the saved results of all ${sets.length} sets for these filters? This cannot be undone.`)) return
    deleteAttempts((a) => !!a.config.setKey && a.config.setKey.startsWith(`${key}#`))
    setTick((t) => t + 1)
  }
  const doneSets = sets.filter((_, i) => setStat(i)).length

  const startSet = (i: number) => {
    if (resumeIdx(i)) { nav('/test'); return }
    if (loadProgress() && !window.confirm('A test is already in progress. Starting a new one will discard it. Continue?')) return
    const cfg = buildSet(sm, { ...optsNow, preferUnseen: false, minutes, marking: MARKING[mk], seen: new Set() }, sets[i], i, sets.length, key)
    startTest(cfg)
    nav('/test')
  }

  const start = () => {
    if (loadProgress() && !window.confirm('A test is already in progress. Starting a new one will discard it. Continue?')) return
    const cfg = buildPractice(qs, sm, { subject, topics, yearFrom, yearTo, tiers, includeMemory: mem, minRepeat: rep, verifiedOnly: ver, preferUnseen: unseen, count: Math.min(count, pool.length), minutes, marking: MARKING[mk], seen: seenIds() })
    if (typeof cfg === 'string') { setErr(cfg); return }
    startTest(cfg)
    nav('/test')
  }

  return (
    <div className="page">
      <h1>Topic-wise practice</h1>
      <p className="muted">Choose a subject, pick one or more topics and start a timed test built from real SSC CGL questions (2017–2026).</p>

      <div className="tabs">
        {SUBJECTS.map((s) => (
          <button key={s} className={`tab ${s === subject ? 'on' : ''}`} onClick={() => { setSubject(s); setTopics([]) }}>
            <SubjectIcon s={s} tile />{SUBJECT_SHORT[s]}
            <small>{meta.subjects.find((x) => x.key === s)?.count.toLocaleString()}</small>
          </button>
        ))}
      </div>

      <div className="grid-main">
        <div className="card">
          <div className="row between">
            <h3>Topics</h3>
            <div className="row">
              <button className="link" onClick={() => setTopics([])}>All topics</button>
              <button className="link" onClick={() => setTopics(sm.topics.map((_, i) => i))}>Select every topic</button>
            </div>
          </div>
          <div className="chips">
            {sm.topics.map((t, i) => (
              <button key={i} className={`chipbtn ${topics.includes(i) ? 'on' : ''}`} onClick={() => toggleTopic(i)} disabled={!topicCounts.get(i)}>
                {t.name}<small>{topicCounts.get(i) ?? 0}</small>
              </button>
            ))}
          </div>
          <p className="muted small">{topics.length === 0 ? 'No topic selected means all topics of this subject.' : `${topics.length} topic(s) selected.`}</p>
        </div>

        <div className="card">
          <h3>Test settings</h3>
          <div className="form">
            <label>Years
              <span className="inline">
                <select value={yearFrom} onChange={(e) => setYearFrom(Math.min(Number(e.target.value), yearTo))}>{years.map((y) => <option key={y}>{y}</option>)}</select>
                to
                <select value={yearTo} onChange={(e) => setYearTo(Math.max(Number(e.target.value), yearFrom))}>{years.map((y) => <option key={y}>{y}</option>)}</select>
              </span>
            </label>
            <label>Exam stage
              <span className="inline">
                <label className="chk"><input type="checkbox" checked={tiers.includes(1)} onChange={() => toggleTier(1)} /> Tier 1</label>
                <label className="chk"><input type="checkbox" checked={tiers.includes(2)} onChange={() => toggleTier(2)} /> Tier 2</label>
              </span>
            </label>
            <label>Questions
              <select value={count} onChange={(e) => setCount(Number(e.target.value))}>{[10, 15, 20, 25, 30, 40, 50, 100].map((n) => <option key={n}>{n}</option>)}</select>
            </label>
            <label>Time (minutes)
              <input type="number" min={1} max={180} value={minutes} onChange={(e) => { setMinTouched(true); setMinutes(Math.max(1, Number(e.target.value))) }} />
            </label>
            <label>Marking
              <select value={mk} onChange={(e) => setMk(e.target.value as 'tier1' | 'tier2' | 'none')}>
                {(Object.keys(MARKING) as (keyof typeof MARKING)[]).map((k) => <option key={k} value={k}>{MARKING[k].label}</option>)}
              </select>
            </label>
            <label className="chk wide"><input type="checkbox" checked={unseen} onChange={(e) => setUnseen(e.target.checked)} /> Show questions I have not attempted before first</label>
            <label>Repeated questions
              <select value={rep} onChange={(e) => setRep(Number(e.target.value))}>
                <option value={1}>All questions</option>
                <option value={2}>Asked 2 or more times</option>
                <option value={3}>Asked 3 or more times</option>
              </select>
            </label>
            <label className="chk wide"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Only questions whose answer key passed a cross-check (recommended)</label>
            <label className="chk wide"><input type="checkbox" checked={mem} onChange={(e) => setMem(e.target.checked)} /> Include memory-based papers (2025 Tier 1 and most of 2026)</label>
          </div>
          <div className="startbox">
            <div><b>{pool.length.toLocaleString()}</b> questions match{pool.length < count && pool.length > 0 ? ` (the test will have ${pool.length})` : ''}</div>
            {err && <div className="err">{err}</div>}
            <button className="btn primary big" disabled={pool.length === 0} onClick={start}><Shuffle size={17} />Random test · {Math.min(count, pool.length)} Q · {minutes} min</button>
            <div className="muted small">Picks a random {Math.min(count, pool.length)} each time. To cover every question once, use the sets below.</div>
          </div>
        </div>
      </div>

      {pool.length > 0 && (
        <div className="card">
          <div className="row between">
            <h3>Practice sets: cover all {pool.length} questions, {count} at a time</h3>
            <span className="muted small"><b>{doneSets} of {sets.length}</b> sets done · {done} of {pool.length} questions answered ({Math.round((done / pool.length) * 100)}%)</span>
          </div>
          <div className="progress"><div style={{ width: `${(done / pool.length) * 100}%` }} /></div>
          <p className="muted small">The questions are split into {sets.length} fixed sets for the topics and filters above. Do them in order. A set is marked done when you submit it; you can start it again and your best score is kept. Results are saved in this browser, so they stay after you close the tab. Changing the topics, years or set size makes new sets.</p>
          {doneSets > 0 && <button className="link" onClick={resetSets}>Reset progress for these sets</button>}
          <div className="sets">
            {sets.map((s, i) => {
              const st = setStat(i)
              return (
                <div key={i} className={`setcard ${st ? 'done' : ''} ${resumeIdx(i) ? 'prog' : ''}`}>
                  <div className="row between"><b>Set {i + 1}</b><span className="muted small">{s.length} Q</span></div>
                  {resumeIdx(i) ? <div className="small warnc">● In progress</div>
                    : st ? <div className="small"><span className="donebadge"><CheckCircle2 size={13} /> Done</span></div>
                    : <div className="muted small">Not started</div>}
                  {st && <div className="small">Best <b className="g">{st.best.toFixed(0)}%</b> · last {st.lastPct.toFixed(0)}% · {st.n}×</div>}
                  <div className="row">
                    <button className="btn small primary" onClick={() => startSet(i)}>{resumeIdx(i) ? <><CircleDot size={14} />Resume</> : st ? <><RotateCcw size={14} />Start again</> : <><Play size={14} />Start</>}</button>
                    {st && <button className="link" onClick={() => nav(`/result/${st.last}`)}><Eye size={13} /> Review</button>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
