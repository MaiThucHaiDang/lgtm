import { useEffect, useState } from 'react'
import { play } from '../audio'
import { conceptById } from '../content/concepts'
import { items, type relics } from '../content/shop'
import { TIER_NAMES, type Medal } from '../save/medals'
import type { Got } from '../save/progress'
import type { Level } from '../content/schema'
import { AMBUSH_ID } from '../engine/ambush'
import type { BattleState, ItemId, LogEntry } from '../engine/battle'
import { accuracy, type Tally } from '../engine/economy'
import { Coin, Star } from './art'
import { ConceptCard } from './ConceptCard'
import { MedalPic } from './Medal'
import { Roll } from './Roll'
import { nextLevel } from './journey'
import { SpeakSeal } from './SpeakSeal'
import { useStore } from './store'

/** Chơi liền chừng này thì nhắc nghỉ mắt. */
const REST_AFTER = 45 * 60_000

export interface Reward {
  tally: Tally
  stars: number
  got: Got[]
  done: Got[]
  medals: Medal[]
  /** Màn này đã nhận thưởng từ trước. */
  again: boolean
  gift?: ItemId
  seconds: number
  log: LogEntry[]
  first: boolean
  /** Vừa xong phần học, chưa phải trận thật. */
  lesson: boolean
  hard: boolean
  relic?: (typeof relics)[number]
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

/** Chỉ ra điều còn thiếu để có sao tiếp theo. */
function nextStar(t: Tally): string | null {
  if (t.items) return 'Không xài đồ dùng để được 3 sao.'
  if (t.hearts < 3) return 'Giữ từ 3 tim để được 2 sao.'
  if (t.solutionsSeen > 0) return 'Không xem lời giải để được 3 sao.'
  return accuracy(t) < 0.9 ? 'Đúng từ 90% số câu để được 3 sao.' : null
}

export function Victory({ level, reward, onAgain, onFight, onLeave, onMedals, onNext }: { level: Level; reward: Reward; onAgain: () => void; onFight: () => void; onLeave: () => void; onMedals: () => void; onNext: (id: string) => void }) {
  const [shown, setShown] = useState(0)
  const { tally } = reward
  useEffect(() => {
    if (shown >= reward.stars) return
    const timer = window.setTimeout(() => {
      play('star', shown)
      setShown(shown + 1)
    }, shown === 0 ? 350 : 380)
    return () => window.clearTimeout(timer)
  }, [shown, reward.stars])
  const { save } = useStore()
  const next = level.id === AMBUSH_ID ? undefined : nextLevel(save)
  const [long] = useState(() => performance.now() > REST_AFTER)
  const tip = reward.lesson ? 'Đánh thật để lấy thêm 2 sao.' : nextStar(tally)
  return (
    <>
      <h1>{reward.lesson ? 'Bạn hiểu bài rồi!' : `Đã hạ ${level.title}${reward.hard ? ' ở chế độ Khó' : ''}`}</h1>
      <div className="stars" role="img" aria-label={`${reward.stars} sao`}>{[0, 1, 2].map((i) => <Star key={i} on={i < shown} />)}</div>
      <p className="moral">{level.victory}</p>
      <dl className="stats">
        <div><dt>Chính xác</dt><dd>{Math.round(accuracy(tally) * 100)}%</dd></div>
        <div><dt>Combo</dt><dd>{tally.maxCombo}</dd></div>
        <div><dt>{reward.lesson ? 'Số câu' : 'Chí mạng'}</dt><dd>{reward.lesson ? tally.answered : tally.crits}</dd></div>
        <div><dt>Thời gian</dt><dd>{clock(reward.seconds)}</dd></div>
      </dl>
      {reward.medals.length > 0 && (
        <section className="won-medals" aria-label="Huy chương mới">
          <ul>{reward.medals.toSorted((a, b) => Number(!!b.level) - Number(!!a.level)).map((m, i) => <li key={m.id} style={{ '--i': i } as React.CSSProperties}><MedalPic medal={m} /><span><small>Huy chương {TIER_NAMES[m.tier]}</small><b>{m.name}</b></span></li>)}</ul>
          <button type="button" className="ghost" onClick={onMedals}>Treo vào phòng</button>
        </section>
      )}
      <Chest reward={reward} />
      {tip && <p className="chest-tip">{tip}</p>}
      {reward.again && <p className="chest-tip">Màn này bạn nhận thưởng rồi. Đánh lại để lấy thêm sao và làm nhiệm vụ.</p>}
      {reward.relic && <p className="loot-relic"><svg viewBox="0 0 24 24" aria-hidden><path d={reward.relic.icon} /></svg><span><b>Di vật rơi ra: {reward.relic.name}</b>{reward.relic.does}</span></p>}
      {reward.first && (
        <section className="new-cards">
          <h2>Thẻ mới trong Codex</h2>
          {level.teaches.map((id) => <Learned key={id} id={id} />)}
        </section>
      )}
      {!reward.lesson && <SpeakSeal level={level} />}
      {long && <p className="chest-tip">Bạn học khá lâu rồi. Đứng dậy uống nước, nhìn ra xa một chút rồi học tiếp nha.</p>}
      <div className="row row-end">
        <button type="button" className="ghost" onClick={onLeave}>Về bản đồ</button>
        {reward.lesson ? <button type="button" className="go" onClick={onFight}>Đánh thật luôn</button>
          : next && next.id !== level.id ? <button type="button" className="go go-on" onClick={() => { play('swing'); onNext(next.id) }}><small>Màn tiếp</small>{next.title}</button>
          : <button type="button" className="go" onClick={onAgain}>Đánh lại</button>}
      </div>
      {!reward.lesson && next && next.id !== level.id && <button type="button" className="link" onClick={onAgain}>Đánh lại màn này</button>}
    </>
  )
}

/** Rương thưởng: nắp bật ra rồi từng món nhảy lên, nhiệm vụ vừa xong cũng nằm trong đó. */
function Chest({ reward }: { reward: Reward }) {
  const gift = items.find((x) => x.id === reward.gift)
  const all = [...reward.got, ...reward.done]
  const sum = all.reduce((n, g) => n + g.coins, 0)
  const [total, setTotal] = useState(0)
  useEffect(() => {
    if (sum === 0) return
    const timer = window.setTimeout(() => { play('coin'); setTotal(sum) }, 700)
    return () => window.clearTimeout(timer)
  }, [sum])
  if (all.length === 0 && !gift) return null
  return (
    <section className="prize" aria-label="Phần thưởng">
      <div className="prize-top">
        <svg viewBox="0 0 64 54" aria-hidden><path d="M6 26H58V50H6Z" fill="#a8622c" stroke="#ffc857" strokeWidth="3" /><path className="lid" d="M6 26V20C6 10 14 5 32 5S58 10 58 20V26Z" fill="#c67a38" stroke="#ffc857" strokeWidth="3" /><rect x="26" y="21" width="12" height="13" rx="2" fill="#ffc857" /></svg>
        {sum > 0 && <p><b>+<Roll value={total} /></b><Coin /></p>}
        {sum > 0 && <span className="prize-rain" aria-hidden>{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} style={{ '--i': i } as React.CSSProperties}><Coin /></i>)}</span>}
      </div>
      <ul>
        {all.map((g, i) => <li key={g.label} style={{ '--i': i } as React.CSSProperties}><Coin /><span>{g.label}</span><b>+{g.coins}</b></li>)}
        {gift && <li className="prize-gift" style={{ '--i': all.length } as React.CSSProperties}><svg viewBox="0 0 24 24" aria-hidden><path d={gift.icon} /></svg><span>Quà hạ boss</span><b>{gift.name}</b></li>}
      </ul>
    </section>
  )
}

