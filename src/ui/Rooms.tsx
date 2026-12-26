import { useState } from 'react'
import { specCases } from '../content/specs'
import { trips } from '../content/trips'
import { CLIMB_MIN } from '../engine/climb'
import { isGone, isReady } from '../engine/wanted'
import { catalog } from '../content'
import { play } from '../audio'
import { Icon, TopBar } from './bits'
import { knownLevels } from './journey'
import { allMedals, waiting } from '../save/medals'
import { MedalPic } from './Medal'
import { useStore } from './store'

export type Room = 'viva' | 'ambush' | 'climb' | 'exam' | 'critique' | 'trip' | 'listen' | 'progress' | 'codex' | 'medals'

/** Những chỗ chơi ngoài bản đồ. Mỗi phòng một màu, để nhìn là nhớ. */
export function Rooms({ onOpen, onEnter, onStreak, onShop }: { onOpen: (room: Room) => void; onEnter: (id: string) => void; onStreak: () => void; onShop: () => void }) {
  const { save } = useStore()
  const [now] = useState(() => Date.now())
  const known = knownLevels(save).length
  const due = Object.values(save.cards).filter((c) => c.due <= now).length
  const specs = Object.keys(save.critique ?? {}).length
  const rides = Object.keys(save.trips ?? {}).length
  const last = save.exams?.at(-1)
  const list: { id: Room; name: string; note: string; color: string; d: string; big?: boolean; off?: boolean; hot?: boolean }[] = [
    { id: 'viva', name: 'Phòng vấn đáp', note: 'Tự nói to, xem đáp án mẫu, tự chấm', color: '#ff7bd5', big: true, d: 'M12 3A3 3 0 0 1 15 6V11A3 3 0 0 1 9 11V6A3 3 0 0 1 12 3ZM5 11A7 7 0 0 0 19 11M12 18V21' },
    { id: 'ambush', name: 'Phục kích đêm', note: known === 0 ? 'Học xong một màn là mở' : due > 0 ? `${due} khái niệm sắp quên` : 'Trộn câu các màn đã học', color: '#6fa8ff', off: known === 0, hot: known > 0 && due > 0, d: 'M4 12A8 8 0 1 1 7 18M4 19V14H9M12 8V12L15 14' },
    { id: 'climb', name: 'Leo Tháp Đêm', note: known < CLIMB_MIN ? `Học đủ ${CLIMB_MIN} màn thì mở (${known}/${CLIMB_MIN})` : save.climb?.best ? `Kỷ lục ${save.climb.best} tầng` : 'Boss nối boss, tim mang theo', color: '#c79bff', off: known < CLIMB_MIN, d: 'M7 21V9L12 3L17 9V21M4 21H20M10 21V17H14V21M10 11H14M10 14H14' },
    { id: 'exam', name: 'Đề thi thử', note: last ? `Lần gần nhất ${last.score.toFixed(1).replace('.', ',')} điểm` : '20 câu, 30 phút', color: '#ffc857', d: 'M6 3H15L19 7V21H6ZM9 11H16M9 15H16M9 7H12' },
    { id: 'critique', name: 'Phòng Phản Biện', note: specs ? `Đã xử ${specs}/${specCases.length} đề` : 'Đọc yêu cầu, tìm chỗ hở', color: '#ff8a5c', d: 'M14 4L20 10M12 6L18 12M8.5 9.5L14.5 15.5M11 12.5L4 19.5M13 21H21' },
    { id: 'trip', name: 'Đường Thư', note: rides ? `Đã đi ${rides}/${trips.length} chuyến` : 'Từ nút bấm tới database', color: '#3cf2b0', d: 'M3 6H15V14H3ZM3 6L9 11L15 6M18 10H21M18 14H21M7 18H17M14 15L17 18L14 21' },
    { id: 'listen', name: 'Đài Nghe Đêm', note: 'Nghe tiếng Anh rồi gõ lại', color: '#4fe3d0', d: 'M4 10V14H8L13 18V6L8 10ZM16 9A4 4 0 0 1 16 15M18.5 6.5A8 8 0 0 1 18.5 17.5' },
    { id: 'progress', name: 'Tiến độ', note: 'Yếu chỗ nào, ôn gì tiếp', color: '#9fc6ff', d: 'M4 20H20M7 20V13M12 20V5M17 20V9' },
    { id: 'codex', name: 'Codex', note: 'Tra lại thẻ đã gặp', color: '#e8ecf8', d: 'M5 4H16A3 3 0 0 1 19 7V20H8A3 3 0 0 1 5 17ZM5 17A3 3 0 0 1 8 14H19M9 8H15' },
  ]
  return (
    <main className="screen rooms">
      <TopBar title="Phòng chơi" onStreak={onStreak} onShop={onShop} />
      <ul className="room-grid">
        <li className="room-big room-wide"><HallDoor onOpen={() => { play('tap'); onOpen('medals') }} /></li>
        {list.map((r, i) => (
          <li key={r.id} className={r.big ? 'room-big' : ''} style={{ '--c': r.color, '--i': i } as React.CSSProperties}>
            <button type="button" className={`room ${r.hot ? 'room-hot' : ''}`} data-room={r.id} disabled={r.off} onClick={() => { play('tap'); onOpen(r.id) }}><Icon d={r.d} /><b>{r.name}</b><small>{r.note}</small></button>
          </li>
        ))}
      </ul>
      <WantedBoard onEnter={onEnter} />
    </main>
  )
}

