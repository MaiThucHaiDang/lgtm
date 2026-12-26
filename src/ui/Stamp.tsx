import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { play } from '../audio'
import type { Question } from '../content/schema'
import type { BattleState } from '../engine/battle'
import type { Card } from '../engine/srs'
import { CHANGES, LGTM } from '../engine/stamp'
import { conceptById } from '../content/concepts'
import { TuTin } from './art'
import { Code, highlight } from './Code'
import { ConceptCard } from './ConceptCard'
import { Say } from './Words'

const BULB = 'M9 18H15M10 21H14M12 3A6 6 0 0 0 8.5 14C9.3 14.7 9 15.5 9 16H15C15 15.5 14.7 14.7 15.5 14A6 6 0 0 0 12 3Z'
export const HintButton = ({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) => <button type="button" className="hint-btn" disabled={disabled} onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden><path d={BULB} /></svg>Gợi ý</button>
/** Kéo quá chừng này thì tờ phiếu được đóng dấu luôn. */
const SWIPE = 90

/** Đóng Dấu: Tự Tin nộp bài, kéo sang phải là LGTM, sang trái là Đòi sửa. Phím mũi tên cũng được. */
export function StampPanel({ s, body, onThrow, onNext, onHint, bar, friends }: { friends: ReactNode; s: BattleState; body: RefObject<HTMLDivElement | null>; onThrow: (bin: number) => void; onNext: () => void; onHint: () => void; bar: ReactNode }) {
  const v = s.volley!
  const { q, claim } = v.slips![v.at]!
  const card = v.cards[v.at]!
  const done = v.picked.length > v.at
  const mine = v.picked[v.at] ?? null
  const ok = mine === card.bin
  const [drag, setDrag] = useState(0)
  const from = useRef<{ x: number; y: number; go: boolean } | null>(null)
  const give = (bin: number) => { from.current = null; setDrag(0); play('stamp'); onThrow(bin) }
  const send = useRef(give)
  useEffect(() => { send.current = give })
  useEffect(() => {
    if (done) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'ArrowRight' || e.key === '2') send.current(LGTM)
      if (e.key === 'ArrowLeft' || e.key === '1') send.current(CHANGES)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done])
  // Lời giải hiện dưới tờ phiếu: phiếu dài thì tự cuộn tới cho thấy.
  useEffect(() => { if (done) body.current?.scrollTo({ top: 9999, behavior: 'smooth' }) }, [done, body])
  const move = (e: PointerEvent) => {
    const f = from.current
    if (!f || done) return
    const dx = e.clientX - f.x
    // Vuốt dọc là cuộn, chỉ khi đi ngang rõ ràng mới tính là kéo phiếu.
    if (!f.go && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - f.y) * 1.3) { f.go = true; e.currentTarget.setPointerCapture(e.pointerId) }
    if (f.go) setDrag(dx)
  }
  const drop = () => {
    const go = from.current?.go
    from.current = null
    if (go && Math.abs(drag) > SWIPE && !done) give(drag > 0 ? LGTM : CHANGES)
    else setDrag(0)
  }
  const lean = Math.max(-1, Math.min(1, drag / SWIPE))
  return (
    <div className="volley stamp">
      {bar}
      <header>
        <p className="counter-tag">{v.trick.name}</p>
        <p className="volley-dots" role="img" aria-label={`Phiếu ${v.at + 1} trên ${v.cards.length}`}>{v.cards.map((c, i) => <i key={v.slips![i]!.q.id} className={i >= v.picked.length ? (i === v.at ? 'now' : '') : v.picked[i] === c.bin ? 'ok' : 'no'} />)}</p>
        <HintButton onClick={onHint} disabled={done} />
      </header>
      <div className="panel-body" ref={body} key={v.at}>
        <article className={`slip ${done ? 'slip-done' : ''} ${drag !== 0 ? 'slip-drag' : ''}`} style={{ '--dx': `${drag}px`, '--lean': lean } as React.CSSProperties}
          onPointerDown={(e) => { if (!done) from.current = { x: e.clientX, y: e.clientY, go: false } }} onPointerMove={move} onPointerUp={drop} onPointerCancel={() => { from.current = null; setDrag(0) }}>
          <p className="slip-ask"><Say>{q.prompt}</Say></p>
          {q.code && <Code lines={q.code} />}
          <p className="slip-claim"><TuTin size={40} mood={!done ? 'happy' : card.bin === LGTM ? 'happy' : 'shock'} /><span><small>{q.kind === 'trace' ? 'Tự Tin đoán' : 'Tự Tin trả lời'}</small>{q.kind === 'trace' || /[=(){}`;]|=>|^['"]/.test(claim) ? <code>{highlight(claim)}</code> : <b>{claim}</b>}</span></p>
          {mine !== null && <i className={`slip-mark ${mine === LGTM ? 'mark-lgtm' : 'mark-no'}`} aria-hidden>{mine === LGTM ? 'LGTM' : 'ĐÒI SỬA'}</i>}
          {!done && lean !== 0 && <i className={`slip-ghost ${lean > 0 ? 'mark-lgtm' : 'mark-no'}`} style={{ opacity: Math.abs(lean) }} aria-hidden>{lean > 0 ? 'LGTM' : 'ĐÒI SỬA'}</i>}
        </article>
        {done ? <p className={`volley-why ${ok ? 'counter-won' : ''}`} aria-live="polite"><b>{mine === null ? 'Chậm mất rồi.' : ok ? (card.bin === LGTM ? 'Duyệt chuẩn!' : 'Bắt được lỗi!') : card.bin === LGTM ? 'Oan rồi, bài này đúng.' : 'Lọt mất! Bài này sai.'}</b> <Say>{card.why}</Say>{card.bin === CHANGES && <> Đúng phải là: <b>{q.answer}</b>.</>}</p> : <p className="stamp-tip">Đọc kỹ rồi hãy đóng dấu. Kéo tờ phiếu hoặc bấm nút.</p>}
        {!done && friends}
      </div>
      <footer>
        {done ? <button type="button" className="go" autoFocus onClick={onNext}>{v.at + 1 < v.cards.length ? 'Phiếu tiếp' : 'Đánh tiếp'}</button> : (
          <div className="bins stamp-bins">
            <button type="button" className="stamp-no" onClick={() => give(CHANGES)}><kbd>←</kbd>Đòi sửa</button>
            <button type="button" className="stamp-yes" onClick={() => give(LGTM)}>LGTM<kbd>→</kbd></button>
          </div>
        )}
      </footer>
    </div>
  )
}

/** Gợi ý trong lúc boss tung chiêu: đồng hồ dừng, đọc lại thẻ khái niệm rồi quay lại. */
export function Peek({ slip, task, teaches, cards, onClose }: { slip: Question | null; task: string; teaches: readonly string[]; cards: Readonly<Record<string, Card>>; onClose: () => void }) {
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Gợi ý" onClick={(e) => e.stopPropagation()}>
        <header><TuTin mood="think" size={52} /><div><h2>Gợi ý</h2><small>Đồng hồ đang dừng, cứ đọc thong thả</small></div></header>
        <div className="sheet-body">
          {slip?.plain && <p className="plain"><b>Nói dễ hiểu</b><span>{slip.plain}</span></p>}
          <p className="nudge"><Say>{slip ? slip.hint : task}</Say></p>
          {(slip ? slip.needs : teaches).flatMap((id) => conceptById.get(id) ?? []).map((c) => <ConceptCard key={c.id} concept={c} card={cards[c.id]} />)}
        </div>
        <footer><button type="button" className="go" autoFocus onClick={onClose}>Quay lại đánh</button></footer>
      </div>
    </div>
  )
}
