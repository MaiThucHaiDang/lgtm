import { addTally, type Go, type Stat, type Tally } from '../engine/quests'

/** Số đếm của ngày và tuần đang chạy, ghi riêng từng máy rồi mới cộng lại. */
export interface Quests { day: number; week: number; byDay: Record<string, Tally>; byWeek: Record<string, Tally>; /** Những phòng đã mở lúc bắt đầu ngày, tuần. */ dayDoors?: Go[]; weekDoors?: Go[] }

/** Tuần tính từ thứ Hai. Ngày 0 (1/1/1970) là thứ Năm. */
export const weekOf = (day: number) => Math.floor((day + 3) / 7)
export const weekEnds = (day: number) => (weekOf(day) + 1) * 7 - 3 - day

export function fresh(q: Quests | undefined, day: number): Quests {
  const week = weekOf(day)
  if (!q) return { day, week, byDay: {}, byWeek: {} }
  // Đồng hồ bị chỉnh lùi thì giữ nguyên ngày cũ, không cho làm lại nhiệm vụ.
  if (day < q.day) return q
  return { day, week, byDay: day === q.day ? q.byDay : {}, byWeek: week === q.week ? q.byWeek : {}, ...(day === q.day && q.dayDoors ? { dayDoors: q.dayDoors } : {}), ...(week === q.week && q.weekDoors ? { weekDoors: q.weekDoors } : {}) }
}

export function count(q: Quests | undefined, day: number, device: string, more: Tally, doors: Go[]): Quests {
  const f = fresh(q, day)
  return { ...f, dayDoors: f.dayDoors ?? doors, weekDoors: f.weekDoors ?? doors, byDay: { ...f.byDay, [device]: addTally(f.byDay[device] ?? {}, more) }, byWeek: { ...f.byWeek, [device]: addTally(f.byWeek[device] ?? {}, more) } }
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
  // Hai máy chốt khác nhau thì lấy bên mở nhiều phòng hơn, để gộp theo thứ tự nào cũng ra một kết quả.
  const doors = (k: 'dayDoors' | 'weekDoors') => { const [p, r] = [x[k], y[k]]; const best = !p || !r ? p ?? r : p.length > r.length || (p.length === r.length && p.join() <= r.join()) ? p : r; return best ? { [k]: best } : {} }
  return { day, week: x.week, byDay: mergeBy(x.byDay, y.byDay), byWeek: mergeBy(x.byWeek, y.byWeek), ...doors('dayDoors'), ...doors('weekDoors') }
}
