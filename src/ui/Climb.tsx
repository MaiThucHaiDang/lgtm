import { useCallback, useEffect, useRef, useState } from 'react'
import { play, playMusic, setIntensity } from '../audio'
import { catalog, worldById } from '../content'
import { conceptById } from '../content/concepts'
import type { Level } from '../content/schema'
import { MAX_HEARTS, type BattleState, type ItemId } from '../engine/battle'
import { boons, climbOrder, climbPace, COINS_PER_FLOOR, floorLevel, TALK_EVERY, type Boon } from '../engine/climb'
import { Rng } from '../engine/rng'
import { review } from '../engine/srs'
import { pickViva, vivaCards, type VivaCard } from '../engine/viva'
import { daysLeft } from '../save/calendar'
import { Coin, Heart, poster, TuTin } from './art'
import { BattleScreen, type Start } from './BattleScreen'
import { dayOf } from '../save/calendar'
import { Code } from './Code'
import { useStore } from './store'

type Room =
  | { name: 'loading' }
  | { name: 'fight'; level: Level; climb: NonNullable<Parameters<typeof BattleScreen>[0]['climb']> }
  | { name: 'gift'; picks: Boon[]; upcoming: Level }
  | { name: 'talk'; card: VivaCard; open: boolean }
  | { name: 'end' }

const START: Start = { mode: 'fight', at: 'boss' }

