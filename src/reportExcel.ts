import * as XLSX from 'xlsx'
import { statusOf } from './scoring'
import { SUBJECT_SHORT } from './schemes'
import type { Attempt, Meta, Question } from './types'

export function downloadReport(att: Attempt, qs: Record<string, Question>, meta: Meta) {
  const date = new Date(att.finishedAt).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  })

  // ── Sheet 1: Wrong & Skipped items ─────────────────────────────────────────
  const rows: (string | number)[][] = []

  // Header
  rows.push([
    'Date / Test',
    'Subject',
    'Topic',
    'Year',
    'Status',
    'Conceptual Mistake',
    'Calculation Mistake',
    'Silly Mistake',
    'Time Management Mistake',
    'Question',
    'Your Answer',
    'Correct Answer',
    'Revision / Action Note',
  ])

  const allIds = att.config.sections.flatMap((s) => s.ids)
  let n = 0
  for (const id of allIds) {
    const q = qs[id]
    if (!q) continue
    const st = statusOf(q, att.responses[id])
    if (st === 'correct') continue // only wrong + skipped

    const topicName =
      meta.subjects.find((x) => x.key === q.sub)?.topics[q.tp]?.name ?? ''
    const yourAns =
      att.responses[id]?.sel != null
        ? q.o[att.responses[id].sel!] ?? ''
        : '(skipped)'
    const correctAns = q.o[q.a] ?? ''

    n++
    rows.push([
      `${date} · ${att.config.title}`,           // Date / Test
      SUBJECT_SHORT[q.sub!] ?? q.sub ?? '',       // Subject
      topicName,                                  // Topic
      q.y,                                        // Year
      st === 'wrong' ? 'Wrong' : 'Skipped',       // Status
      st === 'wrong' ? 'Yes' : '',                // Conceptual Mistake (pre-filled)
      '',                                         // Calculation Mistake
      '',                                         // Silly Mistake
      '',                                         // Time Management Mistake
      q.q,                                        // Question
      yourAns,                                    // Your Answer
      correctAns,                                 // Correct Answer
      'Revision',                                 // Revision / Action Note
    ])
  }

  if (n === 0) {
    // All correct — still generate but with a note row
    rows.push(['No wrong or skipped questions — perfect score!', ...Array(12).fill('')])
  }

  // ── Sheet 2: Summary ────────────────────────────────────────────────────────
  const summary: (string | number)[][] = [
    ['Test', att.config.title],
    ['Date', date],
    ['Score', `${Math.round(att.score * 100) / 100} / ${att.maxScore}`],
    ['Percentage', `${((att.score / att.maxScore) * 100).toFixed(1)}%`],
    ['Correct', att.correct],
    ['Wrong', att.wrong],
    ['Skipped', att.skipped],
    ['Duration', `${Math.floor(att.durationSec / 60)}m ${att.durationSec % 60}s`],
  ]

  // ── Build workbook ──────────────────────────────────────────────────────────
  const wb = XLSX.utils.book_new()

  const ws1 = XLSX.utils.aoa_to_sheet(rows)
  // Column widths
  ws1['!cols'] = [
    { wch: 30 }, // Date / Test
    { wch: 14 }, // Subject
    { wch: 28 }, // Topic
    { wch: 6  }, // Year
    { wch: 8  }, // Status
    { wch: 12 }, // Conceptual
    { wch: 12 }, // Calculation
    { wch: 10 }, // Silly
    { wch: 14 }, // Time Mgmt
    { wch: 60 }, // Question
    { wch: 24 }, // Your Answer
    { wch: 24 }, // Correct Answer
    { wch: 20 }, // Revision Note
  ]
  XLSX.utils.book_append_sheet(wb, ws1, 'Wrong & Skipped')

  const ws2 = XLSX.utils.aoa_to_sheet(summary)
  ws2['!cols'] = [{ wch: 16 }, { wch: 40 }]
  XLSX.utils.book_append_sheet(wb, ws2, 'Summary')

  // ── Download ────────────────────────────────────────────────────────────────
  const fileName = `SSC-Report-${att.config.title.replace(/[^a-zA-Z0-9]/g, '-').slice(0, 40)}-${date.replace(/ /g, '-')}.xlsx`
  XLSX.writeFile(wb, fileName)
}
