import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadAll } from '../data'
import { clearProgress, loadProgress, saveAttempt, saveProgress } from '../storage'
import { recordAttempt } from '../store'
import QuestionTools from '../components/QuestionTools'
import QImage from '../components/QImage'
import { enterFullscreen, exitFullscreen, isFullscreen } from '../fullscreen'
import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, Eraser, LayoutGrid, Maximize, Send } from 'lucide-react'
import { fmtScore, fmtTime, markingFor, summarize } from '../scoring'
import type { Attempt, InProgress, Question, Response } from '../types'

const blank = (): Response => ({ sel: null, mark: false, visited: false, time: 0 })

// Split text into instruction + key content by finding the last ". " that ends the boilerplate
function splitInstruction(text: string): [string, string] {
  const lastDot = text.lastIndexOf('. ')
  if (lastDot < 0) return ['', text]
  return [text.slice(0, lastDot + 1).trim(), text.slice(lastDot + 2).trim()]
}

// Render text with _____ blanks highlighted
function BlankText({ text }: { text: string }) {
  const parts = text.split(/(_{3,})/)
  return (
    <>
      {parts.map((p, i) =>
        /_{3,}/.test(p)
          ? <span key={i} className="q-blank">{p}</span>
          : <span key={i}>{p}</span>
      )}
    </>
  )
}

