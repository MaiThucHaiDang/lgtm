import { useEffect, useState } from 'react'
import { play } from '../audio'
import { chests, current, isDone, type Go, type Quest, type Tally } from '../engine/quests'
import { dayOf } from '../save/calendar'
import { board } from '../save/progress'
import { weekEnds } from '../save/quests'
import { bonusOf } from '../content/shop'
import { Coin } from './art'
import { useStore } from './store'

const ICONS: Record<Go, string> = {
  learn: 'M3 5C7 4 10 5 12 7C14 5 17 4 21 5V19C17 18 14 19 12 21C10 19 7 18 3 19ZM12 7V21',
  fight: 'M14 4L20 4L20 10L10 20L4 14ZM7 17L4 20M13 11L17 7',
  newfight: 'M14 4L20 4L20 10L10 20L4 14ZM7 17L4 20M13 11L17 7',
  ambush: 'M4 12A8 8 0 1 1 7 18M4 19V14H9M12 8V12L15 14',
  viva: 'M12 3A3 3 0 0 1 15 6V11A3 3 0 0 1 9 11V6A3 3 0 0 1 12 3ZM5 11A7 7 0 0 0 19 11M12 18V21',
  critique: 'M14 4L20 10M12 6L18 12M8.5 9.5L14.5 15.5M11 12.5L4 19.5M13 21H21',
  trip: 'M3 6H15V14H3ZM3 6L9 11L15 6M18 10H21M18 14H21M7 18H17M14 15L17 18L14 21',
  listen: 'M4 10V14H8L13 18V6L8 10ZM16 9A4 4 0 0 1 16 15M18.5 6.5A8 8 0 0 1 18.5 17.5',
  climb: 'M7 21V9L12 3L17 9V21M4 21H20M10 21V17H14V21M10 11H14',
  exam: 'M6 3H15L19 7V21H6ZM9 11H16M9 15H16M9 7H12',
}

export function useBoard() {
  const { save } = useStore()
  const [now, setNow] = useState(() => new Date())
  // App mở qua đêm: sang ngày mới thì đổi bảng nhiệm vụ mà không cần chuyển trang.
  useEffect(() => {
    const look = () => setNow((n) => (dayOf(new Date()) === dayOf(n) ? n : new Date()))
    const timer = window.setInterval(look, 60_000)
    document.addEventListener('visibilitychange', look)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [])
  return { ...board(save, now), save }
}

export const stepsDone = (lines: readonly Quest[][], tally: Tally) => {
  const all = lines.flat()
  return { done: all.filter((q) => isDone(q, tally)).length, total: all.length }
}

/** Một nhánh nhiệm vụ: chỉ hiện bậc đang làm, mấy chấm nhỏ cho biết còn mấy bậc. */
export function QuestRow({ line, tally, bonus, onGo }: { line: readonly Quest[]; tally: Tally; bonus: number; onGo: (go: Go) => void }) {
  const q = current(line, tally)
  const have = tally[q.stat] ?? 0
  const over = isDone(q, tally)
  return (
    <button type="button" className={`quest ${over ? 'quest-over' : ''}`} disabled={over} onClick={() => { play('tap'); onGo(q.go) }}>
      <span className="quest-icon"><svg viewBox="0 0 24 24" aria-hidden><path d={over ? 'M5 12L10 17L19 7' : ICONS[q.go]} /></svg></span>
      <span className="quest-main">
        <b>{q.text}</b>
        <span className="quest-bar"><i style={{ transform: `scaleX(${Math.min(1, have / q.goal)})` }} /></span>
        <small>{over ? 'Xong nhánh này' : `${Math.min(have, q.goal)}/${q.goal}`}{line.length > 1 && <em aria-hidden>{line.map((s) => <i key={s.id} className={isDone(s, tally) ? 'on' : ''} />)}</em>}</small>
      </span>
      <span className="quest-coins"><Coin />{Math.round(q.coins * (1 + bonus / 100))}</span>
    </button>
  )
}

const CHEST_COLORS = [['#9a5f34', '#6e3f20'], ['#a9b6d6', '#6a789e'], ['#ffc857', '#c17f1c']] as const
/** Ba rương nằm trên một đường: đi tới đâu mở tới đó. */
function Boxes({ scope, at, done, total, bonus, note }: { scope: 'day' | 'week'; at: number; done: number; total: number; bonus: number; note: string }) {
  const list = chests(scope, at, total)
  const next = list.find((c) => done < c.need)
  return (
    <section className="boxes" aria-label="Rương thưởng">
      <p><b>{next ? `Còn ${next.need - done} bậc nữa là mở ${next.label}` : 'Ba rương đã mở hết!'}</b><small>{done}/{total} bậc{note}</small></p>
      <div className="boxes-road"><i style={{ transform: `scaleX(${total ? done / total : 0})` }} />
        {list.map((c, i) => (
          <span key={c.key} className={done >= c.need ? 'box-open' : ''} style={{ left: `${total ? (c.need / total) * 100 : 0}%` }}>
            <svg viewBox="0 0 64 54" aria-hidden><path d="M6 26H58V50H6Z" fill={CHEST_COLORS[i]![1]} stroke="#fff2cf" strokeWidth="2.5" /><path className="lid" d="M6 26V20C6 10 14 5 32 5S58 10 58 20V26Z" fill={CHEST_COLORS[i]![0]} stroke="#fff2cf" strokeWidth="2.5" /><rect x="26" y="21" width="12" height="13" rx="2" fill="#fff2cf" /></svg>
            <em><Coin />{Math.round(c.amount * (1 + bonus / 100))}</em>
          </span>
        ))}
      </div>
    </section>
  )
}

/** Trang nhiệm vụ: ngày và tuần. */
export function QuestsPage({ onBack, onGo }: { onBack: () => void; onGo: (go: Go) => void }) {
  const b = useBoard()
  const [tab, setTab] = useState<'day' | 'week'>('day')
  const lines = tab === 'day' ? b.dayLines : b.weekLines
  const tally = tab === 'day' ? b.dayTally : b.weekTally
  const n = stepsDone(lines, tally)
  const bonus = bonusOf(b.save.worn)
  const left = weekEnds(b.day)
  return (
    <main className="codex quests">
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={onBack}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
        <h1>Nhiệm vụ</h1>
      </header>
      <nav className="seg" data-at={tab === 'day' ? 0 : 1}>{([['day', 'Hôm nay'], ['week', 'Tuần này']] as const).map(([k, name]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => { play('tap'); setTab(k) }}>{name}</button>)}</nav>
      <Boxes scope={tab} at={tab === 'day' ? b.day : b.week} done={n.done} total={n.total} bonus={bonus} note={tab === 'week' ? ` · còn ${left} ngày` : ''} />
      <div className="quest-list" key={tab}>{[...lines].sort((x, y) => Number(isDone(current(x, tally), tally)) - Number(isDone(current(y, tally), tally))).map((l) => <QuestRow key={l[0]!.id} line={l} tally={tally} bonus={bonus} onGo={onGo} />)}</div>
      {bonus > 0 && <p className="chest-tip">Trang phục đang mặc cho thêm {bonus}% vào mọi phần thưởng.</p>}
    </main>
  )
}
