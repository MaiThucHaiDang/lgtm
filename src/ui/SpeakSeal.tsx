import { useState } from 'react'
import { play } from '../audio'
import { conceptById } from '../content/concepts'
import type { Level } from '../content/schema'
import { Rng } from '../engine/rng'
import { vivaCards } from '../engine/viva'
import { TuTin } from './art'
import { useStore } from './store'
import { Say } from './Words'

/** Đóng dấu bằng lời: vừa thắng xong thì nói một câu cho Tự Tin nghe. Tập nói mỗi ngày một ít, không phải vào phòng riêng. */
export function SpeakSeal({ level }: { level: Level }) {
  const { gain } = useStore()
  const [card] = useState(() => {
    const rng = new Rng(Math.floor(Math.random() * 2 ** 31))
    const own = vivaCards(level, conceptById, rng).filter((c) => c.id.startsWith('c:'))
    return own.length ? rng.pick(own) : null
  })
  const [step, setStep] = useState<'ask' | 'said'>('ask')
  if (!card) return null
  const title = conceptById.get(card.concept)!.title
  const done = () => { play('stamp'); setStep('said'); gain({ tally: { oral: 1 } }) }
  return (
    <section className={`seal seal-${step}`} aria-label="Nói thử một câu">
      <div className="seal-ask"><TuTin size={50} mood={step === 'said' ? 'happy' : 'think'} /><p><small>{step === 'ask' ? 'Tự Tin hỏi, bạn nói to 20 giây' : 'So với lời bạn vừa nói'}</small><b>«{title}» là gì, vì sao cần, test nào bắt được lỗi?</b></p></div>
      {step === 'ask' ? <button type="button" className="ghost" onClick={done}>Nói xong rồi, cho xem đáp án</button> : (
        <dl><div><dt>Làm gì</dt><dd><Say>{card.what}</Say></dd></div><div><dt>Vì sao</dt><dd><Say>{card.why}</Say></dd></div><div><dt>Test nào bắt</dt><dd><Say>{card.test}</Say></dd></div><i className="slip-mark mark-lgtm" aria-hidden>LGTM</i></dl>
      )}
    </section>
  )
}
