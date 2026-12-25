import { useState } from 'react'
import { streakStart, today } from '../engine/daily'
import { dayOf } from '../save/calendar'
import { play } from '../audio'
import { bonusOf } from '../content/shop'
import { Coin } from './art'
import { useStore } from './store'

/** Mốc chuỗi ngày, mỗi mốc nhận thưởng một lần. */
export const MILESTONES = [[3, 40], [7, 100], [14, 200], [30, 450], [60, 900], [100, 1600]] as const
/** Lửa đổi màu theo độ dài chuỗi. */
const HEAT = [[30, '#c79bff', '#6fa8ff'], [14, '#6fe7ff', '#3c8cff'], [7, '#ff7bd5', '#ff4d6d'], [0, '#ffc857', '#ff6a2b']] as const

export function Flame({ days, size = 26, on = true }: { days: number; size?: number; on?: boolean }) {
  const [, a, b] = HEAT.find(([n]) => days >= n)!
  const id = `fl${days}${size}`
  return (
    <svg className={`flame ${on ? '' : 'flame-off'}`} viewBox="0 0 48 60" width={size} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <path fill={`url(#${id})`} d="M25 2C27 13 42 20 42 38C42 50 34 58 24 58S6 50 6 38C6 28 13 24 15 15C19 18 21 22 21 26C25 20 27 11 25 2Z" />
      <path fill="#fff6dc" opacity=".9" d="M24 30C27 36 33 39 33 46C33 52 29 56 24 56S15 52 15 46C15 41 21 38 24 30Z" />
    </svg>
  )
}

/** Chuỗi ngày học: lửa, lịch năm tuần, lượt nghỉ còn lại và các mốc thưởng. */
export function StreakSheet({ onClose }: { onClose: () => void }) {
  const { save, gain } = useStore()
  const [now] = useState(() => new Date())
  const day = dayOf(now)
  const d = today(save.daily, day)
  const did = d.stamps.includes(day)
  const monday = day - ((day + 3) % 7)
  const first = d.streak > 0 ? streakStart(d, day) : day
  const missed = Array.from({ length: 7 }, (_, i) => day - 1 - i).filter((x) => x >= first && !d.stamps.includes(x)).length
  const rests = Math.max(0, 2 - missed)
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet streak" role="dialog" aria-label="Chuỗi ngày học" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-body">
          <div className="streak-top"><Flame days={d.streak} size={92} on={did || d.streak > 0} /><p><b>{d.streak}</b><span>ngày liền</span></p></div>
          <p className="streak-say">{did ? 'Hôm nay giữ lửa rồi. Mai gặp lại nha!' : d.streak > 0 ? 'Học một chút là lửa cháy tiếp.' : 'Trả lời một câu là nhóm được lửa.'}</p>
          <ol className="calendar" aria-label="Năm tuần gần đây">
            {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((w) => <li key={w} className="cal-head">{w}</li>)}
            {Array.from({ length: 35 }, (_, i) => monday - 28 + i).map((x) => <li key={x} className={`${d.stamps.includes(x) ? 'cal-on' : ''} ${x === day ? 'cal-now' : ''} ${x > day ? 'cal-later' : ''} ${d.stamps.includes(x) && d.stamps.includes(x - 1) && (x + 3) % 7 !== 0 ? 'cal-link' : ''}`} />)}
          </ol>
          <p className="streak-rest">Bận thì cứ nghỉ: còn <b>{rests}</b> lượt nghỉ trong 7 ngày này mà chuỗi không tắt. Dài nhất của bạn: <b>{d.best}</b> ngày.</p>
          <ul className="marks">
            {MILESTONES.map(([n, coins]) => {
              const key = `streak:${n}`
              const taken = key in save.wallet.income
              const ready = !taken && d.best >= n
              return <li key={n} className={taken ? 'mark-done' : ready ? 'mark-ready' : ''}><Flame days={n} size={24} on={ready || taken} /><b>{n}</b>{ready ? <button type="button" className="go" onClick={() => { play('win'); gain({ pays: [{ key, amount: coins, label: `Chuỗi ${n} ngày` }] }) }}>Nhận {Math.round(coins * (1 + bonusOf(save.worn) / 100))}</button> : <small>{taken ? 'Đã nhận' : <><Coin />{coins}</>}</small>}</li>
            })}
          </ul>
        </div>
        <footer><button type="button" className="go" autoFocus onClick={onClose}>Học tiếp</button></footer>
      </div>
    </div>
  )
}
