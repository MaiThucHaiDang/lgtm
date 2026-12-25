import { addTally, type Stat, type Tally } from '../engine/quests'

/** Số đếm của ngày và tuần đang chạy, ghi riêng từng máy rồi mới cộng lại. */
export interface Quests { day: number; week: number; byDay: Record<string, Tally>; byWeek: Record<string, Tally> }

/** Tuần tính từ thứ Hai. Ngày 0 (1/1/1970) là thứ Năm. */
export const weekOf = (day: number) => Math.floor((day + 3) / 7)
export const weekEnds = (day: number) => (weekOf(day) + 1) * 7 - 3 - day

export function fresh(q: Quests | undefined, day: number): Quests {
  const week = weekOf(day)
  if (!q) return { day, week, byDay: {}, byWeek: {} }
  // Đồng hồ bị chỉnh lùi thì giữ nguyên ngày cũ, không cho làm lại nhiệm vụ.
  if (day < q.day) return q
  return { day, week, byDay: day === q.day ? q.byDay : {}, byWeek: week === q.week ? q.byWeek : {} }
}

export function count(q: Quests | undefined, day: number, device: string, more: Tally): Quests {
  const f = fresh(q, day)
  return { ...f, byDay: { ...f.byDay, [device]: addTally(f.byDay[device] ?? {}, more) }, byWeek: { ...f.byWeek, [device]: addTally(f.byWeek[device] ?? {}, more) } }
}
export const total = (by: Record<string, Tally>): Tally => Object.values(by).reduce(addTally, {})

const larger = (a: Tally, b: Tally): Tally => {
  const out: Tally = { ...a }
  for (const [k, v] of Object.entries(b) as [Stat, number][]) out[k] = Math.max(out[k] ?? 0, v)
  return out
}
const mergeBy = (a: Record<string, Tally>, b: Record<string, Tally>) => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = larger(out[k] ?? {}, v)
  return out
}
export function mergeQuests(a: Quests | undefined, b: Quests | undefined): Quests | undefined {
  if (!a || !b) return a ?? b
  const day = Math.max(a.day, b.day)
  const [x, y] = [fresh(a, day), fresh(b, day)]
  return { day, week: x.week, byDay: mergeBy(x.byDay, y.byDay), byWeek: mergeBy(x.byWeek, y.byWeek) }
}
