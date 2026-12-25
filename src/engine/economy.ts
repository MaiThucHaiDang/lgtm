export interface Tally {
  hearts: number
  correct: number
  answered: number
  solutionsSeen: number
  maxCombo: number
  crits: number
  /** Số đồ dùng đã xài. Có xài thì trận đó tối đa 2 sao. */
  items?: number
  /** Bẻ được lời boss cãi, ném gói trúng rổ: đếm cho nhiệm vụ. */
  counters?: number
  packets?: number
}

export const accuracy = (t: Tally) => (t.answered === 0 ? 0 : t.correct / t.answered)

/** 1 sao: thắng. 2 sao: còn từ 3 tim. 3 sao: thêm không xem lời giải và chính xác từ 90%. */
export function stars(t: Tally): 1 | 2 | 3 {
  if (t.hearts < 3) return 1
  return t.solutionsSeen === 0 && !t.items && accuracy(t) >= 0.9 ? 3 : 2
}

/** Tiền chỉ có ở lần đầu qua màn (mã khoản thu giữ việc đó, xem `wallet.ts`). Đánh lại thì được sao, thẻ nhớ và nhiệm vụ. */
export const LESSON_COINS = 50
export const LISTEN_COINS = 80
export const winCoins = (t: Tally, boss: boolean) => (boss ? 200 : 70) + stars(t) * 15 + t.crits * 2 + Math.min(t.maxCombo, 20)
