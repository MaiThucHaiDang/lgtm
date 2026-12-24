import { useEffect } from 'react'
import type { Overdrive as State } from '../engine/overdrive'
import { highlight } from './Code'

/** Ghép nhanh một dòng code: chạm các mảnh theo thứ tự, hoặc gõ thẳng bằng bàn phím. */
export function Overdrive({ od, onPick, onType, bar }: { od: State; onPick: (i: number) => void; onType: (char: string) => void; bar: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.length !== 1 || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      onType(e.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onType])
  return (
    <div className="overdrive">
      <h2>Overdrive</h2>
      <p>Ghép lại dòng code, càng nhanh càng tốt<span className="only-wide">, hoặc gõ thẳng bằng bàn phím</span></p>
      {bar}
      <div className="od-line"><code><span className="od-done">{highlight(od.line.slice(0, od.pos))}</span><span className="od-rest">{od.line.slice(od.pos)}</span></code></div>
      <div className="tokens" key={od.misses}>
        {od.chunks.map((c, i) => <button key={i} type="button" className="token token-gold" disabled={c.used} onClick={() => onPick(i)}><code>{c.text}</code></button>)}
      </div>
    </div>
  )
}
