import type { Question, Response, TestConfig, SubjectKey, Marking } from './types'

export type Status = 'correct' | 'wrong' | 'skipped'

export function markingFor(cfg: TestConfig, subject: SubjectKey): Marking {
  return cfg.markingBySubject?.[subject] ?? cfg.marking
}

export function statusOf(q: Question, r?: Response): Status {
  if (!r || r.sel === null || r.sel === undefined) return 'skipped'
  return r.sel === q.a ? 'correct' : 'wrong'
}

export interface Summary {
  correct: number
  wrong: number
  skipped: number
  total: number
  score: number
  maxScore: number
  accuracy: number // correct / attempted
  percentage: number // score / max
  time: number
}

export function summarize(cfg: TestConfig, qs: Record<string, Question>, res: Record<string, Response>, subjectFilter?: SubjectKey, ids?: string[]): Summary {
  let correct = 0, wrong = 0, skipped = 0, score = 0, maxScore = 0, time = 0
  const list = ids ?? cfg.sections.flatMap((s) => s.ids)
  for (const id of list) {
    const q = qs[id]
    if (!q) continue
    const sub = q.sub as SubjectKey
    if (subjectFilter && sub !== subjectFilter) continue
    const m = markingFor(cfg, sub)
    const st = statusOf(q, res[id])
    maxScore += m.correct
    time += res[id]?.time ?? 0
    if (st === 'correct') { correct++; score += m.correct }
    else if (st === 'wrong') { wrong++; score -= m.wrong }
    else skipped++
  }
  const attempted = correct + wrong
  return {
    correct, wrong, skipped, total: correct + wrong + skipped, score, maxScore,
    accuracy: attempted ? (correct / attempted) * 100 : 0,
    percentage: maxScore ? (score / maxScore) * 100 : 0,
    time,
  }
}

export function verdict(pct: number): { label: string; color: string; tip: string } {
  if (pct >= 80) return { label: 'Outstanding', color: '#4cc38a', tip: 'You are performing at a selection level. Keep the speed and revise the questions you got wrong.' }
  if (pct >= 60) return { label: 'Very good', color: '#4cc38a', tip: 'A strong score. Cut the wrong answers to push the net score higher.' }
  if (pct >= 40) return { label: 'Good', color: '#e3b341', tip: 'You are on track. Work on accuracy: unsure questions cost 0.5 mark each in Tier 1.' }
  if (pct >= 20) return { label: 'Average', color: '#e8995a', tip: 'Revise the weak topics shown below and attempt more topic-wise tests.' }
  return { label: 'Needs work', color: '#ef6b73', tip: 'Start with topic-wise practice, then come back to full mocks.' }
}

export function fmtTime(sec: number): string {
  sec = Math.max(0, Math.round(sec))
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60
  const mm = String(m).padStart(2, '0'), ss = String(s).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export function fmtScore(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '')
}