function EnglishQuestion({ q }: { q: Question }) {
  if (q.sub !== 'english') return <p className="qtext">{q.q}</p>

  const text = q.q.trim()

  // tp 1: Sentence Improvement — highlight (bracketed part)
  if (q.tp === 1) {
    const parts = text.split(/(\([^)]+\))/)
    if (parts.length > 1) {
      const bracketIdx = parts.findIndex(p => /^\([^)]+\)$/.test(p))
      // Everything before the bracket is instruction+sentence intro
      return (
        <p className="qtext">
          {parts.map((p, i) =>
            /^\([^)]+\)$/.test(p)
              ? <span key={i} className="q-keyword">{p}</span>
              : <span key={i}>{p}</span>
          )}
        </p>
      )
    }
  }

  // tp 2: Fill in the Blanks — highlight _____
  if (q.tp === 2) {
    const [instr, sentence] = splitInstruction(text)
    if (sentence && /_{3,}/.test(sentence)) {
      return (
        <p className="qtext">
          {instr && <span className="q-instr">{instr} </span>}
          <BlankText text={sentence} />
        </p>
      )
    }
    if (/_{3,}/.test(text)) {
      return <p className="qtext"><BlankText text={text} /></p>
    }
  }

  // tp 0: Error Spotting — highlight the actual sentence (after instruction)
  // sentence has (1)/ (2)/ (3)/ structure
  if (q.tp === 0) {
    const [instr, sentence] = splitInstruction(text)
    if (sentence && /\(\d\)\//.test(sentence)) {
      // Split into clauses on "/ "
      const clauses = sentence.split(/\s*\/\s*/).filter(Boolean)
      return (
        <p className="qtext">
          {instr && <><span className="q-instr">{instr}</span><br /></>}
          <span className="q-error-sentence">
            {clauses.map((c, i) => (
              <span key={i} className="q-clause">
                {c}{i < clauses.length - 1 ? ' / ' : ''}
              </span>
            ))}
          </span>
        </p>
      )
    }
  }

  // tp 3: Active/Passive Voice — dim the instruction, highlight the sentence
  if (q.tp === 3) {
    const [instr, sentence] = splitInstruction(text)
    if (sentence) {
      return (
        <p className="qtext">
          <span className="q-instr">{instr} </span>
          <span className="q-sentence">{sentence}</span>
        </p>
      )
    }
  }

  // tp 7: Para Jumbles — format A. B. C. D. on separate lines
  if (q.tp === 7) {
    const sentenceMatch = text.match(/^(.*?)\s+(A\..+)$/s)
    const intro = sentenceMatch ? sentenceMatch[1].trim() : ''
    const jumbled = sentenceMatch ? sentenceMatch[2] : text
    // Split on " A." " B." " C." " D." etc but keep the label
    const items = jumbled.split(/(?=\b[B-D]\.\s)/).map(s => s.trim()).filter(Boolean)
    return (
      <div className="qtext">
        {intro && <p className="q-instr" style={{ marginBottom: 10 }}>{intro}</p>}
        <div className="q-jumble">
          {items.map((item, i) => (
            <div key={i} className="q-jumble-item">
              <span className="q-jumble-label">{item.slice(0, 2)}</span>
              <span>{item.slice(2).trim()}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // tp 10: Direct/Indirect Speech — highlight the quoted speech
  if (q.tp === 10) {
    const [instr, sentence] = splitInstruction(text)
    if (sentence) {
      // Find quoted portion (double quotes or curly quotes)
      const quoteMatch = sentence.match(/(["""])([^"""]+)(["""])/)
      if (quoteMatch) {
        const qIdx = sentence.indexOf(quoteMatch[0])
        return (
          <p className="qtext">
            {instr && <><span className="q-instr">{instr}</span> </>}
            {sentence.slice(0, qIdx)}
            <span className="q-quote">{quoteMatch[0]}</span>
            {sentence.slice(qIdx + quoteMatch[0].length)}
          </p>
        )
      }
      return (
        <p className="qtext">
          <span className="q-instr">{instr} </span>
          <span className="q-sentence">{sentence}</span>
        </p>
      )
    }
  }

  // tp 11: Reading Comprehension — separate passage from question at end
  if (q.tp === 11) {
    const lastDot = text.lastIndexOf('. ')
    if (lastDot >= 0) {
      const passage = text.slice(0, lastDot + 1).trim()
      const question = text.slice(lastDot + 2).trim()
      return (
        <div className="qtext">
          <div className="q-passage">{passage}</div>
          <p className="q-rc-question">{question}</p>
        </div>
      )
    }
  }

  // tp 12: Cloze Test — highlight the target sentence with blank at end
  if (q.tp === 12) {
    const lastDot = text.lastIndexOf('. ')
    if (lastDot >= 0) {
      const passage = text.slice(0, lastDot + 1).trim()
      const target = text.slice(lastDot + 2).trim()
      return (
        <div className="qtext">
          <div className="q-passage">{passage}</div>
          <p className="q-cloze-target"><BlankText text={target} /></p>
        </div>
      )
    }
  }

  // tp 4 (One Word Sub), 5 (Antonyms), 6 (Idioms), 8 (Synonyms), 9 (Spelling)
  if ([4, 5, 6, 8, 9].includes(q.tp)) {
    // Pattern: word/phrase inside single quotes → highlight just that
    const quotedMatch = text.match(/'([^']+)'/)
    if (quotedMatch) {
      const keyword = quotedMatch[1]
      const idx = text.indexOf(`'${keyword}'`)
      return (
        <p className="qtext">
          {text.slice(0, idx)}
          <span className="q-keyword">'{keyword}'</span>
          {text.slice(idx + keyword.length + 2)}
        </p>
      )
    }
    // Pattern: keyword is last sentence after final ". "
    const [instr, keyword] = splitInstruction(text)
    if (keyword && keyword.length < 100) {
      return (
        <p className="qtext">
          <span className="q-instr">{instr} </span>
          <span className="q-keyword">{keyword}</span>
        </p>
      )
    }
  }

  return <p className="qtext">{text}</p>
}

export default function TestPage() {
  const nav = useNavigate()
  const [qs, setQs] = useState<Record<string, Question> | null>(null)
  const [st, setSt] = useState<InProgress | null>(() => loadProgress())
  const [confirm, setConfirm] = useState<null | 'submit' | 'section'>(null)
  const [palette, setPalette] = useState(false)
  const [away, setAway] = useState<null | 'hidden' | 'fullscreen'>(null)
  const [fs, setFs] = useState(isFullscreen())
  const stRef = useRef(st)
  const finishing = useRef(false)
  stRef.current = st

  useEffect(() => {
    if (!st) { nav('/'); return }
    loadAll().then((all) => {
      const map: Record<string, Question> = {}
      for (const k of Object.keys(all) as (keyof typeof all)[]) for (const q of all[k]) map[q.id] = q
      setQs(map)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const finish = useCallback((s: InProgress) => {
    if (!qs) return
    finishing.current = true
    const sum = summarize(s.config, qs, s.responses)
    const a: Attempt = {
      id: s.config.id, config: s.config, responses: s.responses, finishedAt: Date.now(),
      durationSec: Math.round((Date.now() - s.startedAt) / 1000), score: sum.score, maxScore: sum.maxScore,
      correct: sum.correct, wrong: sum.wrong, skipped: sum.skipped, warnings: s.warnings ?? 0,
    }
    saveAttempt(a)
    recordAttempt(a, qs)
    clearProgress()
    void exitFullscreen()
    nav(`/result/${a.id}`, { replace: true })
  }, [qs, nav])

  // advance to the next section (sequential) or finish
  const endSection = useCallback((s: InProgress): InProgress | null => {
    const next = s.secIdx + 1
    const done = [...s.submittedSections, s.secIdx]
    if (!s.config.sequential || next >= s.config.sections.length) { finish({ ...s, submittedSections: done }); return null }
    return { ...s, submittedSections: done, secIdx: next, qIdx: 0 }
  }, [finish])

  // timer: one tick per second
  useEffect(() => {
    if (!qs) return
    const iv = setInterval(() => {
      const s = stRef.current
      if (!s) return
      const sec = s.config.sections[s.secIdx]
      const ti = s.config.sequential ? s.secIdx : 0
      const left = s.secLeft[ti] - 1
      const qid = sec.ids[s.qIdx]
      const r = { ...(s.responses[qid] ?? blank()), time: (s.responses[qid]?.time ?? 0) + 1, visited: true }
      let ns: InProgress = { ...s, responses: { ...s.responses, [qid]: r }, secLeft: s.secLeft.map((v, i) => (i === ti ? Math.max(0, left) : v)), updatedAt: Date.now() }
      if (left <= 0) {
        const n = s.config.sequential ? endSection(ns) : (finish(ns), null)
        if (!n) return
        ns = n
      }
      setSt(ns)
    }, 1000)
    return () => clearInterval(iv)
  }, [qs, endSection, finish])

  useEffect(() => {
    const t = setInterval(() => { if (stRef.current) saveProgress(stRef.current) }, 4000)
    const onHide = () => { if (stRef.current) saveProgress(stRef.current) }
    window.addEventListener('beforeunload', onHide)
    return () => { clearInterval(t); window.removeEventListener('beforeunload', onHide) }
  }, [])

  const update = useCallback((fn: (s: InProgress) => InProgress) => setSt((s) => (s ? fn(s) : s)), [])

  const sec = st?.config.sections[st.secIdx]
  const qid = sec?.ids[st!.qIdx]
  const q = qid && qs ? qs[qid] : undefined

  const setResp = useCallback((id: string, patch: Partial<Response>) => update((s) => ({ ...s, responses: { ...s.responses, [id]: { ...(s.responses[id] ?? blank()), ...patch } } })), [update])
  const go = useCallback((idx: number) => update((s) => {
    const n = s.config.sections[s.secIdx].ids.length
    const i = Math.min(n - 1, Math.max(0, idx))
    const id = s.config.sections[s.secIdx].ids[i]
    return { ...s, qIdx: i, responses: { ...s.responses, [id]: { ...(s.responses[id] ?? blank()), visited: true } } }
  }), [update])

  // proctoring: leaving the tab, minimising the window or leaving full screen shows a warning
  useEffect(() => {
    const flag = (kind: 'hidden' | 'fullscreen') => {
      if (finishing.current) return
      setAway((cur) => cur ?? kind)
      setSt((s) => (s ? { ...s, warnings: (s.warnings ?? 0) + 1 } : s))
    }
    const onVis = () => { if (document.visibilityState === 'hidden') flag('hidden') }
    const onBlur = () => { if (document.visibilityState === 'visible' && !document.hasFocus()) flag('hidden') }
    const onFs = () => { const f = isFullscreen(); setFs(f); if (!f && stRef.current) flag('fullscreen') }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('blur', onBlur)
    document.addEventListener('fullscreenchange', onFs)
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('blur', onBlur); document.removeEventListener('fullscreenchange', onFs) }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = stRef.current
      if (!s || confirm || away) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT' || document.querySelector('.modal-bg')) return
      const id = s.config.sections[s.secIdx].ids[s.qIdx]
      if (['1', '2', '3', '4'].includes(e.key)) setResp(id, { sel: Number(e.key) - 1 })
      else if (e.key === 'ArrowRight') go(s.qIdx + 1)
      else if (e.key === 'ArrowLeft') go(s.qIdx - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirm, away, go, setResp])

  const counts = useMemo(() => {
    if (!st) return null
    const ids = st.config.sections[st.secIdx].ids
    let answered = 0, marked = 0, notAns = 0, notVis = 0, ansMarked = 0
    for (const id of ids) {
      const r = st.responses[id]
      if (!r || !r.visited) notVis++
      else if (r.sel !== null && r.mark) ansMarked++
      else if (r.mark) marked++
      else if (r.sel !== null) answered++
      else notAns++
    }
    return { answered, marked, notAns, notVis, ansMarked }
  }, [st])

  if (!st) return null
  if (!qs || !sec || !q) return <div className="center-note">Loading questions…</div>
  const cfg = st.config
  const ti = cfg.sequential ? st.secIdx : 0
  const left = st.secLeft[ti]
  const r = st.responses[q.id] ?? blank()
  const mk = markingFor(cfg, q.sub!)
  const last = st.qIdx === sec.ids.length - 1
  const lastSection = st.secIdx === cfg.sections.length - 1

  const saveNext = () => { go(st.qIdx + 1) }
  const markNext = () => { setResp(q.id, { mark: true }); go(st.qIdx + 1) }

  return (
    <div className="test">
      <header className="test-head">
        <div className="test-title">{cfg.title}</div>
        <div className={`timer ${left < 300 ? 'low' : ''}`} aria-label="Time left">
          <span className="lbl">{cfg.sequential ? 'Section time left' : 'Time left'}</span>
          <span className="time">{fmtTime(left)}</span>
        </div>
        {!fs && <button className="btn ghost fs-btn" onClick={() => enterFullscreen()} title="Enter full screen"><Maximize size={16} /><span className="full">Full screen</span></button>}
        <button className="btn danger" onClick={() => setConfirm(cfg.sequential && !lastSection ? 'section' : 'submit')}>
          <Send size={16} />{cfg.sequential && !lastSection ? 'Submit section' : 'Submit test'}
        </button>
        <button className="btn ghost palette-toggle" onClick={() => setPalette((p) => !p)}><LayoutGrid size={16} />{st.qIdx + 1}/{sec.ids.length}</button>
      </header>

      <div className="sections">
        {cfg.sections.map((s, i) => {
          const locked = cfg.sequential ? i !== st.secIdx : false
          const active = i === st.secIdx
          return (
            <button key={i} disabled={locked && !active} className={`sec-tab ${active ? 'active' : ''} ${st.submittedSections.includes(i) ? 'done' : ''}`}
              onClick={() => !cfg.sequential && update((x) => ({ ...x, secIdx: i, qIdx: 0 }))}>
              {s.name}
              {cfg.sequential && <small> · {s.minutes} min</small>}
            </button>
          )
        })}
      </div>

      <div className="test-body">
        <main className="qpane">
          <div className="qmeta">
            <b>Question {st.qIdx + 1}</b> <span className="muted">of {sec.ids.length}</span>
            <span className="chip plus">+{fmtScore(mk.correct)}</span>
            <span className="chip minus">−{fmtScore(mk.wrong)}</span>
            <QuestionTools key={q.id} q={q} />
            <span className="muted qtime">{fmtTime(r.time)}</span>
          </div>
          <div className="qbody" key={q.id}>
            {q.img ? <QImage q={q} /> : <EnglishQuestion q={q} />}
            <div className="opts">
              {q.o.map((o, i) => (
                <label key={i} className={`opt ${r.sel === i ? 'sel' : ''}`}>
                  <input type="radio" name={q.id} checked={r.sel === i} onChange={() => setResp(q.id, { sel: i })} />
                  <span className="num">{i + 1}</span>
                  <span className="otext">{o}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="actions">
            <button className="btn" onClick={() => go(st.qIdx - 1)} disabled={st.qIdx === 0}><ArrowLeft size={16} /><span className="full">Previous</span><span className="short">Prev</span></button>
            <button className="btn warn" onClick={markNext}><Bookmark size={16} /><span className="full">Mark for review &amp; next</span><span className="short">Mark</span></button>
            <button className="btn ghost" onClick={() => setResp(q.id, { sel: null })} disabled={r.sel === null}><Eraser size={16} /><span className="full">Clear response</span><span className="short">Clear</span></button>
            <button className="btn primary" onClick={saveNext} disabled={last}><span className="full">Save &amp; next</span><span className="short">Next</span><ArrowRight size={16} /></button>
          </div>
          <div className="hint muted desktop-only">Keys: 1–4 choose an option · ← → move between questions</div>
        </main>

        {palette && <div className="sheet-bg" onClick={() => setPalette(false)} />}
        <aside className={`palette ${palette ? 'open' : ''}`}>
          <div className="sheet-head"><b>Question palette</b><button className="link" onClick={() => setPalette(false)}>Close</button></div>
          <div className="legend">
            <div><i className="pq ans" /> Answered <b>{counts!.answered}</b></div>
            <div><i className="pq na" /> Not answered <b>{counts!.notAns}</b></div>
            <div><i className="pq nv" /> Not visited <b>{counts!.notVis}</b></div>
            <div><i className="pq mk" /> Marked <b>{counts!.marked}</b></div>
            <div><i className="pq am" /> Answered + marked <b>{counts!.ansMarked}</b></div>
          </div>
          <div className="pgrid">
            {sec.ids.map((id, i) => {
              const x = st.responses[id]
              const cls = !x || !x.visited ? 'nv' : x.sel !== null && x.mark ? 'am' : x.mark ? 'mk' : x.sel !== null ? 'ans' : 'na'
              return <button key={id} className={`pq ${cls} ${i === st.qIdx ? 'cur' : ''}`} onClick={() => { go(i); setPalette(false) }}>{i + 1}</button>
            })}
          </div>
        </aside>
      </div>

      {away && (
        <div className="modal-bg warn-bg">
          <div className="modal warn-modal" role="alertdialog" aria-labelledby="away-title">
            <div className="warn-icon"><AlertTriangle size={28} /></div>
            <h3 id="away-title">{away === 'fullscreen' ? 'You left full screen' : 'You left the test screen'}</h3>
            <p className="muted">In the real exam, leaving the test window can lead to your paper being cancelled. Stay on this screen until you submit.</p>
            <p className="small">Warnings in this test: <b>{st.warnings ?? 1}</b>. The timer kept running.</p>
            <div className="row-end">
              <button className="btn primary" autoFocus onClick={() => { setAway(null); void enterFullscreen() }}><Maximize size={16} />I understand, continue</button>
            </div>
          </div>
        </div>
      )}

      {confirm && (
        <div className="modal-bg" onClick={() => setConfirm(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>{confirm === 'section' ? 'Submit this section?' : 'Submit the test?'}</h3>
            {confirm === 'section' && <p className="muted">You cannot come back to this section after submitting.</p>}
            <table className="mini">
              <tbody>
                <tr><td>Answered</td><td>{counts!.answered + counts!.ansMarked}</td></tr>
                <tr><td>Not answered</td><td>{counts!.notAns + counts!.notVis}</td></tr>
                <tr><td>Marked for review</td><td>{counts!.marked + counts!.ansMarked}</td></tr>
              </tbody>
            </table>
            <div className="row-end">
              <button className="btn ghost" onClick={() => setConfirm(null)}>Keep going</button>
              <button className="btn danger" onClick={() => {
                setConfirm(null)
                if (confirm === 'section') { const n = endSection(st); if (n) setSt(n) }
                else if (cfg.sequential) { finish({ ...st, submittedSections: [...st.submittedSections, st.secIdx] }) }
                else finish(st)
              }}>Yes, submit</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
