import { useState, type ReactNode } from 'react'
import { balance } from '../engine/wallet'
import { today } from '../engine/daily'
import { dayOf } from '../save/calendar'
import { Coin, Star } from './art'
import { Roll } from './Roll'
import { Flame } from './Streak'
import { useStore } from './store'

export const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>

export const MiniStars = ({ n }: { n: number }) => (
  <span className="mini-stars" role="img" aria-label={`${n} sao`}>{[0, 1, 2].map((i) => <Star key={i} on={i < n} />)}</span>
)

/** Thanh trên của năm trang chính: tên trang, chuỗi lửa, ví tiền. */
export function TopBar({ title, onStreak, onShop, children }: { title: ReactNode; onStreak: () => void; onShop: () => void; children?: ReactNode }) {
  const { save } = useStore()
  const [day] = useState(() => dayOf(new Date()))
  const d = today(save.daily, day)
  const coins = balance(save.wallet)
  return (
    <header className="bar">
      <h1>{title}</h1>
      <button type="button" className="chip chip-fire" aria-label={`Chuỗi ${d.streak} ngày`} onClick={onStreak}><Flame days={d.streak} size={20} on={d.stamps.includes(day)} /><b>{d.streak}</b></button>
      <button type="button" className="chip purse" aria-label={`Bạn có ${coins} xu, mở Tiệm Tự Tin`} onClick={onShop}><Coin /><Roll value={coins} /></button>
      {children}
    </header>
  )
}

/** Vòng tròn tiến độ. */
export function Ring({ value, children }: { value: number; children?: ReactNode }) {
  return (
    <span className="ring">
      <svg viewBox="0 0 44 44" aria-hidden><circle cx="22" cy="22" r="19" /><circle className="ring-on" cx="22" cy="22" r="19" pathLength="100" strokeDasharray={`${Math.round(value * 100)} 100`} /></svg>
      <span>{children}</span>
    </span>
  )
}
