export interface Tally {
  hearts: number
  correct: number
  answered: number
  solutionsSeen: number
  maxCombo: number
  crits: number
  /** Số đồ dùng đã xài. Có xài thì trận đó tối đa 2 sao. */
  items?: number
}

export const accuracy = (t: Tally) => (t.answered === 0 ? 0 : t.correct / t.answered)

/** 1 sao: thắng. 2 sao: còn từ 3 tim. 3 sao: thêm không xem lời giải và chính xác từ 90%. */
export function stars(t: Tally): 1 | 2 | 3 {
  if (t.hearts < 3) return 1
  return t.solutionsSeen === 0 && !t.items && accuracy(t) >= 0.9 ? 3 : 2
}

/** Tiền cho phần Học rồi đánh. Sao thì để dành cho trận thật: học xong được đúng 1 sao. */
export const lessonCoins = (firstTime: boolean) => (firstTime ? 50 : 10)

/** Tiền thưởng. Chơi lại vẫn có tiền nhưng ít hơn, để màn mới luôn đáng hơn. */
export function coins(t: Tally, firstWin: boolean): number {
  const base = firstWin ? 60 : 20
  return base + stars(t) * 10 + t.crits * 2 + Math.min(t.maxCombo, 20)
}
