import type { Marking, PaperMeta, Question, SectionDef, SubjectKey, TestConfig, SubjectMeta } from './types'
import { MARKING, OLD_T2, SUBJECT_SHORT, T1, T1_ORDER, T2_SECTIONS } from './schemes'

export function shuffle<T>(a: T[]): T[] {
  const r = a.slice()
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

export interface PracticeOpts {
  subject: SubjectKey
  topics: number[] // empty = all topics
  yearFrom: number
  yearTo: number
  tiers: (1 | 2)[]
  includeMemory: boolean
  minRepeat: number // 1 = any question, 2 = asked at least twice, 3 = at least three times
  verifiedOnly: boolean
  preferUnseen: boolean
  count: number
  minutes: number
  marking: Marking
  seen: Set<string>
}

export function poolFor(all: Question[], o: Pick<PracticeOpts, 'topics' | 'yearFrom' | 'yearTo' | 'tiers' | 'includeMemory' | 'minRepeat' | 'verifiedOnly'>): Question[] {
  const ts = new Set(o.topics)
  return all.filter(
    (q) =>
      q.u === 1 &&
      q.y >= o.yearFrom && q.y <= o.yearTo &&
      o.tiers.includes(q.t) &&
      (o.includeMemory || !q.m) &&
      (q.c ?? 1) >= o.minRepeat &&
      (!o.verifiedOnly || q.v > 0) &&
      (ts.size === 0 || ts.has(q.tp)),
  )
}

function pick(pool: Question[], n: number, seen?: Set<string>, preferUnseen = false): Question[] {
  let p = shuffle(pool)
  if (preferUnseen && seen) p = [...p.filter((q) => !seen.has(q.id)), ...p.filter((q) => seen.has(q.id))]
  return p.slice(0, n)
}

let counter = 0
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${counter++}`

export function buildPractice(all: Question[], sm: SubjectMeta, o: PracticeOpts): TestConfig | string {
  const pool = poolFor(all, o)
  if (pool.length === 0) return 'No questions match these filters. Widen the year range or choose more topics.'
  const qs = pick(pool, o.count, o.seen, o.preferUnseen)
  const tn = o.topics.length === 0 ? 'All topics' : o.topics.length === 1 ? sm.topics[o.topics[0]].name : `${o.topics.length} topics`
  const sec: SectionDef = { name: SUBJECT_SHORT[o.subject], subject: o.subject, ids: qs.map((q) => q.id) }
  return {
    id: uid('pr'),
    title: `${SUBJECT_SHORT[o.subject]}: ${tn}`,
    kind: 'practice',
    sections: [sec],
    totalMinutes: o.minutes,
    sequential: false,
    marking: o.marking,
    createdAt: Date.now(),
  }
}

export interface MockOpts { preferUnseen: boolean; seen: Set<string>; includeMemory: boolean; sectional?: boolean }

export function buildTier1(all: Record<SubjectKey, Question[]>, o: MockOpts): TestConfig | string {
  const sections: SectionDef[] = []
  for (const s of T1_ORDER) {
    const pool = all[s].filter((q) => q.u === 1 && q.v > 0 && (o.includeMemory || !q.m))
    if (pool.length < T1.perSection) return `Not enough ${s} questions.`
    sections.push({ name: SUBJECT_SHORT[s], subject: s, ids: pick(pool, T1.perSection, o.seen, o.preferUnseen).map((q) => q.id), minutes: o.sectional ? 15 : undefined })
  }
  return { id: uid('t1'), title: o.sectional ? 'SSC CGL Tier 1 Mock (15 min per section)' : 'SSC CGL Tier 1 Full Mock', kind: 'mock', sections, totalMinutes: T1.minutes, sequential: !!o.sectional, marking: MARKING.tier1, createdAt: Date.now() }
}

export function buildTier2(all: Record<SubjectKey, Question[]>, o: MockOpts): TestConfig | string {
  const sections: SectionDef[] = []
  const bySubject: SectionDef[] = []
  for (const sec of T2_SECTIONS) {
    for (const part of sec.parts) {
      const pool = all[part.subject].filter((q) => q.u === 1 && q.v > 0 && (o.includeMemory || !q.m))
      const n = Math.min(part.n, pool.length)
      bySubject.push({ name: SUBJECT_SHORT[part.subject], subject: part.subject, ids: pick(pool, n, o.seen, o.preferUnseen).map((q) => q.id) })
    }
  }
  // one timed section per official section; a section holds the questions of its modules in order
  let k = 0
  for (const sec of T2_SECTIONS) {
    const mods = bySubject.slice(k, k + sec.parts.length)
    k += sec.parts.length
    sections.push({ name: sec.name, subject: mods[0].subject, ids: mods.flatMap((m) => m.ids), minutes: sec.minutes })
  }
  return { id: uid('t2'), title: 'SSC CGL Tier 2 (Paper I) Full Mock', kind: 'mock', sections, totalMinutes: 135, sequential: true, marking: MARKING.tier2, createdAt: Date.now() }
}

export function buildPaper(all: Record<SubjectKey, Question[]>, p: PaperMeta): TestConfig | string {
  const keys: SubjectKey[] = p.tier === 1 ? T1_ORDER : ['maths', 'reasoning', 'english', 'gs', 'computer']
  const secs: SectionDef[] = []
  for (const s of keys) {
    const qs = all[s].filter((q) => q.p === p.id).sort((a, b) => a.k - b.k)
    if (qs.length) secs.push({ name: SUBJECT_SHORT[s], subject: s, ids: qs.map((q) => q.id) })
  }
  if (!secs.length) return 'No questions were extracted for this paper.'
  const total = secs.reduce((a, s) => a + s.ids.length, 0)
  const title = `${p.year} Tier ${p.tier}: ${p.label}`
  if (p.tier === 1) {
    return { id: uid('pp'), title, kind: 'paper', sections: secs, totalMinutes: Math.max(10, Math.round((total / 100) * T1.minutes)), sequential: false, marking: MARKING.tier1, createdAt: Date.now() }
  }
  if (p.year >= 2022) {
    // new Tier 2 pattern: the same three timed sections as the official paper, scaled to the number of questions available
    const out: SectionDef[] = []
    for (const sec of T2_SECTIONS) {
      const ids: string[] = []
      for (const part of sec.parts) ids.push(...(secs.find((s) => s.subject === part.subject)?.ids ?? []))
      const want = sec.parts.reduce((a, x) => a + x.n, 0)
      if (ids.length) out.push({ name: sec.name, subject: secs.find((s) => ids.includes(s.ids[0]))?.subject ?? 'maths', ids, minutes: Math.max(5, Math.round((sec.minutes * ids.length) / want)) })
    }
    return { id: uid('pp'), title, kind: 'paper', sections: out, totalMinutes: out.reduce((a, s) => a + (s.minutes ?? 0), 0), sequential: true, marking: MARKING.tier2, createdAt: Date.now() }
  }
  // old Tier 2 (2017 to 2021): separate papers, about 1.2 minutes per Quant question and 0.6 per English question
  const perQ: Partial<Record<SubjectKey, number>> = { maths: 1.2, english: 0.6, gs: 0.6, reasoning: 1, computer: 1 }
  const minutes = Math.max(10, Math.round(secs.reduce((a, s) => a + s.ids.length * (perQ[s.subject] ?? 1), 0)))
  return { id: uid('pp'), title, kind: 'paper', sections: secs, totalMinutes: minutes, sequential: false, marking: MARKING.tier2, markingBySubject: OLD_T2, createdAt: Date.now() }
}

// ---------- fixed practice sets ----------
function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function setKeyOf(o: Pick<PracticeOpts, 'subject' | 'topics' | 'yearFrom' | 'yearTo' | 'tiers' | 'includeMemory' | 'minRepeat' | 'verifiedOnly' | 'count'>): string {
  return [o.subject, [...o.topics].sort((a, b) => a - b).join(','), `${o.yearFrom}-${o.yearTo}`, o.tiers.join(''), o.includeMemory ? 'm' : '-', o.minRepeat, o.verifiedOnly ? 'v' : '-', o.count].join('|')
}

/** Split the filtered pool into fixed sets. The order is shuffled with a seed derived from the filters, so the same filters always give the same sets. A short remainder joins the last set. */
export function makeSets(pool: Question[], size: number, key: string): Question[][] {
  const rand = rng(hash(key))
  const arr = pool.slice().sort((a, b) => a.id.localeCompare(b.id))
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  const sets: Question[][] = []
  for (let i = 0; i < arr.length; i += size) sets.push(arr.slice(i, i + size))
  if (sets.length > 1 && sets[sets.length - 1].length < Math.ceil(size / 2)) {
    const tail = sets.pop()!
    sets[sets.length - 1].push(...tail)
  }
  return sets
}

export function buildSet(sm: SubjectMeta, o: PracticeOpts, qs: Question[], index: number, total: number, key: string): TestConfig {
  const tn = o.topics.length === 0 ? 'All topics' : o.topics.length === 1 ? sm.topics[o.topics[0]].name : `${o.topics.length} topics`
  const minutes = Math.max(1, Math.round((o.minutes * qs.length) / o.count))
  return {
    id: uid('set'),
    title: `${SUBJECT_SHORT[o.subject]}: ${tn} · Set ${index + 1} of ${total}`,
    kind: 'practice',
    sections: [{ name: SUBJECT_SHORT[o.subject], subject: o.subject, ids: qs.map((q) => q.id) }],
    totalMinutes: minutes,
    sequential: false,
    marking: o.marking,
    createdAt: Date.now(),
    setKey: `${key}#${index}`,
    setLabel: `Set ${index + 1}`,
  }
}