/** Leo Tháp Đêm: hết boss này tới boss khác, tim mang theo, mỗi tầng chọn một món quà. */
export function Climb({ onLeave }: { onLeave: () => void }) {
  const { save, gain } = useStore()
  const [rng] = useState(() => new Rng(Math.floor(Math.random() * 2 ** 31)))
  const [learned] = useState(() => catalog.filter((l) => save.levels[l.id]?.learned || save.levels[l.id]?.wins))
  const [before] = useState(() => save.climb)
  const [today] = useState(() => dayOf(new Date()))
  const order = useRef<Level[]>([])
  const run = useRef({ floor: 0, hearts: MAX_HEARTS, meter: 0, items: [] as ItemId[] })
  const [room, setRoom] = useState<Room>({ name: 'loading' })
  const [shown, setShown] = useState({ floor: 0, hearts: MAX_HEARTS })
  const [crash, setCrash] = useState<Error | null>(null)
  const [earned, setEarned] = useState(0)
  if (crash) throw crash

  const next = useCallback(() => {
    const r = run.current
    const floor = r.floor + 1
    r.floor = floor
    const base = order.current[(floor - 1) % order.current.length]!
    setRoom({
      name: 'fight', level: floorLevel(base, floor, rng),
      climb: {
        floor, hearts: r.hearts, meter: r.meter, items: r.items, pace: climbPace(floor),
        onDone(s: BattleState) {
          run.current = { floor, hearts: s.hearts, meter: s.meter, items: [...s.items] }
          setShown({ floor, hearts: s.hearts })
          if (s.status === 'won') {
            // Qua tầng nào ghi thưởng tầng đó: thoát giữa chừng vẫn giữ được công leo.
            const { got } = gain({ pays: [{ key: `floor:${floor}`, amount: COINS_PER_FLOOR, label: `Tầng ${floor}` }], change: (v) => ({ ...v, climb: { best: Math.max(v.climb?.best ?? 0, floor), day: today } }) })
            setEarned((n) => n + got.reduce((a, g) => a + g.coins, 0))
            play('star', Math.min(2, floor - 1))
            setRoom({ name: 'gift', picks: boons(s.hearts, MAX_HEARTS, rng), upcoming: order.current[floor % order.current.length]! })
          } else {
            run.current.floor = floor - 1
            playMusic('menu')
            setRoom({ name: 'end' })
          }
        },
      },
    })
  }, [rng, gain, today])

  // Nạp hết các màn đã học rồi mới xếp thứ tự boss.
  const begun = useRef(false)
  useEffect(() => {
    if (begun.current) return
    begun.current = true
    Promise.all(learned.map((l) => l.load())).then((levels) => {
      order.current = climbOrder(levels, save.cards, Date.now(), rng)
      next()
    }).catch(setCrash)
  }, [learned, next, rng, save.cards])

  const take = (b: Boon) => {
    play('coin')
    const r = run.current
    if (b.id === 'heart') r.hearts = Math.min(MAX_HEARTS, r.hearts + 1)
    else if (b.id === 'meter') r.meter = Math.min(100, r.meter + 50)
    else r.items = [...r.items, b.id]
    setShown({ floor: r.floor, hearts: r.hearts })
    if (r.floor % TALK_EVERY === 0) {
      const cards = order.current.flatMap((l) => vivaCards(l, conceptById, rng))
      setRoom({ name: 'talk', card: pickViva(cards, save.cards, Date.now(), 1, rng)[0]!, open: false })
    } else next()
  }
  const grade = (card: VivaCard, good: boolean) => {
    play(good ? 'parry' : 'tap')
    if (good) run.current.hearts = Math.min(MAX_HEARTS, run.current.hearts + 1)
    gain({ tally: { oral: 1, ...(good ? { good: 1 } : {}) }, change: (v) => ({ ...v, cards: { ...v.cards, [card.concept]: review(v.cards[card.concept], good, Date.now(), daysLeft(v.examDate, new Date())) } }) })
    next()
  }

  const floors = shown.floor - (room.name === 'end' ? 1 : 0)
  useEffect(() => { if (room.name === 'end') setIntensity(0) }, [room])

  if (room.name === 'loading') return <main className="codex climb"><p className="loading">Đang thắp đèn từng tầng…</p></main>
  if (room.name === 'fight') return <BattleScreen key={room.climb.floor} level={room.level} world={worldById(room.level.world)} start={START} climb={room.climb} onLeave={onLeave} onRetry={onLeave} />
  return (
    <main className="codex climb">
      {room.name !== 'end' && <header className="top"><button type="button" className="icon" aria-label="Thoát, giữ phần thưởng" onClick={onLeave}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button><h1>Leo Tháp Đêm</h1></header>}
      <section className="viva-card">
        <p className="climb-floor"><b>{floors}</b><span>tầng{before && before.best > 0 && <small>Kỷ lục {Math.max(before.best, floors)}</small>}</span></p>
        <p className="climb-hearts" role="img" aria-label={`Còn ${shown.hearts} tim`}>{Array.from({ length: MAX_HEARTS }, (_, i) => <Heart key={i} full={i < shown.hearts} />)}</p>
        {room.name === 'gift' && (
          <>
            <h2>Qua tầng! Chọn một món rồi lên tiếp</h2>
            <div className="climb-gifts">{room.picks.map((b) => <button key={b.id} type="button" onClick={() => take(b)}><b>{b.name}</b><span>{b.say}</span></button>)}</div>
            <p className="climb-next"><img src={poster(room.upcoming.boss.rig, worldById(room.upcoming.world).scene)} alt="" /><span><small>Tầng trên có tiếng động…</small><b>{room.upcoming.title}</b></span></p>
          </>
        )}
        {room.name === 'talk' && (
          <>
            <h2>Cửa Nói To</h2>
            <p className="viva-dim">Thầy đứng chắn cầu thang. Nói thành tiếng rồi tự chấm thật lòng.</p>
            <h3>{room.card.ask}</h3>
            {room.card.code.length > 0 && <Code lines={room.card.code} marks={room.card.point ? { [room.card.point]: 'right' } : {}} />}
            {!room.open ? <button type="button" className="go" onClick={() => { play('hint'); setRoom({ ...room, open: true }) }}>Nói xong, xem đáp án</button> : (
              <>
                <dl className="climb-answer"><dt>Làm gì</dt><dd>{room.card.what}</dd><dt>Vì sao</dt><dd>{room.card.why}</dd><dt>Test nào bắt</dt><dd>{room.card.test}</dd></dl>
                <div className="row row-end"><button type="button" className="ghost" onClick={() => grade(room.card, false)}>Chưa nói được</button><button type="button" className="go" onClick={() => grade(room.card, true)}>{shown.hearts < MAX_HEARTS ? 'Nói được, +1 tim' : 'Nói được'}</button></div>
              </>
            )}
          </>
        )}
        {room.name === 'end' && (
          <>
            <h2>{floors > (before?.best ?? 0) && floors > 0 ? 'Kỷ lục mới!' : floors === 0 ? 'Vấp ngay bậc đầu. Thử lại nha!' : 'Đêm nay dừng ở đây'}</h2>
            <TuTin mood={floors >= TALK_EVERY ? 'happy' : 'think'} size={96} />
            <p className="loot"><Coin /><b>+{earned}</b><span>{earned > 0 ? 'cho những tầng lần đầu tới' : 'Tầng mới tới lần đầu mới có thưởng'}</span></p>
            <button type="button" className="go" onClick={onLeave}>Về phòng chơi</button>
          </>
        )}
      </section>
    </main>
  )
}
