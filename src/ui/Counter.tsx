import { useEffect, type ReactNode } from 'react'
import type { BattleState } from '../engine/battle'
import { Say } from './Words'

/** Phản Đòn: boss cãi "thế sao không phải X?", chọn lời bẻ đúng thì đóng dấu vào mặt nó. */
export function CounterPanel({ s, onPick, onNext, bar, friends }: { friends: ReactNode; s: BattleState; onPick: (o: string) => void; onNext: () => void; bar: ReactNode }) {
  const c = s.counter!
  const q = s.current!.q
  const mine = q.kind === 'parry' || q.kind === 'trace' ? q.answer : ''
  const won = c.picked === c.answer
  useEffect(() => {
    if (c.done) return
    const onKey = (e: KeyboardEvent) => {
      const o = c.options[Number(e.key) - 1]
      if (o && !e.ctrlKey && !e.metaKey && !e.altKey) onPick(o)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [c, onPick])
  return (
    <>
      {bar}
      <div className="panel-body counter">
        <p className="counter-tag">Boss cãi lại!</p>
        <p className="counter-was"><Say>{q.prompt}</Say> <b>{mine}</b></p>
        <blockquote>“Ờ thì đúng. Nhưng <b>sao không phải «{c.claim}»?</b>”</blockquote>
        {friends}
        <div className="choices">
          {c.options.map((o, i) => (
            <button key={o} type="button" disabled={c.done} className={`choice ${c.done ? (o === c.answer ? 'counter-right' : o === c.picked ? 'counter-wrong' : 'counter-dim') : ''}`} onClick={() => onPick(o)}><kbd>{i + 1}</kbd><span>{o}</span></button>
          ))}
        </div>
        {c.done ? (
          <>
            <p className={`counter-end ${won ? 'counter-won' : ''}`}>{won ? 'Bẻ trúng! Boss cứng họng, thêm sát thương.' : 'Không sao, cãi hụt thì không mất gì. Lời xanh mới là lời bẻ đúng.'}</p>
            <button type="button" className="go" autoFocus onClick={onNext}>Đánh tiếp</button>
          </>
        ) : <p className="counter-tip">Bẻ đúng thì được thêm sát thương. Bẻ sai không mất tim.</p>}
      </div>
    </>
  )
}