function Learned({ id }: { id: string }) {
  const [open, setOpen] = useState(false)
  const { save } = useStore()
  return <ConceptCard concept={conceptById.get(id)!} card={save.cards[id]} open={open} onToggle={() => setOpen(!open)} />
}

export function Defeat({ level, reward, state, learned, onAgain, onLearn, onLeave }: { level: Level; reward: Reward; state: BattleState; learned: boolean; onAgain: () => void; onLearn: () => void; onLeave: () => void }) {
  const { save } = useStore()
  // Khái niệm vấp nhiều nhất trong trận: xem lại đúng một thẻ này là đáng nhất.
  const misses = new Map<string, number>()
  for (const e of reward.log) if (!e.correct) misses.set(e.concept, (misses.get(e.concept) ?? 0) + 1)
  const weakest = [...misses].sort((a, b) => b[1] - a[1])[0]?.[0]
  return (
    <>
      <h1>{state.stage === 'boss' ? `${level.title} thoát được rồi` : 'Lính chặn đường'}</h1>
      <p className="moral">{state.stage === 'boss' ? `Bạn đã tới pha ${state.index + 1}. Vào lại là gặp boss ngay, với câu hỏi khác.` : 'Vào lại, bạn sẽ gặp thẳng boss.'}</p>
      {weakest && <section className="new-cards"><h2>Chỗ vấp nhiều nhất</h2><ConceptCard concept={conceptById.get(weakest)!} card={save.cards[weakest]} /></section>}
      <div className="row row-end">
        {level.id !== AMBUSH_ID && <button type="button" className="ghost" onClick={onLearn}>{learned ? 'Ôn phần nối với code' : 'Học bằng truyện tranh'}</button>}
        <button type="button" className="go" onClick={onAgain}>Đánh lại boss</button>
      </div>
      <button type="button" className="link" onClick={onLeave}>Về bản đồ</button>
    </>
  )
}
