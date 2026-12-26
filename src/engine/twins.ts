import type { Level } from '../content/schema'
import type { Trick } from '../content/tricks/types'
import type { Twin } from '../content/twins'
import { need } from './ambush'
import type { Rng } from './rng'
import type { Card } from './srs'

const SHOUTS = ['Hai đứa ta giống nhau như đúc! Đố ngươi gọi đúng tên!', 'Nhìn kỹ đi! Ai là anh, ai là em nào?', 'Ta tráo rổ đây! Nhầm một cái là ta cười to!'] as const
/** Bốc trong mấy cặp cần ôn nhất, để đêm nào cũng gặp cặp khác. */
const TOP = 3

/** Chiêu Cặp Song Sinh cho trận Phục Kích. Chỉ lấy cặp mà người chơi đã học cả hai bên; không có thì trả undefined. */
export function twinTrick(twins: readonly Twin[], learned: readonly Pick<Level, 'teaches'>[], cards: Readonly<Record<string, Card>>, now: number, rng: Rng): Trick | undefined {
  const known = new Set(learned.flatMap((l) => l.teaches))
  const ready = twins.filter((t) => t.sides.every((x) => known.has(x.concept)))
  if (ready.length === 0) return undefined
  // Cộng cả hai bên: yếu một bên cũng đủ để lẫn hai bên với nhau.
  const weight = (t: Twin) => t.sides.reduce((sum, x) => sum + need(cards[x.concept], now), 0)
  const twin = rng.pick(rng.shuffle(ready).sort((a, b) => weight(b) - weight(a)).slice(0, TOP))
  return {
    name: 'Cặp Song Sinh',
    shout: rng.pick(SHOUTS),
    task: twin.task,
    bins: twin.sides.map((x) => x.name),
    cards: twin.sides.flatMap((x, bin) => x.cases.map((c) => ({ ...c, bin }))),
    apart: twin.apart,
    concepts: twin.sides.map((x) => x.concept),
  }
}
