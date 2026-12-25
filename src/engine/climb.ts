import type { Level } from '../content/schema'
import type { ItemId } from './battle'
import type { Rng } from './rng'
import type { Card } from './srs'

export const CLIMB_ID = 'leo-thap'
export const CLIMB_MIN = 5
const HP = 3
/** Cứ năm tầng có một cửa nói to: trả lời thầy thành tiếng thì hồi tim. */
export const TALK_EVERY = 5
/** Chỉ trả cho tầng lần đầu đặt chân tới. */
export const COINS_PER_FLOOR = 20

export type Boon = { id: 'heart' | 'meter'; name: string; say: string } | { id: ItemId; name: string; say: string }

/** Thứ tự boss của một đêm: chỗ yếu và sắp quên lên trước, hết danh sách thì quay lại với câu khác. */
export function climbOrder(learned: readonly Level[], cards: Readonly<Record<string, Card>>, now: number, rng: Rng): Level[] {
  const need = (l: Level) => l.teaches.reduce((n, id) => {
    const c = cards[id]
    return n + (c ? (c.due <= now ? 1 : 0) + (5 - c.box) * 0.3 + Math.min(c.wrong, 3) * 0.3 : 0.6)
  }, 0) / Math.max(1, l.teaches.length) + rng.next() * 1.4
  return learned.map((l) => [need(l), l] as const).sort((a, b) => b[0] - a[0]).map(([, l]) => l)
}

/** Một tầng: cả con boss của màn đó, nhưng chỉ một pha ngắn. */
export function floorLevel(base: Level, floor: number, rng: Rng): Level {
  const pool = rng.shuffle(base.phases.flatMap((p) => p.pool).filter((q) => q.kind !== 'oral')).slice(0, 9)
  return { ...base, id: CLIMB_ID, isWorldBoss: false, teaches: [], minions: [], phases: [{ hp: HP, gimmick: 'climb', title: `Tầng ${floor}`, pool }] }
}

/** Từ tầng 10 trở đi giờ nghĩ ngắn dần, tới một mức thì thôi. */
export const climbPace = (floor: number) => Math.max(0.75, 1 - Math.floor(Math.max(0, floor - 5) / 5) * 0.05)

const BOONS: readonly Boon[] = [
  { id: 'heart', name: 'Trà nóng', say: 'Hồi một tim.' },
  { id: 'meter', name: 'Nước tăng lực', say: 'Overdrive đầy thêm một nửa.' },
  { id: 'linter', name: 'Linter', say: 'Mang theo: gạch bỏ một đáp án sai.' },
  { id: 'coffee', name: 'Cà phê', say: 'Mang theo: thêm 12 giây cho một câu.' },
]
/** Ba món chọn một. Còn đủ tim thì không mời trà. */
export function boons(hearts: number, max: number, rng: Rng): Boon[] {
  const all = BOONS.filter((b) => b.id !== 'heart' || hearts < max)
  const heart = all.find((b) => b.id === 'heart')
  const rest = rng.shuffle(all.filter((b) => b !== heart))
  return heart ? [heart, ...rest.slice(0, 2)] : rest.slice(0, 3)
}
