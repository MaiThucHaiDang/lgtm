import { useState } from 'react'
import { play } from '../audio'
import { LANES, trips, type Break, type Lane, type Trip } from '../content/trips'
import { Rng } from '../engine/rng'
import { review } from '../engine/srs'
import { choices, tellScore, tripScore } from '../engine/trip'
import { daysLeft } from '../save/calendar'
import { Coin, TuTin } from './art'
import { highlight } from './Code'
import { MicButton, Replay, SpeakClock, toTop } from './Speak'
import { useStore } from './store'
import { useVoiceNote } from './useVoiceNote'
import { Say } from './Words'

const HUNTS = 3
/** Kể một chuyến 8–9 trạm mất chừng này là vừa. */
const TELL_SECONDS = 90
const points = (n: number) => n.toFixed(1).replace('.', ',')
const LANE_KEYS = Object.keys(LANES) as Lane[]
const Letter = ({ sad }: { sad?: boolean }) => (
  <svg viewBox="0 0 48 36" aria-hidden><rect x="3" y="4" width="42" height="28" rx="5" fill={sad ? '#ffb3c1' : '#fff6dc'} stroke="#26305c" strokeWidth="2.6" /><path d="M5 7L24 21L43 7" fill="none" stroke="#26305c" strokeWidth="2.6" /><circle cx="18" cy="24" r="1.9" fill="#26305c" /><circle cx="30" cy="24" r="1.9" fill="#26305c" /><path d={sad ? 'M20 30Q24 26 28 30' : 'M20 27Q24 31 28 27'} fill="none" stroke="#26305c" strokeWidth="2" strokeLinecap="round" /></svg>
)

