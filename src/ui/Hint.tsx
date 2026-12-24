import { useState } from 'react'
import { play } from '../audio'
import { conceptById } from '../content/concepts'
import type { Question } from '../content/schema'
import type { HintLevel } from '../engine/battle'
import type { Save } from '../save'
import { TuTin } from './art'
import { ConceptCard } from './ConceptCard'
import { highlight } from './Code'
import { Say, useWords } from './Words'
import { termsIn } from '../content/glossary'

function Solution({ q }: { q: Question }) {
  switch (q.kind) {
    case 'parry':
    case 'trace':
      return <p className="solution"><b>{q.answer}</b></p>
    case 'spot':
      return <p className="solution"><b>Dòng {q.answerLines.join(', ')}</b><code>{highlight(q.fix)}</code></p>
    case 'forge':
      return <p className="solution">{q.accepts[0]!.map((t) => <code key={t}>{highlight(t)}</code>)}</p>
    case 'order':
      return <ol className="solution">{q.validOrders[0]!.map((id) => <li key={id}><code>{highlight(q.items.find((i) => i.id === id)!.code)}</code></li>)}</ol>
    case 'oral':
      return <ul className="solution"><li>{q.parts.what.ok}</li><li>{q.parts.why.ok}</li><li>{q.parts.test.ok}</li></ul>
  }
}

/** Ba mức gợi ý. Mở ra thì đồng hồ dừng; mức sâu hơn thì đòn yếu hơn. */
/** Từ khó nằm trong đề và trong code của câu này. Code không bấm được nên gom ra đây. */
function questionTerms(q: Question) {
  const code = q.kind === 'forge' ? q.template : q.kind === 'order' ? q.items.map((i) => i.code) : q.kind === 'oral' ? [q.line] : (q.code ?? [])
  const all = [q.prompt, ...code, ...('options' in q ? q.options : [])].flatMap(termsIn)
  return [...new Set(all)].slice(0, 8)
}

export function Hint({ q, gentle, used, cards, onUse, onClose }: { q: Question; gentle: boolean; used: HintLevel; cards: Save['cards']; onUse: (level: 1 | 2 | 3) => void; onClose: () => void }) {
  const { show } = useWords()
  const terms = questionTerms(q)
  const [level, setLevel] = useState<1 | 2 | 3>(used === 0 ? 1 : used)
  const go = (l: 2 | 3) => {
    play('hint')
    setLevel(l)
    onUse(l)
  }
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Gợi ý" onClick={(e) => e.stopPropagation()}>
        <header><TuTin mood="think" size={52} /><div><h2>Gợi ý</h2><small>Đồng hồ đang dừng, cứ đọc thong thả</small></div></header>
        <div className="sheet-body">
          {q.plain && <p className="plain"><b>Nói dễ hiểu</b><span>{q.plain}</span></p>}
          <p className="nudge"><Say>{q.hint}</Say></p>
          {terms.length > 0 && <div className="terms"><small>Từ trong câu này, chạm để xem nghĩa</small><div>{terms.map((t) => <button key={t.word} type="button" className="token" onClick={() => show(t)}>{t.word}</button>)}</div></div>}
          {level >= 3 && <><h3>Lời giải</h3><Solution q={q} /><p><Say>{q.explain}</Say></p></>}
          {level >= 2 && q.needs.map((id) => <ConceptCard key={id} concept={conceptById.get(id)!} card={cards[id]} />)}
        </div>
        <footer>
          {level === 1 && <button type="button" className="ghost" onClick={() => go(2)}>Ôn lại thẻ{!gentle && <small>mất chí mạng ở câu này</small>}</button>}
          {level === 2 && <button type="button" className="ghost" onClick={() => go(3)}>Xem lời giải<small>{gentle ? 'xem xong nhớ chọn thử nha' : 'đòn không gây sát thương'}</small></button>}
          <button type="button" className="go" onClick={onClose} autoFocus>Quay lại đánh</button>
        </footer>
      </div>
    </div>
  )
}
