import type { Concept } from '../content/schema'
import type { Card } from '../engine/srs'
import { ConceptIcon } from './art'
import { Say } from './Words'

const TIERS = ['Chưa ôn', 'Mới gặp', 'Đang nhớ', 'Nhớ khá', 'Gần thuộc', 'Thuộc lòng']
const COLORS = ['#5B6790', '#6FA8FF', '#4FE3D0', '#3CF2B0', '#FFC857', '#FF7BD5']

export function ConceptCard({ concept, card, open = true, onToggle }: { concept: Concept; card?: Card; open?: boolean; onToggle?: () => void }) {
  const box = card?.box ?? 0
  const color = COLORS[box]!
  const head = (
    <>
      <ConceptIcon art={concept.art} color={color} size={48} />
      <span className="concept-name"><b>{concept.title}</b><small style={{ color }}>{TIERS[box]}</small></span>
    </>
  )
  return (
    <article className={`concept ${open ? 'concept-open' : ''}`} style={{ '--tier': color } as React.CSSProperties}>
      {onToggle ? <button type="button" className="concept-head" aria-expanded={open} onClick={onToggle}>{head}</button> : <div className="concept-head">{head}</div>}
      {open && (
        <dl>
          <dt className="like">Nói dễ hiểu</dt><dd className="like">{concept.like}</dd>
          <dt>Là gì</dt><dd><Say>{concept.what}</Say></dd>
          <dt>Vì sao</dt><dd><Say>{concept.why}</Say></dd>
          <dt>Dấu hiệu khi sai</dt><dd><Say>{concept.smell}</Say></dd>
          <dt>Test nào bắt</dt><dd><Say>{concept.test}</Say></dd>
        </dl>
      )}
    </article>
  )
}
