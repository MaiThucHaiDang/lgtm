import { describe, expect, test } from 'vitest'
import { catalog } from '../../src/content'
import { tricks } from '../../src/content/tricks'
import { createBattle, step, TRICK_CARDS, type BattleState } from '../../src/engine/battle'
import { solution } from '../../src/engine/judges'

const words = (s: string) => s.trim().split(/\s+/).length

describe.each(Object.entries(tricks))('chiêu riêng %s', (id, t) => {
  test('đúng luật viết', () => {
    expect(catalog.some((l) => l.id === id)).toBe(true)
    expect(words(t.name)).toBeLessThanOrEqual(5)
    expect(words(t.shout)).toBeLessThanOrEqual(14)
    expect(words(t.task)).toBeLessThanOrEqual(16)
    expect([2, 3]).toContain(t.bins.length)
    for (const b of t.bins) expect(b.length, b).toBeLessThanOrEqual(14)
    expect(t.cards.length).toBeGreaterThanOrEqual(7)
    expect(t.cards.length).toBeLessThanOrEqual(9)
    expect(new Set(t.cards.map((c) => c.text)).size).toBe(t.cards.length)
    for (const c of t.cards) {
      expect(c.text.length, c.text).toBeLessThanOrEqual(60)
      expect(words(c.why), c.why).toBeLessThanOrEqual(16)
      expect(t.bins[c.bin], c.text).toBeDefined()
    }
    // Rổ nào cũng có ít nhất hai gói, để không đoán bừa một rổ mà trúng hết.
    for (const b of t.bins.keys()) expect(t.cards.filter((c) => c.bin === b).length, t.bins[b]).toBeGreaterThanOrEqual(2)
  })
})

test('chiêu tung đúng một lần ở đầu pha 2; ném sai không mất tim, và không kết liễu được boss', async () => {
  const level = await catalog.find((l) => l.id === '14-03')!.load()
  const play = (good: boolean) => {
    let s: BattleState = createBattle(level, { seed: 3, startAt: 'boss', trick: tricks['14-03'] }).state
    let thrown = 0
    let before = 0
    let after = 0
    for (let i = 0; i < 200 && s.status !== 'won'; i++) {
      const v = s.volley
      if (s.status === 'trick' && v) {
        expect(s.index).toBe(1)
        if (v.picked.length > v.at) { if (v.at === v.cards.length - 1) { before = s.hp; s = step(s, { type: 'next' }).state; after = s.hp } else s = step(s, { type: 'next' }).state } else { thrown++; s = step(s, { type: 'throw', bin: good ? v.cards[v.at]!.bin : 1 - v.cards[v.at]!.bin }).state }
      } else s = step(s, s.status === 'asking' ? { type: 'answer', answer: solution(s.current!.q) } : s.status === 'counter' && !s.counter!.done ? { type: 'counter', pick: '' } : { type: 'next' }).state
    }
    expect(s).toMatchObject({ status: 'won', hearts: 5 })
    expect(thrown).toBe(TRICK_CARDS)
    return before - after
  }
  expect([play(true), play(false)]).toEqual([20, 0])
})
