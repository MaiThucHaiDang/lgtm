import { expect, test } from 'vitest'
import { affordable, buyStar, ranked, rankStars, starPrice, tierOf, TIERS } from '../../src/engine/rank'
import { balance, mergeLedger, type Ledger } from '../../src/engine/wallet'

const rich = (n: number): Ledger => ({ income: { x: n }, spend: {} })

test('sao sau đắt hơn sao trước: 5, 8, 15, 26…', () => {
  expect([1, 2, 3, 4, 5, 10].map(starPrice)).toEqual([5, 8, 15, 26, 41, 176])
  for (let n = 1; n < 100; n++) expect(starPrice(n + 1)).toBeGreaterThan(starPrice(n))
})
test('mua sao trừ đúng tiền, thiếu tiền thì thôi', () => {
  let l = rich(30)
  for (let i = 0; i < 3; i++) l = buyStar(l) ?? l
  expect([rankStars(l), balance(l), buyStar(l)]).toEqual([3, 2, null])
  expect(affordable(rich(30))).toEqual({ count: 3, cost: 28 })
})
test('hai máy cùng mua sao thứ nhất lúc offline thì gộp lại vẫn là một sao, trả tiền một lần', () => {
  const m = mergeLedger(buyStar(rich(9))!, buyStar(rich(9))!)
  expect([rankStars(m), balance(m)]).toEqual([1, 4])
})
test('nhiều sao đứng trên, bằng sao thì ai tới trước đứng trước', () => {
  const rows = [{ id: 'a', name: 'A', stars: 5, at: 9 }, { id: 'b', name: 'B', stars: 7, at: 20 }, { id: 'c', name: 'C', stars: 5, at: 3 }]
  expect(ranked(rows).map((r) => r.id)).toEqual(['b', 'c', 'a'])
})
test('bậc hạng tăng dần', () => {
  expect(tierOf(0).name).toBe(TIERS[0]!.name)
  expect(tierOf(7).name).toBe('Thợ Sửa Lỗi')
  expect(tierOf(999)).toBe(TIERS.at(-1))
})
