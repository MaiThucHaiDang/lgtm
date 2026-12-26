import { expect, test } from 'vitest'
import { conceptById } from '../../src/content/concepts'
import { trips } from '../../src/content/trips'
import { Rng } from '../../src/engine/rng'
import { choices, tellScore, tripScore } from '../../src/engine/trip'

test('mỗi chuyến đủ trạm, đủ chỗ hỏng, đi qua cả bốn làn', () => {
  for (const t of trips) {
    expect(t.stops.length, t.id).toBeGreaterThanOrEqual(8)
    expect(new Set(t.stops.map((s) => s.lane)).size, t.id).toBe(4)
    expect(t.breaks.length, t.id).toBeGreaterThanOrEqual(4)
    expect(new Set(t.breaks.map((b) => b.at)).size, t.id).toBe(t.breaks.length)
    for (const b of t.breaks) expect(t.stops[b.at], t.id).toBeDefined()
    for (const s of t.stops) { expect(s.code.length, s.code).toBeLessThanOrEqual(32); expect(s.does.split(' ').length, s.does).toBeLessThanOrEqual(16) }
    for (const c of t.concepts) expect(conceptById.has(c), c).toBe(true)
  }
})
test('lúc nào cũng có trạm đúng trong ba lựa chọn, không mời trạm đã qua', () => {
  for (const t of trips) for (const at of t.stops.keys()) {
    const c = choices(t, at, new Rng(at))
    expect(c).toContain(at)
    expect(c.every((i) => i >= at)).toBe(true)
    expect(new Set(c).size).toBe(Math.min(3, t.stops.length - at))
  }
})
test('điểm', () => {
  expect([tripScore(8, 0, 3, 0), tripScore(8, 4, 3, 3), tripScore(8, 20, 3, 20)]).toEqual([10, 5, 0])
})
test('kể lại: nhắc đủ trạm thì 10 điểm', () => {
  expect([tellScore(8, 8), tellScore(8, 4), tellScore(9, 6), tellScore(8, 0)]).toEqual([10, 5, 6.7, 0])
})
