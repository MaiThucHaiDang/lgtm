import { catalog } from '../content'
import { bonusOf } from '../content/shop'
import { stamp } from '../engine/daily'
import { chests, dayQuests, rewards, weekQuests, type Go, type Tally } from '../engine/quests'
import { earnAll } from '../engine/wallet'
import { dayOf } from './calendar'
import type { Save } from './index'
import { count, fresh, total } from './quests'

export interface Pay { key: string; amount: number; label: string }
export interface Got { label: string; coins: number }

const CLIMB_MIN = 5
const NEW_LEFT = 12
/** Chỗ nào người chơi đã vào được thì nhiệm vụ mới nhắc tới. */
export function openDoors(s: Save): Set<Go> {
  const known = Object.entries(s.levels).filter(([id, l]) => /^\d\d-\d\d$/.test(id) && (l.learned || l.wins)).length
  const open = new Set<Go>(['learn', 'fight', 'viva', 'critique', 'trip', 'listen', 'exam'])
  if (known >= 1) open.add('ambush')
  if (known >= CLIMB_MIN) open.add('climb')
  // Còn đủ boss chưa hạ thì tuần này mới giao việc hạ boss mới, để rương tuần lúc nào cũng mở được.
  if (catalog.filter((l) => !s.levels[l.id]?.wins).length >= NEW_LEFT) open.add('newfight')
  return open
}

/** Bảng nhiệm vụ đang chạy, kèm số đã đếm được. */
export function board(s: Save, now: Date) {
  const day = dayOf(now)
  const q = fresh(s.quests, day)
  // Danh sách chốt từ lúc mở ngày, mở tuần: học thêm một màn không làm nhiệm vụ đang dở bị đổi.
  const open = openDoors(s)
  const day0 = q.dayDoors ? new Set(q.dayDoors) : open
  const week0 = q.weekDoors ? new Set(q.weekDoors) : open
  return { day: q.day, week: q.week, dayLines: dayQuests(q.day, day0), weekLines: weekQuests(q.week, week0), dayTally: total(q.byDay), weekTally: total(q.byWeek) }
}

/**
 * Cửa duy nhất để nhận tiền: ghi việc vừa làm, trả các khoản thưởng, rồi xem có nhiệm vụ nào vừa xong.
 * Trang phục đang mặc nhân thêm vào mọi khoản. Khoản đã nhận rồi thì sổ tự bỏ qua.
 */
export function progress(save: Save, now: Date, act: { change?: (s: Save) => Save; tally?: Tally; pays?: readonly Pay[] }): { save: Save; got: Got[]; done: Got[] } {
  const day = dayOf(now)
  const more = act.tally ?? {}
  const s = act.change ? act.change(save) : save
  const next: Save = { ...s, quests: count(s.quests, day, s.device, more, [...openDoors(save)]), ...(Object.values(more).some((n) => n > 0) ? { daily: stamp(s.daily, day) } : {}) }
  const k = 1 + bonusOf(s.worn) / 100
  const boosted = (items: readonly Pay[]) => items.map((i) => ({ ...i, amount: i.amount * k }))
  const a = earnAll(next.wallet, boosted(act.pays ?? []))
  const b = board(next, now)
  // Bản cũ chỉ có một rương mỗi ngày, mỗi tuần: đã nhận rương đó thì coi như đủ ba nấc.
  const boxes = (scope: 'day' | 'week', at: number, lines: readonly unknown[][]) => (`${scope}:${at}:chest` in next.wallet.income ? [] : chests(scope, at, lines.flat().length))
  const quests = [
    ...rewards(b.dayLines, b.dayTally, boxes('day', b.day, b.dayLines)),
    ...rewards(b.weekLines, b.weekTally, boxes('week', b.week, b.weekLines)),
  ]
  const c = earnAll(a.ledger, boosted(quests))
  return { save: { ...next, wallet: c.ledger }, got: a.got, done: c.got }
}
