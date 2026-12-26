import { useEffect, type ReactNode } from 'react'
import type { BattleState } from '../engine/battle'
import { highlight } from './Code'
import { HintButton } from './Stamp'
import { Say } from './Words'

/** Chiêu riêng của boss: gói bay tới, ném vào đúng rổ. Phím số cũng được. */
export function VolleyPanel({ s, onThrow, onNext, onHint, bar, friends }: { s: BattleState; onThrow: (bin: number) => void; onNext: () => void; onHint: () => void; bar: ReactNode; friends: ReactNode }) {
  const v = s.volley!
  const card = v.cards[v.at]!
  const done = v.picked.length > v.at
  const mine = v.picked[v.at]
  useEffect(() => {
    if (done) return
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1
      if (i >= 0 && i < v.trick.bins.length && !e.ctrlKey && !e.metaKey && !e.altKey) onThrow(i)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, onThrow, v.trick.bins.length])
  return (
    <>
      {bar}
      <div className="panel-body volley">
        <header><p className="counter-tag">{v.trick.apart ? '' : 'Chiêu riêng: '}{v.trick.name}</p><p className="volley-dots" role="img" aria-label={`Gói ${v.at + 1} trên ${v.cards.length}`}>{v.cards.map((c, i) => <i key={c.text} className={i >= v.picked.length ? (i === v.at ? 'now' : '') : v.picked[i] === c.bin ? 'ok' : 'no'} />)}</p><HintButton onClick={onHint} disabled={done} /></header>
        <p className="prompt">{v.trick.task}</p>
        <div className={`packet ${done ? (mine === card.bin ? 'packet-ok' : 'packet-no') : ''}`} key={v.at} style={{ '--to': `${((mine ?? 0) - (v.trick.bins.length - 1) / 2) * 34}%` } as React.CSSProperties}>
          <i aria-hidden />
          {card.code ? <code>{highlight(card.text)}</code> : <span>{card.text}</span>}
        </div>
        {done && v.trick.apart && v.at === v.cards.length - 1 && <p className="twin-apart"><b>Nhớ nhé</b> <Say>{v.trick.apart}</Say></p>}
        {done ? <p className={`volley-why ${mine === card.bin ? 'counter-won' : ''}`} aria-live="polite"><b>{mine === card.bin ? 'Trúng rổ!' : mine === null ? 'Chậm mất rồi.' : 'Nhầm rổ.'}</b> <Say>{card.why}</Say></p> : friends}
        <div className="bins" style={{ gridTemplateColumns: `repeat(${v.trick.bins.length}, 1fr)` }}>
          {v.trick.bins.map((b, i) => <button key={b} type="button" disabled={done} className={done ? (i === card.bin ? 'counter-right' : i === mine ? 'counter-wrong' : 'counter-dim') : ''} onClick={() => onThrow(i)}><kbd>{i + 1}</kbd>{b}</button>)}
        </div>
        <button type="button" className="go" style={{ visibility: done ? 'visible' : 'hidden' }} onClick={onNext}>{v.at + 1 < v.cards.length ? 'Gói tiếp' : 'Đánh tiếp'}</button>
      </div>
    </>
  )
}
