/** Ba việc mỗi ngày: học một màn mới, nhớ lại bằng một trận ôn, tự nói ra ở Phòng vấn đáp. */
export const TASKS = [
  { id: 'learn', coins: 40 },
  { id: 'ambush', coins: 30 },
  { id: 'viva', coins: 30 },
] as const
export type TaskId = (typeof TASKS)[number]['id']
export const CHEST = 50
/** Mỗi tuần hai lượt nghỉ: bận một hôm thì chuỗi vẫn còn. */
const RESTS = 2

export interface Daily {
  day: number
  done: readonly TaskId[]
  streak: number
  best: number
  total: number
  /** Những ngày đã có học, để in tem lịch. */
  stamps: readonly number[]
}

export const emptyDaily = (day: number): Daily => ({ day, done: [], streak: 0, best: 0, total: 0, stamps: [] })

const restsUsed = (stamps: readonly number[], from: number, to: number) => {
  let gaps = 0
  for (let d = from; d < to; d++) if (!stamps.includes(d)) gaps++
  return gaps
}

/** Chuỗi còn sống không khi mở game vào ngày `day`. Đồng hồ bị chỉnh lùi thì giữ nguyên mọi thứ. */
export function today(old: Daily | undefined, day: number): Daily {
  if (!old) return emptyDaily(day)
  if (day <= old.day) return old
  const last = old.stamps.at(-1)
  const missed = last === undefined ? 0 : day - last - 1
  const alive = missed <= RESTS && restsUsed(old.stamps, Math.max(day - 7, old.stamps[0] ?? day), day) <= RESTS
  return { ...old, day, done: [], streak: alive ? old.streak : 0 }
}

/** Làm xong một việc. Việc đã làm hôm nay rồi thì không thưởng thêm. */
export function complete(old: Daily | undefined, task: TaskId, day: number): { daily: Daily; coins: number } {
  const d = today(old, day)
  if (d.done.includes(task)) return { daily: d, coins: 0 }
  const done = [...d.done, task]
  const first = !d.stamps.includes(d.day)
  const streak = first ? d.streak + 1 : d.streak
  const coins = TASKS.find((t) => t.id === task)!.coins + (done.length === TASKS.length ? CHEST : 0)
  return {
    daily: { ...d, done, streak, best: Math.max(d.best, streak), total: d.total + (first ? 1 : 0), stamps: first ? [...d.stamps, d.day].slice(-60) : d.stamps },
    coins,
  }
}
