/** Mỗi tuần hai lượt nghỉ: bận một hôm thì chuỗi vẫn còn. */
const RESTS = 2

export interface Daily {
  day: number
  streak: number
  best: number
  total: number
  /** Những ngày đã có học, để in tem lịch. */
  stamps: readonly number[]
}

export const emptyDaily = (day: number): Daily => ({ day, streak: 0, best: 0, total: 0, stamps: [] })

const restsUsed = (stamps: readonly number[], from: number, to: number) => {
  let gaps = 0
  for (let d = from; d < to; d++) if (!stamps.includes(d)) gaps++
  return gaps
}

/** Ngày đầu tiên của chuỗi đang chạy. */
export const streakStart = (d: Pick<Daily, 'stamps' | 'streak'>, day: number) => d.stamps.at(-Math.max(1, d.streak)) ?? d.stamps[0] ?? day

/** Chuỗi còn sống không khi mở game vào ngày `day`. Đồng hồ bị chỉnh lùi thì giữ nguyên mọi thứ. */
export function today(old: Daily | undefined, day: number): Daily {
  if (!old) return emptyDaily(day)
  if (day <= old.day) return old
  const last = old.stamps.at(-1)
  const missed = last === undefined ? 0 : day - last - 1
  // Chỉ soi những ngày trống trong chuỗi đang chạy: ngày nghỉ của chuỗi cũ thì đã trả giá rồi.
  const alive = missed <= RESTS && restsUsed(old.stamps, Math.max(day - 7, streakStart(old, day)), day) <= RESTS
  return { ...old, day, streak: alive ? old.streak : 0 }
}

/** Hôm nay có học. Gọi nhiều lần trong ngày thì vẫn chỉ đóng một dấu. */
export function stamp(old: Daily | undefined, day: number): Daily {
  const d = today(old, day)
  if (d.stamps.includes(d.day)) return d
  const streak = d.streak + 1
  return { ...d, streak, best: Math.max(d.best, streak), total: d.total + 1, stamps: [...d.stamps, d.day].slice(-60) }
}

/** Gộp lịch của hai máy: dấu của máy nào cũng được tính. */
export function mergeDaily(a: Daily | undefined, b: Daily | undefined): Daily | undefined {
  if (!a || !b) return a ?? b
  const stamps = [...new Set([...a.stamps, ...b.stamps])].sort((x, y) => x - y).slice(-60)
  const [old, late] = a.day <= b.day ? [a, b] : [b, a]
  // Dấu ghép từ hai máy có thể nối liền một chuỗi mà từng máy tưởng đã đứt: đếm lại từ dấu đầu tiên.
  const rebuilt = stamps.reduce<Daily | undefined>((d, day) => stamp(d, day), undefined)
  const streak = Math.max(rebuilt?.streak ?? 0, late.streak, old.day === late.day ? old.streak : 0)
  return { day: late.day, stamps, streak: today(rebuilt && { ...rebuilt, streak }, late.day).streak, best: Math.max(a.best, b.best, streak), total: Math.max(a.total, b.total, stamps.length) }
}
