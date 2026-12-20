import type { InProgress, TestConfig } from './types'
import { saveProgress } from './storage'
import { enterFullscreen } from './fullscreen'

export function startTest(config: TestConfig): InProgress {
  const secLeft = config.sequential ? config.sections.map((s) => Math.round((s.minutes ?? 0) * 60)) : [Math.round(config.totalMinutes * 60)]
  const first = config.sections[0].ids[0]
  const p: InProgress = {
    config,
    responses: { [first]: { sel: null, mark: false, visited: true, time: 0 } },
    secLeft,
    secIdx: 0,
    qIdx: 0,
    submittedSections: [],
    startedAt: Date.now(),
    updatedAt: Date.now(),
  }
  saveProgress(p)
  void enterFullscreen() // called from the Start click, so the browser allows it
  return p
}
