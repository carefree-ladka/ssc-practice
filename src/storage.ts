import type { Attempt, InProgress } from './types'
import { importExtras } from './store'

const K_ATT = 'sscp.attempts.v1'
const K_PROG = 'sscp.progress.v1'

export function loadAttempts(): Attempt[] {
  try { return JSON.parse(localStorage.getItem(K_ATT) || '[]') } catch { return [] }
}
export function saveAttempt(a: Attempt) {
  let all = loadAttempts().filter((x) => x.id !== a.id)
  all.unshift(a)
  all = all.slice(0, 1000)
  // if the browser quota is hit, drop the oldest attempts until it fits
  for (let n = all.length; n > 0; n = Math.floor(n * 0.8)) {
    try { localStorage.setItem(K_ATT, JSON.stringify(all.slice(0, n))); return } catch { /* try fewer */ }
  }
}
export function deleteAttempts(pred: (a: Attempt) => boolean) {
  localStorage.setItem(K_ATT, JSON.stringify(loadAttempts().filter((a) => !pred(a))))
}
export function exportAttempts(): string {
  return JSON.stringify({ app: 'ssc-practice', version: 1, attempts: loadAttempts() })
}
export function importAttempts(text: string): number {
  const d = JSON.parse(text)
  importExtras(Array.isArray(d) ? {} : d)
  const incoming: Attempt[] = Array.isArray(d) ? d : d.attempts
  if (!Array.isArray(incoming)) throw new Error('Not a backup file')
  const have = new Map(loadAttempts().map((a) => [a.id, a]))
  let added = 0
  for (const a of incoming) if (a?.id && a.config && a.responses && !have.has(a.id)) { have.set(a.id, a); added++ }
  const all = [...have.values()].sort((x, y) => y.finishedAt - x.finishedAt).slice(0, 1000)
  localStorage.setItem(K_ATT, JSON.stringify(all))
  return added
}
export function deleteAttempt(id: string) {
  localStorage.setItem(K_ATT, JSON.stringify(loadAttempts().filter((x) => x.id !== id)))
}
export function getAttempt(id: string): Attempt | undefined {
  return loadAttempts().find((a) => a.id === id)
}
export function loadProgress(): InProgress | null {
  try { return JSON.parse(localStorage.getItem(K_PROG) || 'null') } catch { return null }
}
export function saveProgress(p: InProgress) {
  localStorage.setItem(K_PROG, JSON.stringify(p))
}
export function clearProgress() {
  localStorage.removeItem(K_PROG)
}
export function seenIds(): Set<string> {
  const s = new Set<string>()
  for (const a of loadAttempts()) for (const sec of a.config.sections) for (const id of sec.ids) if (a.responses[id]?.sel != null) s.add(id)
  return s
}
