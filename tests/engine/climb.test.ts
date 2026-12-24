import { describe, expect, test } from 'vitest'
import { catalog } from '../../src/content'
import { createBattle, step } from '../../src/engine/battle'
import { boons, climbOrder, climbPace, floorLevel } from '../../src/engine/climb'
import { solution } from '../../src/engine/judges'
import { Rng } from '../../src/engine/rng'

const levels = await Promise.all(catalog.map((l) => l.load()))

describe('leo tháp đêm', () => {
  test('màn nào cũng dựng được thành một tầng đánh được, tim mang theo từ tầng trước', () => {
    for (const l of levels) {
      const floor = floorLevel(l, 1, new Rng(1))
      expect(floor.phases[0]!.pool.length, l.id).toBeGreaterThan(5)
      let s = createBattle(floor, { seed: 1, startAt: 'boss', carry: { hearts: 2, meter: 40 } }).state
      expect(s).toMatchObject({ hearts: 2, maxHearts: 5, meter: 40, stage: 'boss' })
      for (let i = 0; i < 40 && s.status !== 'won'; i++) s = step(s, s.status === 'asking' ? { type: 'answer', answer: solution(s.current!.q) } : s.status === 'counter' && !s.counter!.done ? { type: 'counter', pick: '' } : { type: 'next' }).state
      expect(s.status, l.id).toBe('won')
    }
  })
  test('chỗ yếu lên trước', () => {
    const [a, b] = [levels[0]!, levels[2]!]
    const cards = Object.fromEntries([...a.teaches.map((id) => [id, { box: 5, due: 9e15, seen: 9, wrong: 0 }]), ...b.teaches.map((id) => [id, { box: 1, due: 0, seen: 3, wrong: 3 }])])
    for (let seed = 0; seed < 20; seed++) expect(climbOrder([a, b], cards, 1, new Rng(seed))[0]!.id).toBe(b.id)
  })
  test('ba món quà khác nhau; mất tim thì luôn có trà', () => {
    for (let seed = 0; seed < 20; seed++) {
      expect(new Set(boons(3, 5, new Rng(seed)).map((x) => x.id)).size).toBe(3)
      expect(boons(3, 5, new Rng(seed))[0]!.id).toBe('heart')
      expect(boons(5, 5, new Rng(seed)).map((x) => x.id)).not.toContain('heart')
    }
  })
  test('càng cao càng nhanh, nhưng có sàn', () => {
    expect([1, 9, 10, 20, 90].map(climbPace)).toEqual([1, 1, 0.95, 0.85, 0.75])
  })
})
