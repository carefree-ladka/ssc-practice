import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return y ? new Date(y, m - 1, d) : null }

/** Dark-theme calendar popover. value and onChange use yyyy-mm-dd. */
export default function DatePicker({ value, onChange, min, placeholder = 'Pick a date' }: { value: string; onChange: (v: string) => void; min?: string; placeholder?: string }) {
  const sel = parse(value)
  const minD = min ? parse(min) : null
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => { const b = sel ?? new Date(); return new Date(b.getFullYear(), b.getMonth(), 1) })
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  useEffect(() => { if (open && sel) setView(new Date(sel.getFullYear(), sel.getMonth(), 1)) }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const first = (view.getDay() + 6) % 7 // Monday first
  const daysIn = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
  const cells: (Date | null)[] = [...Array(first).fill(null), ...Array.from({ length: daysIn }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1))]
  while (cells.length % 7) cells.push(null)
  const today = iso(new Date())
  const shift = (n: number) => setView((v) => new Date(v.getFullYear(), v.getMonth() + n, 1))
  const label = sel ? sel.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : placeholder

  return (
    <div className="dp" ref={ref}>
      <button type="button" className={`dp-input ${open ? 'open' : ''} ${sel ? '' : 'empty'}`} onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open}>
        <CalendarDays size={16} />
        <span>{label}</span>
        {sel && <span className="dp-clear" role="button" aria-label="Clear date" onClick={(e) => { e.stopPropagation(); onChange('') }}><X size={14} /></span>}
      </button>
      {open && (
        <div className="dp-pop" role="dialog" aria-label="Choose a date">
          <div className="dp-head">
            <button type="button" className="dp-nav" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
            <div className="dp-title">
              <select value={view.getMonth()} onChange={(e) => setView(new Date(view.getFullYear(), Number(e.target.value), 1))}>
                {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
              </select>
              <select value={view.getFullYear()} onChange={(e) => setView(new Date(Number(e.target.value), view.getMonth(), 1))}>
                {Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - 1 + i).map((y) => <option key={y}>{y}</option>)}
              </select>
            </div>
            <button type="button" className="dp-nav" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={16} /></button>
          </div>
          <div className="dp-grid">
            {DAYS.map((d) => <span key={d} className="dp-dow">{d}</span>)}
            {cells.map((d, i) => {
              if (!d) return <span key={i} />
              const k = iso(d)
              const dis = !!minD && d < minD
              return (
                <button type="button" key={i} disabled={dis} className={`dp-day ${k === value ? 'sel' : ''} ${k === today ? 'today' : ''}`} onClick={() => { onChange(k); setOpen(false) }}>{d.getDate()}</button>
              )
            })}
          </div>
          <div className="dp-foot">
            <button type="button" className="link" onClick={() => { const t = new Date(); setView(new Date(t.getFullYear(), t.getMonth(), 1)) }}>This month</button>
            {[30, 60, 90].map((n) => (
              <button type="button" key={n} className="pill" onClick={() => { onChange(iso(new Date(Date.now() + n * 86400000))); setOpen(false) }}>+{n} days</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
