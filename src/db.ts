import Dexie, { type Table } from 'dexie';
import type { Attempt, InProgress } from './types';
import type { LastPractice } from './storage';

export interface KVRow {
  key: string;
  value: string;
}

export class SscDb extends Dexie {
  attempts!: Table<Attempt, string>;
  kv!: Table<KVRow, string>;

  constructor() {
    super('ssc-practice');
    this.version(1).stores({
      attempts: 'id, finishedAt',
      kv: 'key',
    });
  }
}

export const db = new SscDb();

// ── KV helpers ──────────────────────────────────────────────────────────────
export async function kvGet<T>(key: string): Promise<T | null> {
  const row = await db.kv.get(key);
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value: JSON.stringify(value) });
}

export async function kvDel(key: string): Promise<void> {
  await db.kv.delete(key);
}

// ── One-time migration from localStorage ────────────────────────────────────
const MIGRATED_FLAG = 'sscp.idb.migrated';

export async function migrateFromLocalStorage(): Promise<void> {
  if (localStorage.getItem(MIGRATED_FLAG)) return;

  // Attempts
  const raw = localStorage.getItem('sscp.attempts.v1');
  if (raw) {
    try {
      const attempts: Attempt[] = JSON.parse(raw);
      if (attempts.length) await db.attempts.bulkPut(attempts);
    } catch {
      /* ignore parse errors */
    }
  }

  // Progress
  const prog = localStorage.getItem('sscp.progress.v1');
  if (prog) await db.kv.put({ key: 'progress', value: prog });

  // Last practice
  const lp = localStorage.getItem('sscp.lastpractice.v1');
  if (lp) await db.kv.put({ key: 'lastpractice', value: lp });

  localStorage.setItem(MIGRATED_FLAG, '1');
}

// ── Seed the in-memory cache (called once at app start) ──────────────────────
export async function seedCache(): Promise<{
  attempts: Attempt[];
  progress: InProgress | null;
  lastPractice: LastPractice | null;
}> {
  await migrateFromLocalStorage();
  const [attempts, progress, lastPractice] = await Promise.all([
    db.attempts.orderBy('finishedAt').reverse().toArray(),
    kvGet<InProgress>('progress'),
    kvGet<LastPractice>('lastpractice'),
  ]);
  return { attempts, progress, lastPractice };
}
