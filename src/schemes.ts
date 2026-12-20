import type { Marking, SubjectKey } from './types'

export const MARKING = {
  tier1: { correct: 2, wrong: 0.5, label: 'SSC Tier 1: +2, −0.5' } as Marking,
  tier2: { correct: 3, wrong: 1, label: 'SSC Tier 2 (Paper I): +3, −1' } as Marking,
  none: { correct: 1, wrong: 0, label: 'No negative marking: +1' } as Marking,
}

// Old pattern Tier 2 (2017 to 2021): Quant +2 −0.5, English +1 −0.25
export const OLD_T2: Partial<Record<SubjectKey, Marking>> = {
  maths: { correct: 2, wrong: 0.5, label: 'Old Tier 2 Quant: +2, −0.5' },
  english: { correct: 1, wrong: 0.25, label: 'Old Tier 2 English: +1, −0.25' },
  gs: { correct: 1, wrong: 0.25, label: 'Old Tier 2 GS: +1, −0.25' },
}

export const SUBJECT_SHORT: Record<SubjectKey, string> = {
  maths: 'Quantitative Aptitude',
  reasoning: 'Reasoning',
  english: 'English',
  gs: 'General Awareness',
  computer: 'Computer',
}

export const SUBJECT_ICON: Record<SubjectKey, string> = { maths: '∑', reasoning: '◈', english: 'Aa', gs: '🌐', computer: '⌨' }

// Official Tier 1: 100 questions, 60 minutes, 25 per section, order Reasoning, GA, Quant, English
export const T1_ORDER: SubjectKey[] = ['reasoning', 'gs', 'maths', 'english']
export const T1 = { perSection: 25, minutes: 60 }

// Official Tier 2 Paper I (since 2022): Section I Maths 30 + Reasoning 30 (60 min), Section II English 45 + GA 25 (60 min), Section III Computer 20 (15 min)
export const T2_SECTIONS: { name: string; parts: { subject: SubjectKey; n: number }[]; minutes: number }[] = [
  { name: 'Section I: Mathematical Abilities and Reasoning', parts: [{ subject: 'maths', n: 30 }, { subject: 'reasoning', n: 30 }], minutes: 60 },
  { name: 'Section II: English and General Awareness', parts: [{ subject: 'english', n: 45 }, { subject: 'gs', n: 25 }], minutes: 60 },
  { name: 'Section III: Computer Knowledge Module', parts: [{ subject: 'computer', n: 20 }], minutes: 15 },
]
