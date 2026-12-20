// Local-only state: settings, bookmarks, reported questions (with answer corrections) and the mistake notebook.
import type { Attempt, Question } from './types'

const K = {
  settings: 'sscp.settings.v1',
  bookmarks: 'sscp.bookmarks.v1',
  flags: 'sscp.flags.v1',
  notebook: 'sscp.notebook.v1',
}

function read<T>(key: string, def: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : def
  } catch {
    return def
  }
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* storage full */ }
}

// ---------- settings ----------
export interface Settings {
  examDate: string // yyyy-mm-dd or ''
  hoursPerDay: number
  dailyGoal: number
  targetCutoff: number // target score out of 200 (Tier 1 scale)
}
export const DEFAULT_SETTINGS: Settings = { examDate: '', hoursPerDay: 2, dailyGoal: 25, targetCutoff: 150 }
export const getSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(K.settings, {}) })
export const saveSettings = (s: Partial<Settings>) => write(K.settings, { ...getSettings(), ...s })

// ---------- bookmarks ----------
export const getBookmarks = (): string[] => read<string[]>(K.bookmarks, [])
export const isBookmarked = (id: string) => getBookmarks().includes(id)
export function toggleBookmark(id: string): boolean {
  const b = getBookmarks()
  const i = b.indexOf(id)
  if (i >= 0) b.splice(i, 1)
  else b.unshift(id)
  write(K.bookmarks, b)
  return i < 0
}

// ---------- reported questions ----------
export interface Flag { note: string; at: number; fix?: number } // fix = option index the user believes is correct
export const getFlags = (): Record<string, Flag> => read<Record<string, Flag>>(K.flags, {})
export function setFlag(id: string, f: Flag | null) {
  const all = getFlags()
  if (f) all[id] = f
  else delete all[id]
  write(K.flags, all)
}

// ---------- mistake notebook with spaced revision ----------
export interface NoteItem {
  added: number
  last: number
  due: number // when it is next due for revision
  stage: number // 0 new, 1 to 3 = correct retries so far
  wrong: number
  right: number
  status: 'open' | 'learned'
}
const DAY = 86400000
export const INTERVALS_DAYS = [1, 3, 7]
export const getNotebook = (): Record<string, NoteItem> => read<Record<string, NoteItem>>(K.notebook, {})
const saveNotebook = (n: Record<string, NoteItem>) => write(K.notebook, n)

export function markLearned(id: string, learned: boolean) {
  const n = getNotebook()
  if (!n[id]) return
  n[id].status = learned ? 'learned' : 'open'
  if (!learned) { n[id].stage = 0; n[id].due = Date.now() }
  saveNotebook(n)
}
export function removeFromNotebook(id: string) {
  const n = getNotebook()
  delete n[id]
  saveNotebook(n)
}
export function dueIds(now = Date.now()): string[] {
  const n = getNotebook()
  return Object.keys(n).filter((id) => n[id].status === 'open' && n[id].due <= now).sort((a, b) => n[a].due - n[b].due)
}

/** Update the notebook after a finished test: wrong or skipped (but opened) questions go in; correct retries move them along the schedule. */
export function recordAttempt(att: Attempt, qs: Record<string, Question>) {
  const nb = getNotebook()
  const now = att.finishedAt
  for (const sec of att.config.sections) {
    for (const id of sec.ids) {
      const q = qs[id]
      const r = att.responses[id]
      if (!q || !r) continue
      const answered = r.sel !== null && r.sel !== undefined
      const correct = answered && r.sel === q.a
      const item = nb[id]
      if (!correct && (answered || r.visited)) {
        if (item) {
          item.wrong += 1; item.stage = 0; item.due = now + DAY; item.last = now; item.status = 'open'
        } else {
          nb[id] = { added: now, last: now, due: now + DAY, stage: 0, wrong: 1, right: 0, status: 'open' }
        }
      } else if (correct && item && item.status === 'open') {
        item.right += 1; item.last = now
        if (now >= item.due - 6 * 3600 * 1000) {
          item.stage += 1
          if (item.stage > INTERVALS_DAYS.length) item.status = 'learned'
          else item.due = now + INTERVALS_DAYS[item.stage - 1] * DAY
        }
      }
    }
  }
  saveNotebook(nb)
}

// ---------- activity: streak and daily goal ----------
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export function answeredPerDay(attempts: Attempt[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const a of attempts) {
    const n = Object.values(a.responses).filter((r) => r.sel !== null && r.sel !== undefined).length
    m.set(dayKey(a.finishedAt), (m.get(dayKey(a.finishedAt)) ?? 0) + n)
  }
  return m
}
export function streakOf(perDay: Map<string, number>): number {
  let d = new Date()
  if (!(perDay.get(dayKey(d.getTime())) ?? 0)) d = new Date(d.getTime() - DAY) // today still open: count from yesterday
  let s = 0
  while ((perDay.get(dayKey(d.getTime())) ?? 0) > 0) { s++; d = new Date(d.getTime() - DAY) }
  return s
}

// ---------- backup ----------
export function exportAll(attemptsJson: string): string {
  return JSON.stringify({
    app: 'ssc-practice', version: 2,
    attempts: JSON.parse(attemptsJson).attempts,
    settings: getSettings(), bookmarks: getBookmarks(), flags: getFlags(), notebook: getNotebook(),
  })
}
export function importExtras(d: { settings?: Partial<Settings>; bookmarks?: string[]; flags?: Record<string, Flag>; notebook?: Record<string, NoteItem> }) {
  if (d.settings) saveSettings(d.settings)
  if (d.bookmarks) write(K.bookmarks, Array.from(new Set([...d.bookmarks, ...getBookmarks()])))
  if (d.flags) write(K.flags, { ...d.flags, ...getFlags() })
  if (d.notebook) write(K.notebook, { ...d.notebook, ...getNotebook() })
}