/** Cửa vào Phòng Huy Chương: ba chiếc quý nhất treo ngay ngoài cửa. */
function HallDoor({ onOpen }: { onOpen: () => void }) {
  const { save } = useStore()
  const all = allMedals(save)
  const have = all.filter((m) => m.tier > 0)
  const best = [...have.toSorted((a, b) => b.tier - a.tier || b.at - a.at), ...all.filter((m) => m.tier === 0 && m.level)].slice(0, 3)
  const fresh = waiting(all).length
  return (
    <button type="button" className="room room-hall" data-room="medals" onClick={onOpen}>
      <span aria-hidden />
      <em aria-hidden>{best.map((m) => <MedalPic key={m.id} medal={m} />)}</em>
      {fresh > 0 && <i className="room-hall-new">{fresh} chiếc mới</i>}
      <div><b>Phòng Huy Chương</b><small>Đã có <b>{have.length}</b>/{all.length} chiếc</small></div>
    </button>
  )
}

/** Bảng truy nã: ba câu từng hạ bạn, đủ lâu thì vào trận sẽ gặp lại. */
function WantedBoard({ onEnter }: { onEnter: (id: string) => void }) {
  const { save } = useStore()
  const [now] = useState(() => Date.now())
  const all = Object.entries(save.wanted ?? {}).filter(([, w]) => !isGone(w)).sort((a, b) => Number(isReady(b[1], now)) - Number(isReady(a[1], now)) || b[1].misses - a[1].misses)
  if (all.length === 0) return null
  return (
    <section className="world wanted">
      <h2><span>Kẻ thù cũ</span><small>{all.length} câu đang chờ bạn quay lại</small></h2>
      <ol>
        {all.slice(0, 3).map(([id, w]) => {
          const level = catalog.find((l) => l.id === id.slice(0, 5))
          if (!level) return null
          return (
            <li key={id}><button type="button" onClick={() => { play('swing'); onEnter(level.id) }}>
              <b>TRUY NÃ</b>
              <svg viewBox="0 0 64 64" aria-hidden><path d="M32 16C42 16 48 25 48 36S42 56 32 56 16 47 16 36 22 16 32 16ZM32 16V56M22 12L27 18M42 12L37 18M8 28L17 32M8 44L17 42M56 28L47 32M56 44L47 42" /><circle cx="25" cy="30" r="3.4" /><circle cx="39" cy="30" r="3.4" /></svg>
              <span>{level.title}</span>
              <small>{isReady(w, now) ? `Đã hạ bạn ${w.misses} lần. Vào bắt đi!` : 'Đang nghỉ, mai gặp lại'}</small>
            </button></li>
          )
        })}
      </ol>
    </section>
  )
}