// ---------- tests built from a list of questions (mistakes, bookmarks, weak topics) ----------
export function buildFromQuestions(title: string, qs: Question[], marking: Marking = MARKING.tier1, minutesPerQ = 1): TestConfig | string {
  if (qs.length === 0) return 'There are no questions to practise yet.'
  const order: SubjectKey[] = ['maths', 'reasoning', 'english', 'gs', 'computer']
  const sections: SectionDef[] = []
  for (const s of order) {
    const ids = qs.filter((q) => q.sub === s).map((q) => q.id)
    if (ids.length) sections.push({ name: SUBJECT_SHORT[s], subject: s, ids })
  }
  return {
    id: uid('mx'), title, kind: 'practice', sections, totalMinutes: Math.max(5, Math.round(qs.length * minutesPerQ)),
    sequential: false, marking, createdAt: Date.now(),
  }
}

export function sampleWeak(all: Record<SubjectKey, Question[]>, weak: { subject: SubjectKey; topic: number }[], total: number, seen: Set<string>): Question[] {
  const per = Math.max(1, Math.ceil(total / Math.max(1, weak.length)))
  const out: Question[] = []
  for (const w of weak) {
    const pool = all[w.subject].filter((q) => q.u === 1 && q.tp === w.topic)
    out.push(...pick(pool, per, seen, true))
  }
  return shuffle(out).slice(0, total)
}
