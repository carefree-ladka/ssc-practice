/**
 * storage.ts
 *
 * All persistent data lives in IndexedDB via Dexie (db.ts).
 * This module keeps an in-memory cache so every existing synchronous
 * read (loadAttempts, loadProgress, etc.) keeps working without change.
 * Writes are fire-and-forget async against Dexie.
 *
 * Call `initStorage()` once at app start (main.tsx) and await it before
 * rendering — that hydrates the cache from IndexedDB.
 */

import { db, kvDel, kvSet, seedCache } from './db'
import type { Attempt, InProgress } from './types'
import { importExtras } from './store'

// ── Types ────────────────────────────────────────────────────────────────────

export interface LastPractice {
  subject: string
  topics: number[]
  topicNames: string[]
  savedAt: number
}

// ── In-memory cache ──────────────────────────────────────────────────────────

let _attempts: Attempt[] = []
let _progress: InProgress | null = null
let _lastPractice: LastPractice | null = null
let _ready = false

export async function initStorage(): Promise<void> {
  if (_ready) return
  const seed = await seedCache()
  _attempts = seed.attempts
  _progress = seed.progress
  _lastPractice = seed.lastPractice
  _ready = true
}

// ── Attempts ─────────────────────────────────────────────────────────────────

export function loadAttempts(): Attempt[] {
  return _attempts
}

export function saveAttempt(a: Attempt): void {
  _attempts = [a, ..._attempts.filter((x) => x.id !== a.id)].slice(0, 1000)
  void db.attempts.put(a)
}

export function deleteAttempt(id: string): void {
  _attempts = _attempts.filter((x) => x.id !== id)
  void db.attempts.delete(id)
}

export function deleteAttempts(pred: (a: Attempt) => boolean): void {
  const toDelete = _attempts.filter(pred).map((a) => a.id)
  _attempts = _attempts.filter((a) => !pred(a))
  void db.attempts.bulkDelete(toDelete)
}

export function getAttempt(id: string): Attempt | undefined {
  return _attempts.find((a) => a.id === id)
}

export function exportAttempts(): string {
  return JSON.stringify({ app: 'ssc-practice', version: 1, attempts: _attempts })
}

export async function importAttempts(text: string): Promise<number> {
  const d = JSON.parse(text)
  importExtras(Array.isArray(d) ? {} : d)
  const incoming: Attempt[] = Array.isArray(d) ? d : d.attempts
  if (!Array.isArray(incoming)) throw new Error('Not a backup file')

  const have = new Map(_attempts.map((a) => [a.id, a]))
  let added = 0
  for (const a of incoming) {
    if (a?.id && a.config && a.responses && !have.has(a.id)) {
      have.set(a.id, a)
      added++
    }
  }
  _attempts = [...have.values()].sort((x, y) => y.finishedAt - x.finishedAt).slice(0, 1000)
  await db.attempts.bulkPut(_attempts)
  return added
}

// ── In-progress test ─────────────────────────────────────────────────────────

export function loadProgress(): InProgress | null {
  return _progress
}

export function saveProgress(p: InProgress): void {
  _progress = p
  void kvSet('progress', p)
}

export function clearProgress(): void {
  _progress = null
  void kvDel('progress')
}

// ── Last practice selection ───────────────────────────────────────────────────

export function loadLastPractice(): LastPractice | null {
  return _lastPractice
}

export function saveLastPractice(p: LastPractice): void {
  _lastPractice = p
  void kvSet('lastpractice', p)
}

// ── Seen question IDs ─────────────────────────────────────────────────────────

export function seenIds(): Set<string> {
  const s = new Set<string>()
  for (const a of _attempts)
    for (const sec of a.config.sections)
      for (const id of sec.ids)
        if (a.responses[id]?.sel != null) s.add(id)
  return s
}
