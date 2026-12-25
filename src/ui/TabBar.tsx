import { play } from '../audio'
import { Icon } from './bits'

export const TABS = [
  { id: 'home', name: 'Nhà', d: 'M4 11L12 4L20 11V20H14V14H10V20H4Z' },
  { id: 'map', name: 'Màn', d: 'M9 5L3 7V19L9 17L15 19L21 17V5L15 7ZM9 5V17M15 7V19' },
  { id: 'rooms', name: 'Phòng', d: 'M5 21V4H16V21M3 21H21M16 8H19V21M12.5 12.5V13' },
  { id: 'shop', name: 'Tiệm', d: 'M4 9L6 4H18L20 9M4 9V20H20V9M4 9A2.7 2.7 0 0 0 9.3 9A2.7 2.7 0 0 0 14.7 9A2.7 2.7 0 0 0 20 9M10 20V14H14V20' },
  { id: 'rank', name: 'Hạng', d: 'M8 4H16V11A4 4 0 0 1 8 11ZM8 6H4V8A4 4 0 0 0 8 11M16 6H20V8A4 4 0 0 1 16 11M12 15V19M8 20H16' },
] as const
export type Tab = (typeof TABS)[number]['id']
export const tabIndex = (t: Tab) => TABS.findIndex((x) => x.id === t)

/** Năm cửa chính, nằm trong tầm ngón cái. Ô sáng trượt theo cửa đang mở. */
export function TabBar({ at, dot, onGo }: { at: Tab; dot: Partial<Record<Tab, boolean>>; onGo: (t: Tab) => void }) {
  return (
    <nav className="tabs" aria-label="Các trang chính" style={{ '--at': tabIndex(at) } as React.CSSProperties}>
      {TABS.map((t) => (
        <button key={t.id} type="button" aria-current={at === t.id ? 'page' : undefined} onClick={() => { if (t.id !== at) { play('tap'); onGo(t.id) } }}>
          <Icon d={t.d} /><span>{t.name}</span>{dot[t.id] && <i aria-label="có việc mới" />}
        </button>
      ))}
    </nav>
  )
}