/** Đường Thư: dắt một request từ nút bấm tới database rồi về, sau đó đoán thư kẹt ở trạm nào. */
export function TripRoom({ onBack }: { onBack: () => void }) {
  const { save } = useStore()
  const [trip, setTrip] = useState<Trip | null>(null)
  const [run, setRun] = useState(0)
  const [telling, setTelling] = useState(false)
  const best = (id: string) => save.trips?.[id]
  const told = (id: string) => save.tells?.[id]
  const enter = (t: Trip, tell: boolean) => { play('swing'); setRun(run + 1); setTelling(tell); setTrip(t) }
  return (
    <main className="codex viva trip">
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={() => { play('tap'); if (trip) setTrip(null); else onBack() }}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
        <h1>{trip ? trip.title : 'Đường Thư'}</h1>
      </header>
      {trip ? (telling ? <Tell key={run} trip={trip} onAgain={() => enter(trip, true)} onDone={() => setTrip(null)} /> : <Journey key={run} trip={trip} onTell={() => enter(trip, true)} onDone={() => setTrip(null)} />) : (
        <section className="viva-card">
          <span className="trip-hello"><Letter /></span>
          <h2>Dắt lá thư đi hết đường</h2>
          <p>Bấm một cái nút, rồi chuyện gì xảy ra? Bạn dẫn lá thư qua từng trạm, từ <b>trang</b> tới <b>database</b> rồi quay về. Xong thì mình làm hỏng một trạm, bạn nhìn dấu vết mà đoán <b>thư kẹt ở đâu</b>.</p>
          <ul className="lanes">{LANE_KEYS.map((l) => <li key={l} className={`lane-${l}`}>{LANES[l]}</li>)}</ul>
          <div className="trip-list">
            {trips.map((t) => (
              <div key={t.id}>
                <button type="button" onClick={() => enter(t, false)}><b>{t.title}</b><span>{t.story}</span><small>{best(t.id) === undefined ? 'Chưa đi' : `${points(best(t.id)!)} điểm`}</small></button>
                {best(t.id) !== undefined && <button type="button" className="trip-tell" onClick={() => enter(t, true)}><b>Kể lại</b><small>{told(t.id) === undefined ? 'Che trạm, nói cả chuyến' : `Kể được ${points(told(t.id)!)} điểm`}</small></button>}
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}

function Journey({ trip, onTell, onDone }: { trip: Trip; onTell: () => void; onDone: () => void }) {
  const { save, gain } = useStore()
  const [rng] = useState(() => new Rng(Math.floor(Math.random() * 2 ** 31)))
  const [at, setAt] = useState(0)
  const [offer, setOffer] = useState(() => choices(trip, 0, rng))
  const [bad, setBad] = useState<number | null>(null)
  const [slips, setSlips] = useState(0)
  const [hunts] = useState<Break[]>(() => rng.shuffle(trip.breaks).slice(0, HUNTS))
  const [hunt, setHunt] = useState(-1)
  const [tried, setTried] = useState<number[]>([])
  const [wrong, setWrong] = useState(0)
  const [earned, setEarned] = useState(0)
  const [paid] = useState(() => `trip:${trip.id}` in save.wallet.income)
  const road = at < trip.stops.length
  const b = hunt >= 0 ? hunts[hunt] : undefined
  const solved = !!b && tried.includes(b.at)
  /** Trạm vừa tới thì kéo vào tầm nhìn. */
  const follow = (el: HTMLLIElement | null) => { el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }

  const step = (i: number) => {
    if (i !== at) { play('miss'); setBad(i); setSlips(slips + 1); return }
    play('launch', at)
    setBad(null)
    setAt(at + 1)
    if (at + 1 < trip.stops.length) setOffer(choices(trip, at + 1, rng))
    else play('parry')
  }
  const suspect = (i: number) => {
    if (!b || solved || tried.includes(i)) return
    if (i === b.at) play('crit')
    else { play('miss'); setWrong(wrong + 1) }
    setTried([...tried, i])
  }
  const nextHunt = () => {
    play('tap')
    setTried([])
    if (hunt + 1 < hunts.length) return setHunt(hunt + 1)
    const score = tripScore(trip.stops.length, slips, hunts.length, wrong)
    play(score >= 6.5 ? 'win' : 'hint')
    const { got } = gain({ tally: { trip: 1 }, pays: [{ key: `trip:${trip.id}`, amount: score * 8, label: 'Chuyến thư mới' }], change: (v) => ({
      ...v, trips: { ...v.trips, [trip.id]: Math.max(v.trips?.[trip.id] ?? 0, score) },
      cards: { ...v.cards, ...Object.fromEntries(trip.concepts.map((c) => [c, review(v.cards[c], score >= 7, Date.now(), daysLeft(v.examDate, new Date()))])) },
    }) })
    setEarned(got.reduce((n, g) => n + g.coins, 0))
    setHunt(hunts.length)
  }

  if (hunt >= hunts.length) {
    const score = tripScore(trip.stops.length, slips, hunts.length, wrong)
    return (
      <section className="viva-card">
        <p className="exam-score"><b>{points(score)}</b><span>trên 10. {score >= 8 ? 'Thầy chỉ trạm nào bạn cũng kể được.' : 'Đi lại lần nữa là thuộc đường.'}</span></p>
        <p className="loot"><Coin /><b>+{earned}</b>{earned === 0 && <span>{paid ? 'Chuyến này nhận thưởng rồi' : 'Làm đúng thêm vài chỗ là có xu'}</span>}</p>
        <h2>Kể lại cho thầy nghe</h2>
        <p className="viva-dim">Nhìn từng trạm, nói thành tiếng: ở đâu, làm gì, sai thì trả gì. Thuộc rồi thì che hết đi mà kể.</p>
        <ol className="road">{trip.stops.map((s, i) => <li key={i} className={`lane-${s.lane}`}><span><b>{s.place}</b><code>{highlight(s.code)}</code><small>{s.does}</small></span></li>)}</ol>
        <button type="button" className="go" onClick={onTell}>Che hết, tôi kể lại</button>
        <button type="button" className="ghost" onClick={() => { play('tap'); onDone() }}>Đi chuyến khác</button>
      </section>
    )
  }
  return (
    <section className="viva-card">
      {!b && <p className="viva-dim">{trip.story}</p>}
      {b && (
        <>
          <small className="where">Thư kẹt {hunt + 1}/{hunts.length}</small>
          <h2>{solved ? 'Đúng trạm này!' : 'Nhìn dấu vết, chạm vào trạm bị hỏng'}</h2>
          <dl className="clues"><dt>Màn hình</dt><dd>{b.screen}</dd><dt>Tab Network</dt><dd><code>{b.network}</code></dd><dt>Log server</dt><dd><code>{b.log}</code></dd></dl>
        </>
      )}
      {solved && <div className="spec-model"><b>Vì sao</b><Say>{b.why}</Say><b className="trip-fix">Sửa</b><Say>{b.fix}</Say></div>}
      {solved && <button type="button" className="go" autoFocus onClick={nextHunt}>{hunt + 1 < hunts.length ? 'Lá thư tiếp theo' : 'Xem kết quả'}</button>}

      <ol className={`road ${b ? 'road-hunt' : ''}`} aria-label="Đường thư đã đi">
        {trip.stops.slice(0, at).map((s, i) => {
          const mark = !b ? '' : solved && i === b.at ? 'road-found' : tried.includes(i) ? 'road-clean' : ''
          const inside = <><b>{s.place}</b><code>{highlight(s.code)}</code>{(!b || mark) && <small>{mark === 'road-clean' ? 'Trạm này vẫn làm đúng việc.' : s.does}</small>}</>
          return (
            <li key={i} ref={!b && i === at - 1 ? follow : undefined} className={`lane-${s.lane} ${mark}`}>
              {!b && i === at - 1 && <i className="road-letter"><Letter /></i>}{mark === 'road-found' && <i className="road-letter"><Letter sad /></i>}
              {b ? <button type="button" disabled={solved || tried.includes(i)} onClick={() => suspect(i)}>{inside}</button> : <span>{inside}</span>}
            </li>
          )
        })}
      </ol>

      {road && (
        <div className="trip-next">
          <h2>{at === 0 ? 'Khách bấm nút. Trạm đầu tiên?' : 'Rồi lá thư tới đâu?'}</h2>
          {offer.map((i) => { const s = trip.stops[i]!; return <button key={i} type="button" className={`lane-${s.lane} ${bad === i ? 'trip-bad' : ''}`} onClick={() => step(i)}><small>{LANES[s.lane]}</small><b>{s.place}</b><code>{highlight(s.code)}</code></button> })}
          {bad !== null && <p className="viva-oops" role="alert">Chưa tới lượt trạm đó. Tìm trạm làm việc này: <b>{trip.stops[at]!.does}</b></p>}
        </div>
      )}
      {!road && !b && <div className="trip-next"><TuTin mood="happy" size={64} /><h2>Thư về tới nơi! {slips === 0 ? 'Không vấp lần nào.' : `Vấp ${slips} lần.`}</h2><button type="button" className="go" autoFocus onClick={() => { play('roar'); setHunt(0) }}>Giờ mình phá một trạm nha</button></div>}
    </section>
  )
}

/** Kể lại: các trạm bị che, người chơi nói cả chuyến bằng miệng rồi mới mở ra và tự đánh dấu trạm đã nhắc tới. */
function Tell({ trip, onAgain, onDone }: { trip: Trip; onAgain: () => void; onDone: () => void }) {
  const { save, gain } = useStore()
  const note = useVoiceNote()
  const [phase, setPhase] = useState<'speak' | 'mark' | 'end'>('speak')
  /** Lần đầu thì cho sẵn tên làn, các lần sau muốn xem phải bấm. */
  const [lanes, setLanes] = useState(() => save.tells?.[trip.id] === undefined)
  const [told, setTold] = useState<number[]>([])
  const score = tellScore(trip.stops.length, told.length)
  const missed = trip.stops.findIndex((_, i) => !told.includes(i))

  const finish = () => {
    note.clear()
    const good = score >= 7
    play(good ? 'win' : 'hint')
    // Kể chuyến thì chỉ nhắc lại đường đi; chuyện tìm chỗ kẹt không nằm trong lời kể.
    const ids = trip.concepts.filter((c) => c !== 'trip.find-hop')
    gain({ tally: { oral: 1, ...(good ? { good: 1 } : {}) }, change: (v) => ({
      ...v, tells: { ...v.tells, [trip.id]: Math.max(v.tells?.[trip.id] ?? 0, score) },
      cards: { ...v.cards, ...Object.fromEntries(ids.map((c) => [c, review(v.cards[c], good, Date.now(), daysLeft(v.examDate, new Date()))])) },
    }) })
    setPhase('end')
  }

  if (phase === 'speak') return (
    <section className="viva-card" key="speak" ref={toTop}>
      <h2>Kể cả chuyến thành tiếng</h2>
      <p>{trip.story} Kể từ lúc <b>bấm nút</b> tới lúc <b>trang đổi</b>: thư tới đâu, ở đó làm gì.</p>
      <ol className="road-mask" aria-label={`${trip.stops.length} trạm đang bị che`}>{trip.stops.map((s, i) => <li key={i} className={lanes ? `lane-${s.lane}` : ''}><b>{i + 1}</b>{lanes ? LANES[s.lane] : '?'}</li>)}</ol>
      <SpeakClock seconds={TELL_SECONDS} say="Quên trạm nào thì nhảy qua, kể tiếp." />
      <MicButton note={note} until="chấm xong" />
      <button type="button" className="go" onClick={() => { play('roar'); note.stop(); setPhase('mark') }}>Kể xong</button>
      {!lanes && <button type="button" className="link" onClick={() => { play('hint'); setLanes(true) }}>Gợi ý: trạm nào ở làn nào?</button>}
    </section>
  )
  if (phase === 'mark') return (
    <section className="viva-card" key="mark" ref={toTop}>
      <h2>Chạm vào trạm bạn đã nhắc tới</h2>
      <Replay note={note} />
      <p className="viva-dim">Khác chữ cũng được, miễn là đúng việc.</p>
      <ol className="road road-tell">{trip.stops.map((s, i) => {
        const on = told.includes(i)
        return <li key={i} className={`lane-${s.lane}`} style={{ animationDelay: `${i * 90}ms` }}><button type="button" aria-pressed={on} onClick={() => { play(on ? 'drop' : 'pick', i); setTold(on ? told.filter((x) => x !== i) : [...told, i]) }}><i aria-hidden>{on ? '✓' : ''}</i><span><b>{s.place}</b><code>{highlight(s.code)}</code><small>{s.does}</small></span></button></li>
      })}</ol>
      <button type="button" className="go" onClick={finish}>Đã nhắc {told.length}/{trip.stops.length} trạm, chấm đi</button>
    </section>
  )
  return (
    <section className="viva-card" key="end" ref={toTop}>
      <TuTin mood={score >= 7 ? 'happy' : 'think'} size={96} />
      <p className="exam-score"><b>{points(score)}</b><span>trên 10. {score === 10 ? 'Kể trọn chuyến! Thầy hỏi kiểu gì cũng có đường mà trả lời.' : score >= 7 ? 'Gần trọn chuyến rồi. Thầy nghe là hiểu.' : score >= 4 ? 'Đã có khung chuyến đi. Kể thêm lần nữa là đầy.' : 'Mở miệng kể đã là phần khó nhất. Đọc lại các trạm rồi thử lần nữa.'}</span></p>
      {missed >= 0 && <div className="spec-model"><b>Lần sau nhớ thêm trạm {missed + 1}: {trip.stops[missed]!.place}</b><Say>{trip.stops[missed]!.does}</Say></div>}
      <button type="button" className="go" onClick={onAgain}>Kể lại lần nữa</button>
      <button type="button" className="ghost" onClick={() => { play('tap'); onDone() }}>Chọn chuyến khác</button>
    </section>
  )
}
