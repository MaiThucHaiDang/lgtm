import { expect, test } from 'vitest'
import { catalog } from '../../src/content'
import { createBattle, step, type BattleState } from '../../src/engine/battle'
import { solution } from '../../src/engine/judges'
import { Rng } from '../../src/engine/rng'
import { CHANGES, LGTM, SLIPS, stampTrick } from '../../src/engine/stamp'

test('màn nào cũng dựng được chồng phiếu: có bài đúng, có bài sai, dấu đúng khớp với đáp án', async () => {
  for (const level of await Promise.all(catalog.map((l) => l.load()))) {
    for (let seed = 1; seed < 6; seed++) {
      const pile = stampTrick(level, new Set(), new Rng(seed * 977))
      expect(pile, level.id).not.toBeNull()
      expect(pile!.slips).toHaveLength(SLIPS)
      const bins = pile!.trick.cards.map((c) => c.bin)
      expect(new Set(bins), level.id).toEqual(new Set([LGTM, CHANGES]))
      pile!.slips.forEach(({ q, claim }, i) => {
        expect(bins[i]).toBe(claim === q.answer ? LGTM : CHANGES)
        expect(pile!.trick.cards[i]!.why, q.id).toBeTruthy()
      })
    }
  }
})

test('chồng phiếu ra đúng một lần ở đầu pha cuối, đóng sai không mất tim, không kết liễu được boss', async () => {
  const level = await catalog.find((l) => l.id === '09-02')!.load()
  const play = (good: boolean) => {
    let s: BattleState = createBattle(level, { seed: 5, stamps: true }).state
    let stamped = 0
    for (let i = 0; i < 300 && s.status !== 'won'; i++) {
      const v = s.volley
      if (s.status === 'trick' && v) {
        expect(s.index).toBe(level.phases.length - 1)
        expect(v.slips).toHaveLength(SLIPS)
        if (v.picked.length > v.at) s = step(s, { type: 'next' }).state
        else { stamped++; s = step(s, { type: 'throw', bin: good ? v.cards[v.at]!.bin : 1 - v.cards[v.at]!.bin }).state }
        expect(s.hp).toBeGreaterThan(0)
      } else s = step(s, s.status === 'asking' ? { type: 'answer', answer: solution(s.current!.q) } : s.status === 'counter' && !s.counter!.done ? { type: 'counter', pick: '' } : { type: 'next' }).state
    }
    expect(s).toMatchObject({ status: 'won', hearts: 5 })
    expect(stamped).toBe(SLIPS)
  }
  play(true)
  play(false)
})
