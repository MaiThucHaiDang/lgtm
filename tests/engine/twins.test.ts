import { expect, test } from 'vitest'
import { catalog } from '../../src/content'
import { twins } from '../../src/content/twins'
import { ambushLevel } from '../../src/engine/ambush'
import { createBattle, step, TRICK_CARDS, type BattleState } from '../../src/engine/battle'
import { solution } from '../../src/engine/judges'
import { Rng } from '../../src/engine/rng'
import { twinTrick } from '../../src/engine/twins'

const DAY = 86_400_000
const pair = (name: string) => twins.find((t) => t.sides[0].name === name)!
const all = [{ teaches: twins.flatMap((t) => t.sides.map((s) => s.concept)) }]
const seeds = Array.from({ length: 30 }, (_, i) => new Rng(i + 1))

test('mới học một bên thì chưa có chiêu; học cả hai bên thì có', () => {
  const [a, b] = pair('400').sides
  expect(twinTrick(twins, [], {}, 0, new Rng(1))).toBeUndefined()
  expect(twinTrick(twins, [{ teaches: [a.concept] }], {}, 0, new Rng(1))).toBeUndefined()
  // Hai bên học ở hai màn khác nhau vẫn tính.
  expect(twinTrick(twins, [{ teaches: [a.concept] }, { teaches: [b.concept] }], {}, 0, new Rng(1))).toMatchObject({ bins: ['400', '409'], concepts: [a.concept, b.concept] })
})

test('ưu tiên cặp có thẻ đến hạn và hay sai, nhưng không đêm nào cũng một cặp', () => {
  const calm = Object.fromEntries(all[0]!.teaches.map((id) => [id, { box: 5, due: 99 * DAY, seen: 6, wrong: 0 }]))
  const weak = ['400', 'Chữ ký', 'Commit'].map(pair)
  const cards = { ...calm, ...Object.fromEntries(weak.flatMap((t) => t.sides.map((s) => [s.concept, { box: 1, due: 0, seen: 5, wrong: 3 }]))) }
  const met = new Set(seeds.map((rng) => twinTrick(twins, all, cards, DAY, rng)!.bins[0]))
  expect([...met].toSorted()).toEqual(['400', 'Chữ ký', 'Commit'])
})

test('gói nào cũng nằm đúng rổ của nó', () => {
  for (const rng of seeds) {
    const t = twinTrick(twins, all, {}, 0, rng)!
    const twin = twins.find((x) => x.apart === t.apart)!
    for (const c of t.cards) expect(twin.sides[c.bin]!.cases.map((x) => x.text)).toContain(c.text)
  }
})

test('trong trận Phục Kích, chiêu tung một lần ở đầu pha 2 và rổ nào cũng có gói', async () => {
  const learned = await Promise.all(['09-02', '09-04', '01-03'].map((id) => catalog.find((l) => l.id === id)!.load()))
  for (const rng of seeds) {
    const level = ambushLevel(learned, {}, 0, rng)!
    let s: BattleState = createBattle(level, { seed: rng.state, trick: twinTrick(twins, learned, {}, 0, rng)! }).state
    let volleys = 0
    for (let i = 0; i < 300 && s.status !== 'won'; i++) {
      const v = s.volley
      if (s.status === 'trick' && v) {
        if (v.at === 0 && v.picked.length === 0) {
          volleys++
          expect([s.stage, s.index, v.cards.length]).toEqual(['boss', 1, TRICK_CARDS])
          for (const bin of [0, 1]) expect(v.cards.filter((c) => c.bin === bin).length).toBeGreaterThanOrEqual(2)
        }
        s = step(s, v.picked.length > v.at ? { type: 'next' } : { type: 'throw', bin: v.cards[v.at]!.bin }).state
      } else s = step(s, s.status === 'asking' ? { type: 'answer', answer: solution(s.current!.q) } : s.status === 'counter' && !s.counter!.done ? { type: 'counter', pick: '' } : { type: 'next' }).state
    }
    expect([s.status, volleys]).toEqual(['won', 1])
  }
})
