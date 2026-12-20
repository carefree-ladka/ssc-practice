import { useState } from 'react'
import { applyFix } from '../data'
import { getFlags, isBookmarked, setFlag, toggleBookmark, type Flag } from '../store'
import type { Question } from '../types'
import { Flag as FlagIcon, Star } from 'lucide-react'

/** Bookmark and "report wrong answer" controls for one question. */
export default function QuestionTools({ q, onChange }: { q: Question; onChange?: () => void }) {
  const [bm, setBm] = useState(isBookmarked(q.id))
  const [flag, setFlagState] = useState<Flag | undefined>(getFlags()[q.id])
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState(flag?.note ?? '')
  const [fix, setFix] = useState<number | undefined>(flag?.fix)

  const save = () => {
    const f = { note: note.trim(), at: Date.now(), fix }
    setFlag(q.id, f)
    applyFix(q.id, fix)
    setFlagState(f)
    setOpen(false)
    onChange?.()
  }
  const clear = () => {
    setFlag(q.id, null)
    applyFix(q.id, undefined)
    setFlagState(undefined)
    setFix(undefined)
    setNote('')
    setOpen(false)
    onChange?.()
  }

  return (
    <>
      <span className="qtools">
        <button className={`iconbtn ${bm ? 'on' : ''}`} title={bm ? 'Remove bookmark' : 'Bookmark this question'} aria-pressed={bm} onClick={() => { setBm(toggleBookmark(q.id)); onChange?.() }}>
          <Star size={14} fill={bm ? 'currentColor' : 'none'} /><span className="lbl">{bm ? 'Saved' : 'Save'}</span>
        </button>
        <button className={`iconbtn ${flag ? 'flagged' : ''}`} title="Report a wrong answer or a broken question" onClick={() => setOpen(true)}>
          <FlagIcon size={14} fill={flag ? 'currentColor' : 'none'} /><span className="lbl">{flag ? 'Reported' : 'Report'}</span>
        </button>
      </span>
      {open && (
        <div className="modal-bg" onClick={() => setOpen(false)}>
          <div className="modal wide" onClick={(e) => e.stopPropagation()}>
            <h3>Report this question</h3>
            <p className="muted small">Use this when the answer key looks wrong or the question text is broken. Your note and any correction are saved in this browser only.</p>
            <label className="fl">What is wrong?
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: the marked answer is wrong, a figure is missing, the text is garbled" />
            </label>
            <div className="fl">The correct option is
              <div className="row">
                <button className={`pill ${fix === undefined ? 'on' : ''}`} onClick={() => setFix(undefined)}>Not sure</button>
                {q.o.map((_, i) => <button key={i} className={`pill ${fix === i ? 'on' : ''}`} onClick={() => setFix(i)}>Option {i + 1}</button>)}
              </div>
              <span className="muted small">Choosing an option replaces the answer key for this question here, so your scores use it.</span>
            </div>
            <div className="row-end">
              {flag && <button className="btn ghost" onClick={clear}>Remove report</button>}
              <button className="btn ghost" onClick={() => setOpen(false)}>Cancel</button>
              <button className="btn primary" onClick={save}>Save report</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
