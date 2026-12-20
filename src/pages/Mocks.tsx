import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadAll, loadMeta } from '../data'
import { SUBJECT_SHORT, T1, T2_SECTIONS } from '../schemes'
import { loadAttempts, loadProgress, seenIds } from '../storage'
import { startTest } from '../startTest'
import { buildPaper, buildTier1, buildTier2 } from '../testbuilder'
import type { Meta, PaperMeta, Question, SubjectKey } from '../types'
import { Play, Search, X, CheckCircle2, Timer, Layers } from 'lucide-react'

export default function Mocks() {
  const nav = useNavigate()
  const [meta, setMeta] = useState<Meta | null>(null)
  const [all, setAll] = useState<Record<SubjectKey, Question[]> | null>(null)
  const [year, setYear] = useState(0)
  const [tier, setTier] = useState(0)
  const [q, setQ] = useState('')
  const [unseen, setUnseen] = useState(true)
  const [mem, setMem] = useState(true)
  const [sectional, setSectional] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => { loadMeta().then(setMeta); loadAll().then(setAll) }, [])
  const base = useMemo(() => (meta?.papers ?? []).filter((p) => p.total >= 20 && (!tier || p.tier === tier) && (!q || p.label.toLowerCase().includes(q.toLowerCase()))), [meta, tier, q])
  const yearCount = useMemo(() => { const c = new Map<number, number>(); for (const p of base) c.set(p.year, (c.get(p.year) ?? 0) + 1); return c }, [base])
  const papers = useMemo(() => base.filter((p) => !year || p.year === year).sort((a, b) => b.year - a.year || a.label.localeCompare(b.label)), [base, year])
  const done = useMemo(() => {
    const d = new Map<string, number>()
    for (const a of loadAttempts()) if (a.config.kind === 'paper') d.set(a.config.title, Math.max(d.get(a.config.title) ?? -999, (a.score / a.maxScore) * 100))
    return d
  }, [])

  if (!meta || !all) return <div className="center-note">Loading question bank…</div>
  const guard = () => !loadProgress() || window.confirm('A test is already in progress. Starting a new one will discard it. Continue?')
  const go = (cfg: ReturnType<typeof buildTier1>) => {
    if (typeof cfg === 'string') { setErr(cfg); return }
    if (!guard()) return
    startTest(cfg)
    nav('/test')
  }
  const opts = { preferUnseen: unseen, seen: seenIds(), includeMemory: mem, sectional }

  return (
    <div className="page">
      <h1>Full mock tests</h1>
      <p className="muted">Mocks follow the official SSC CGL scheme. Questions are drawn from real papers, 2017 to 2026.</p>
      {err && <div className="err">{err}</div>}
      <div className="row opts-row">
        <label className="chk"><input type="checkbox" checked={unseen} onChange={(e) => setUnseen(e.target.checked)} /> Prefer questions I have not attempted</label>
        <label className="chk"><input type="checkbox" checked={mem} onChange={(e) => setMem(e.target.checked)} /> Include memory-based papers</label>
      </div>

      <div className="grid2">
        <div className="card mock">
          <div className="badge"><Timer size={13} /> Tier 1</div>
          <h3>SSC CGL Tier 1 mock</h3>
          <ul className="spec">
            <li>100 questions · 200 marks · <b>60 minutes</b></li>
            <li>{T1.perSection} each: Reasoning, General Awareness, Quantitative Aptitude, English</li>
            <li>+2 for a right answer, <b>−0.5</b> for a wrong one</li>
            <li>{sectional ? 'Practice option: 15 minutes per section, in order, no going back' : 'One 60-minute timer; move freely between sections (as in the real exam)'}</li>
          </ul>
          <label className="chk"><input type="checkbox" checked={sectional} onChange={(e) => setSectional(e.target.checked)} /> Use a 15-minute timer for each section</label>
          <div style={{ height: 10 }} />
          <button className="btn primary big" onClick={() => go(buildTier1(all, opts))}><Play size={17} />Start Tier 1 mock</button>
        </div>
        <div className="card mock">
          <div className="badge t2"><Layers size={13} /> Tier 2</div>
          <h3>SSC CGL Tier 2 (Paper I) mock</h3>
          <ul className="spec">
            {T2_SECTIONS.map((s) => (
              <li key={s.name}><b>{s.minutes} min</b> · {s.name.replace(/^Section [IVX]+: /, '')} ({s.parts.map((p) => `${SUBJECT_SHORT[p.subject]} ${p.n}`).join(' + ')})</li>
            ))}
            <li>150 questions · 450 marks · +3 for a right answer, <b>−1</b> for a wrong one</li>
            <li>Sections run one after another with their own timers; a submitted section cannot be reopened</li>
          </ul>
          <button className="btn primary big" onClick={() => go(buildTier2(all, opts))}><Play size={17} />Start Tier 2 mock</button>
        </div>
      </div>

      <h2>Previous year papers</h2>
      <p className="muted">Attempt a real paper with its own questions in their original order. Only questions whose text and answer could be read from the paper are included, so a paper may have fewer than 100 questions.</p>
      <div className="yearbar">
        <button className={`chipbtn ${year === 0 ? 'on' : ''}`} onClick={() => setYear(0)}>All years<small>{base.length}</small></button>
        {Array.from({ length: 10 }, (_, i) => 2026 - i).map((y) => (
          <button key={y} className={`chipbtn ${year === y ? 'on' : ''}`} onClick={() => setYear(y)} disabled={!yearCount.get(y)}>{y}<small>{yearCount.get(y) ?? 0}</small></button>
        ))}
      </div>
      <div className="row filters">
        <div className="seg">
          {[[0, 'Tier 1 and 2'], [1, 'Tier 1'], [2, 'Tier 2']].map(([v, l]) => (
            <button key={v} className={`pill ${tier === v ? 'on' : ''}`} onClick={() => setTier(v as number)}>{l}</button>
          ))}
        </div>
        <div className="searchbox"><Search size={16} /><input placeholder="Search date or shift, e.g. Sept or Shift 2" value={q} onChange={(e) => setQ(e.target.value)} />{q && <button className="link" onClick={() => setQ('')} aria-label="Clear search"><X size={14} /></button>}</div>
        <span className="muted">{papers.length} paper{papers.length === 1 ? '' : 's'}{year ? ` in ${year}` : ''}</span>
        {(year !== 0 || tier !== 0 || q) && <button className="link" onClick={() => { setYear(0); setTier(0); setQ('') }}>Clear filters</button>}
      </div>
      <div className="card tight">
        <table className="tbl papers">
          <thead><tr><th>Year</th><th>Paper</th><th>Questions</th><th>Reasoning</th><th>GA</th><th>Quant</th><th>English</th><th>Status</th><th /></tr></thead>
          <tbody>
            {papers.map((p: PaperMeta) => (
              <tr key={p.id}>
                <td>{p.year}</td>
                <td>Tier {p.tier} · {p.label}</td>
                <td><b>{p.total}</b></td>
                <td>{p.counts.reasoning ?? 0}</td><td>{p.counts.gs ?? 0}</td><td>{p.counts.maths ?? 0}</td><td>{p.counts.english ?? 0}</td>
                <td className="pstat">{(() => { const b = done.get(`${p.year} Tier ${p.tier}: ${p.label}`); return b === undefined ? <span className="muted">–</span> : <span className="donebadge"><CheckCircle2 size={12} /> {b.toFixed(0)}%</span> })()}</td>
                <td><button className="btn small" onClick={() => go(buildPaper(all, p))}><Play size={13} />Start</button></td>
              </tr>
            ))}
            {papers.length === 0 && <tr><td colSpan={9} className="muted" style={{ textAlign: 'center', padding: 24 }}>No papers match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
