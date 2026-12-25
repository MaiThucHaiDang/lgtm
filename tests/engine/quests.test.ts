import { expect, test } from 'vitest'
import { current, dayQuests, isDone, rewards, weekQuests, type Go } from '../../src/engine/quests'

const all = new Set<Go>(['learn', 'fight', 'ambush', 'viva', 'critique', 'trip', 'listen', 'climb', 'exam'])

test('cùng ngày thì máy nào cũng ra một danh sách, hôm sau thì khác', () => {
  expect(dayQuests(100, all)).toEqual(dayQuests(100, all))
  const kinds = new Set(Array.from({ length: 10 }, (_, d) => dayQuests(d, all).map((l) => l[0]!.stat).join()))
  expect(kinds.size).toBeGreaterThan(4)
})
test('mỗi ngày bảy nhánh, bậc sau khó hơn và thưởng nhiều hơn bậc trước; mã không trùng', () => {
  for (let d = 0; d < 60; d++) {
    const lines = [...dayQuests(d, all), ...weekQuests(d, all)]
    expect(dayQuests(d, all)).toHaveLength(7)
    expect(weekQuests(d, all)).toHaveLength(5)
    const ids = lines.flat().map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const l of lines) for (let i = 1; i < l.length; i++) { expect(l[i]!.goal).toBeGreaterThan(l[i - 1]!.goal); expect(l[i]!.coins).toBeGreaterThan(l[i - 1]!.coins) }
  }
})
test('chỗ chưa mở thì không giao việc ở đó', () => {
  const open = new Set<Go>(['learn', 'fight', 'viva', 'listen'])
  for (let d = 0; d < 30; d++) expect(dayQuests(d, open).flat().every((q) => open.has(q.go))).toBe(true)
})
test('bậc đang làm, và rương chỉ mở khi xong hết', () => {
  const [line] = dayQuests(1, all)
  expect(current(line!, { right: 12 }).goal).toBe(30)
  expect(isDone(line![0]!, { right: 12 })).toBe(true)
  const chest = { key: 'c', amount: 60, label: 'rương' }
  expect(rewards([line!], { right: 60 }, chest)).toHaveLength(3)
  expect(rewards([line!], { right: 100 }, chest).at(-1)).toBe(chest)
})
