export type SubjectKey = 'maths' | 'reasoning' | 'english' | 'gs' | 'computer'

export interface Question {
  id: string
  y: number // year
  t: 1 | 2 // tier
  p: number // paper id
  n: number // question number in the paper
  k: number // position of the question in the paper file
  v: number // independent checks that agree with the answer key (0 = key read once only)
  q: string
  o: string[]
  a: number // index of the correct option
  tp: number // topic index inside the subject
  u: 0 | 1 // 1 = latest occurrence of a question (used in practice sets)
  c?: number // times the question was asked
  ys?: number[] // years it was asked
  sh?: number
  img?: string
  m?: 1 // memory-based paper
  a0?: number // original answer when a local correction is applied
  sub?: SubjectKey
}

export interface TopicMeta { name: string; count: number }
export interface SubjectMeta { key: SubjectKey; name: string; topics: TopicMeta[]; count: number }
export interface PaperMeta { id: number; label: string; year: number; tier: 1 | 2; counts: Partial<Record<SubjectKey, number>>; total: number }
export interface Meta { version?: string; built?: string; subjects: SubjectMeta[]; papers: PaperMeta[] }

export interface Marking { correct: number; wrong: number; label: string }

export interface SectionDef {
  name: string
  subject: SubjectKey
  ids: string[]
  minutes?: number // sectional timer (sequential sections)
}

export interface TestConfig {
  id: string
  title: string
  kind: 'practice' | 'mock' | 'paper'
  sections: SectionDef[]
  totalMinutes: number // overall timer (ignored when sections are timed)
  sequential: boolean // sections run one after another with their own timers
  marking: Marking
  markingBySubject?: Partial<Record<SubjectKey, Marking>>
  createdAt: number
  setKey?: string // identifies a fixed practice set so its progress can be tracked
  setLabel?: string
}

export interface Response {
  sel: number | null
  mark: boolean
  visited: boolean
  time: number // seconds spent
}

export interface InProgress {
  config: TestConfig
  responses: Record<string, Response>
  secLeft: number[] // seconds left per section (sequential) or [total]
  secIdx: number
  qIdx: number // index inside the current section
  submittedSections: number[]
  startedAt: number
  updatedAt: number
  warnings?: number // times the test screen was left (tab switch, minimise, full screen exit)
}

export interface Attempt {
  id: string
  config: TestConfig
  responses: Record<string, Response>
  finishedAt: number
  durationSec: number
  score: number
  maxScore: number
  correct: number
  wrong: number
  skipped: number
  warnings?: number
}
