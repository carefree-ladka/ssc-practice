import { Binary, BookOpenText, Brain, Globe2, Sigma } from 'lucide-react'
import type { SubjectKey } from '../types'

const MAP = { maths: Sigma, reasoning: Brain, english: BookOpenText, gs: Globe2, computer: Binary }
export default function SubjectIcon({ s, size = 16, tile = false }: { s: SubjectKey; size?: number; tile?: boolean }) {
  const I = MAP[s]
  return tile ? <span className={`stile s-${s}`}><I size={size} /></span> : <I size={size} />
}
