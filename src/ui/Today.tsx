import { useState } from 'react'
import { play } from '../audio'
import { CHEST, TASKS, today, type TaskId } from '../engine/daily'
import { isReady } from '../engine/wanted'
import { catalog } from '../content'
import { Coin } from './art'
import { dayOf, daysLeft } from './calendar'
import { useStore } from './store'

const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

/** Thẻ đầu tháp: hôm nay làm gì, còn mấy ngày tới ngày thi, chuỗi ngày học. */
export function Today({ next, canAmbush, onTask }: { next: string | undefined; canAmbush: boolean; onTask: (id: TaskId) => void }) {
  const { save, update } = useStore()
  const [now] = useState(() => new Date())
  const [picking, setPicking] = useState(false)
  const day = dayOf(now)
  const d = today(save.daily, day)
  const left = daysLeft(save.examDate, now)
  const label: Record<TaskId, string> = {
    learn: next ? `Học ${catalog.find((l) => l.id === next)?.title ?? 'một màn mới'}` : 'Học lại một màn cũ',
    ambush: canAmbush ? 'Đánh một trận Phục kích đêm' : 'Phục kích đêm (học một màn đã nha)',
    viva: 'Nói to 3 câu ở Phòng vấn đáp',
  }
  // Tuần hiện tại, từ thứ Hai: 1/1/1970 là thứ Năm.
  const monday = day - ((day + 3) % 7)
  const all = d.done.length === TASKS.length
  return (
    <section className="today" aria-label="Hôm nay">
      <header>
        <h2>{all ? 'Xong hết việc hôm nay!' : 'Hôm nay'}</h2>
        {left === null ? (
          <button type="button" className="link" onClick={() => { play('tap'); setPicking(!picking) }}>Đặt ngày thi</button>
        ) : (
          <button type="button" className="today-left" onClick={() => { play('tap'); setPicking(!picking) }}>{left === 0 ? <b>Thi hôm nay, bình tĩnh nha!</b> : <>Còn <b>{left}</b> ngày tới ngày thi</>}</button>
        )}
      </header>
      {picking && (
        <label className="today-date">Ngày thi hoặc vấn đáp
          <input type="date" value={save.examDate ?? ''} onChange={(e) => { const v = e.target.value; update((s) => ({ ...s, examDate: v || undefined, path: s.path ?? 'exam' })) }} />
        </label>
      )}
      <ul>
        {TASKS.map((t) => {
          const done = d.done.includes(t.id)
          return (
            <li key={t.id}><button type="button" disabled={done || (t.id === 'ambush' && !canAmbush)} className={done ? 'today-done' : ''} onClick={() => onTask(t.id)}><i aria-hidden>{done ? '✓' : ''}</i><span>{done && t.id === 'learn' ? 'Đã học xong một màn' : label[t.id]}</span><small><Coin />{t.coins}</small></button></li>
          )
        })}
      </ul>
      <footer>
        <ol className="stamps" aria-label="Tuần này">{WEEK.map((w, i) => <li key={w} className={d.stamps.includes(monday + i) ? 'stamped' : monday + i === day ? 'stamp-now' : ''}><span>{w}</span></li>)}</ol>
        <p>{d.streak > 1 ? <><b>{d.streak}</b> ngày liền</> : d.total > 0 ? <><b>{d.total}</b> ngày đã học</> : 'Làm một việc là được đóng dấu'}{!all && <small>Đủ ba việc thêm {CHEST} xu</small>}</p>
      </footer>
    </section>
  )
}

/** Bảng truy nã: ba câu từng hạ bạn, đủ lâu thì vào trận sẽ gặp lại. */
export function WantedBoard({ onEnter }: { onEnter: (id: string) => void }) {
  const { save } = useStore()
  const [now] = useState(() => Date.now())
  const all = Object.entries(save.wanted ?? {}).sort((a, b) => Number(isReady(b[1], now)) - Number(isReady(a[1], now)) || b[1].misses - a[1].misses)
  if (all.length === 0) return null
  return (
    <section className="world wanted">
      <h2><span>Kẻ thù cũ</span><small>{all.length} câu đang chờ bạn quay lại</small></h2>
      <ol>
        {all.slice(0, 3).map(([id, w]) => {
          const level = catalog.find((l) => l.id === id.slice(0, 5))
          if (!level) return null
          const ready = isReady(w, now)
          return (
            <li key={id}><button type="button" onClick={() => { play('swing'); onEnter(level.id) }}>
              <b>TRUY NÃ</b>
              <svg viewBox="0 0 64 64" aria-hidden><path d="M32 16C42 16 48 25 48 36S42 56 32 56 16 47 16 36 22 16 32 16ZM32 16V56M22 12L27 18M42 12L37 18M8 28L17 32M8 44L17 42M56 28L47 32M56 44L47 42" /><circle cx="25" cy="30" r="3.4" /><circle cx="39" cy="30" r="3.4" /></svg>
              <span>{level.title}</span>
              <small>{ready ? `Đã hạ bạn ${w.misses} lần. Vào bắt đi!` : 'Đang nghỉ, mai gặp lại'}</small>
            </button></li>
          )
        })}
      </ol>
    </section>
  )
}
