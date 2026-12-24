/** Hộp Leitner: đúng không cần lời giải thì lên hộp, sai thì về hộp 1. */
export const BOX_DAYS = [1, 2, 4, 7, 15] as const
const DAY = 86_400_000

export interface Card {
  box: number // 1..5
  due: number // mốc thời gian, ms
  seen: number
  wrong: number
}

export function review(card: Card | undefined, correct: boolean, now: number): Card {
  const before = card ?? { box: 0, due: 0, seen: 0, wrong: 0 }
  // Trong cùng một ngày, đúng nhiều lần chỉ được lên một hộp: nhớ hôm nay chưa phải là nhớ lâu.
  const early = card !== undefined && now < card.due
  const box = !correct ? 1 : early ? before.box : Math.min(before.box + 1, BOX_DAYS.length)
  return {
    box,
    due: correct && early ? before.due : now + BOX_DAYS[box - 1]! * DAY,
    seen: before.seen + 1,
    wrong: before.wrong + (correct ? 0 : 1),
  }
}
