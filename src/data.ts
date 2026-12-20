import type { Meta, Question, SubjectKey } from './types'

const BASE = import.meta.env.BASE_URL
let metaP: Promise<Meta> | null = null
let VERSION = ''
const withV = (u: string) => (VERSION ? `${u}${u.includes('?') ? '&' : '?'}v=${VERSION}` : u)
const subj: Partial<Record<SubjectKey, Promise<Question[]>>> = {}

export function loadMeta(): Promise<Meta> {
  // meta is never cached; its version tag keeps the question files and images in step with each other
  if (!metaP) metaP = fetch(`${BASE}data/meta.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()).then((m: Meta) => { VERSION = m.version ?? ''; return m })
  return metaP
}

export function loadSubject(k: SubjectKey): Promise<Question[]> {
  if (!subj[k]) {
    subj[k] = loadMeta().then(() => fetch(withV(`${BASE}data/${k}.json`)))
      .then((r) => r.json())
      .then((a: Question[]) => {
        const list = a.map((q) => ({ ...q, sub: k }))
        indexQuestions(list)
        return list
      })
  }
  return subj[k]!
}

export async function loadAll(): Promise<Record<SubjectKey, Question[]>> {
  const keys: SubjectKey[] = ['maths', 'reasoning', 'english', 'gs', 'computer']
  const arr = await Promise.all(keys.map(loadSubject))
  return Object.fromEntries(keys.map((k, i) => [k, arr[i]])) as Record<SubjectKey, Question[]>
}

export function imgUrl(path: string) {
  return withV(`${BASE}${path}`)
}

// ---------- local answer corrections (from reported questions) ----------
import { getFlags } from './store'
const byId = new Map<string, Question>()
export function indexQuestions(list: Question[]) {
  const fl = getFlags()
  for (const q of list) {
    byId.set(q.id, q)
    const f = fl[q.id]
    if (f && f.fix !== undefined && f.fix !== q.a) { q.a0 = q.a; q.a = f.fix }
  }
}
/** Apply or clear a correction on the loaded question objects. */
export function applyFix(id: string, fix: number | undefined) {
  const q = byId.get(id)
  if (!q) return
  if (q.a0 === undefined) q.a0 = q.a
  q.a = fix === undefined ? q.a0 : fix
  if (fix === undefined) q.a0 = undefined
}
