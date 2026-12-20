import { useEffect, useState } from 'react'
import { ImageOff, RefreshCw } from 'lucide-react'
import { imgUrl } from '../data'
import type { Question } from '../types'

/** Question picture with a retry and a text fallback, so a failed image never shows as a broken icon. */
export default function QImage({ q }: { q: Question }) {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => { setState('loading'); setAttempt(0) }, [q.id])
  const src = imgUrl(q.img!) + (attempt ? `&r=${attempt}` : '')
  if (state === 'error') {
    return (
      <div className="qimg-fallback">
        <div className="row"><ImageOff size={16} /><b>The picture for this question could not be loaded.</b>
          <button className="link" onClick={() => { setAttempt((a) => a + 1); setState('loading') }}><RefreshCw size={13} /> Try again</button>
        </div>
        <p className="qtext">{q.q}</p>
        <p className="muted small">Text read from the paper; symbols or figures may be missing. Use Report if the question cannot be answered.</p>
      </div>
    )
  }
  return (
    <img key={src} className={`qimg ${state === 'loading' ? 'loading' : ''}`} src={src} alt={`Question ${q.n}`}
      onLoad={() => setState('ok')}
      onError={() => { if (attempt < 1) setAttempt(1); else setState('error') }} />
  )
}
