import { balance, pay, type Ledger } from './wallet'

/** Sao Hạng: mua bằng xu, sao sau đắt hơn sao trước. 5, 8, 15, 26, 41, 60… */
export const starPrice = (n: number) => 2 * n * n - 3 * n + 6
const KEY = /^star:(\d+)$/

export const rankStars = (l: Ledger) => Object.keys(l.spend).filter((k) => KEY.test(k)).length

export function buyStar(l: Ledger): Ledger | null {
  const n = rankStars(l) + 1
  return pay(l, `star:${n}`, starPrice(n))
}
/** Với số xu đang có thì mua liền được mấy sao, tốn bao nhiêu. */
export function affordable(l: Ledger): { count: number; cost: number } {
  let left = balance(l)
  let n = rankStars(l) + 1
  let cost = 0
  let count = 0
  for (; left >= starPrice(n); n++) { left -= starPrice(n); cost += starPrice(n); count++ }
  return { count, cost }
}

export interface Tier { from: number; name: string; color: string; say: string }
export const TIERS: readonly Tier[] = [
  { from: 0, name: 'Tập Sự', color: '#8fa0d8', say: 'Mới vào nghề, ai cũng từng vậy.' },
  { from: 3, name: 'Thợ Sửa Lỗi', color: '#cf8f5a', say: 'Bug nhỏ thấy bạn là né.' },
  { from: 8, name: 'Người Review', color: '#c9d4ea', say: 'Đọc diff nhanh như đọc truyện.' },
  { from: 14, name: 'Thợ Cả', color: '#ffc857', say: 'Cả nhóm hỏi ý bạn trước khi merge.' },
  { from: 21, name: 'Kiến Trúc Sư', color: '#4fe3d0', say: 'Vẽ một cái là app đứng vững.' },
  { from: 29, name: 'Người Giữ Main', color: '#6fa8ff', say: 'Không ai push thẳng qua mặt bạn được.' },
  { from: 38, name: 'Huyền Thoại', color: '#c79bff', say: 'Commit của bạn được đóng khung treo tường.' },
  { from: 48, name: 'Thần LGTM', color: '#ff7bd5', say: 'Bạn gật đầu, production chạy.' },
]
export const tierOf = (stars: number) => TIERS.findLast((t) => stars >= t.from)!
export const nextTier = (stars: number) => TIERS.find((t) => t.from > stars)

export interface Row { id: string; name: string; stars: number; /** Lúc chạm tới số sao này. */ at: number }
/** Nhiều sao đứng trên; bằng sao thì ai tới trước đứng trước. */
export const ranked = <T extends Row>(rows: readonly T[]): T[] => [...rows].sort((a, b) => b.stars - a.stars || a.at - b.at || a.id.localeCompare(b.id))
