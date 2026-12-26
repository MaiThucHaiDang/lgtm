/** Hộp Leitner: đúng không cần lời giải thì lên hộp, sai thì về hộp 1. */
export const BOX_DAYS = [1, 2, 4, 7, 15] as const
const DAY = 86_400_000

export interface Card {
  box: number // 1..5
  due: number // mốc thời gian, ms
  seen: number
  wrong: number
  /** Hẹn gốc khi chưa bị ngày thi kéo lại gần; đổi hay xoá ngày thi thì tính lại từ đây. */
  full?: number
}

/** Sắp thi thì ôn dày hơn: khoảng cách không quá một phần tư số ngày còn lại. Chưa đặt ngày thi, hoặc thi xong rồi, thì theo lịch thường. */
export const spacing = (days: number, left: number | null) => (left === null || left <= 0 ? days : Math.min(days, Math.max(1, Math.round(left / 4))))
/** Vừa đặt ngày thi: những thẻ hẹn quá xa thì kéo về cho kịp ôn. */
export const pullIn = (cards: Readonly<Record<string, Card>>, now: number, left: number | null): Record<string, Card> =>
  Object.fromEntries(Object.entries(cards).map(([id, { full, ...c }]) => {
    const own = full ?? c.due
    const due = Math.min(own, now + spacing(BOX_DAYS.at(-1)!, left) * DAY)
    return [id, { ...c, due, ...(due < own ? { full: own } : {}) }]
  }))

export function review(card: Card | undefined, correct: boolean, now: number, left: number | null = null): Card {
  const before = card ?? { box: 0, due: 0, seen: 0, wrong: 0 }
  // Trong cùng một ngày, đúng nhiều lần chỉ được lên một hộp: nhớ hôm nay chưa phải là nhớ lâu.
  const early = card !== undefined && now < card.due
  const box = !correct ? 1 : early ? before.box : Math.min(before.box + 1, BOX_DAYS.length)
  const keep = correct && early
  const own = keep ? (before.full ?? before.due) : now + BOX_DAYS[box - 1]! * DAY
  const due = keep ? before.due : now + spacing(BOX_DAYS[box - 1]!, left) * DAY
  return {
    box, due, ...(due < own ? { full: own } : {}),
    seen: before.seen + 1,
    wrong: before.wrong + (correct ? 0 : 1),
  }
}
