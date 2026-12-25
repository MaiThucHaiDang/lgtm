import { expect, test } from 'vitest'
import { existsSync } from 'node:fs'
import { catalog } from '../../src/content'
import { FEATS } from '../../src/content/feats'
import { emptySave, type LevelRecord, type Save } from '../../src/save'
import { allMedals, award, cabinets, hang, waiting } from '../../src/save/medals'
import { mergeSave } from '../../src/save/merge'

const level = (r: Partial<LevelRecord>): LevelRecord => ({ stars: 1, wins: 1, lossStreak: 0, bestCombo: 0, seconds: 0, ...r })
const beat = (s: Save, id: string, r: Partial<LevelRecord> = {}): Save => ({ ...s, levels: { ...s.levels, [id]: level(r) } })
const tier = (s: Save, id: string) => allMedals(s).find((m) => m.id === id)!.tier

test('mỗi màn một huy chương, cộng các huy chương thành tích, và cái nào cũng có ảnh', () => {
  const all = allMedals(emptySave())
  for (const l of catalog) expect(all.some((m) => m.level === l.id), l.id).toBe(true)
  expect(all.filter((m) => m.feat)).toHaveLength(FEATS.length)
  expect(new Set(all.map((m) => m.id)).size).toBe(all.length)
  for (const m of all) expect(existsSync(new URL(`../../src/arena/art/medals/${m.art}.webp`, import.meta.url)), m.art).toBe(true)
  expect(all.every((m) => m.tier === 0 && m.hung === 0)).toBe(true)
})
test('chưa thắng trận thật thì vẫn đen, thắng thì bậc theo số sao, chế độ Khó là pha lê', () => {
  const s = emptySave()
  expect(tier(beat(s, '01-01', { wins: 0, learned: 1 }), 'boss:01-01')).toBe(0)
  expect([1, 2, 3].map((stars) => tier(beat(s, '01-01', { stars }), 'boss:01-01'))).toEqual([1, 2, 3])
  expect(tier(beat(s, '01-01', { stars: 2, hard: true }), 'boss:01-01')).toBe(4)
})
test('thắng thì huy chương vào khay, treo xong thì hết khay, lên bậc thì vào khay lại', () => {
  const a = emptySave()
  const first = award(a, beat(a, '01-01'), 1000)
  expect(first.won.map((m) => m.id)).toEqual(['boss:01-01'])
  expect(waiting(allMedals(first.save))).toHaveLength(1)
  const up = hang(first.save, waiting(allMedals(first.save)))
  expect(waiting(allMedals(up))).toEqual([])
  expect(up.medals!['boss:01-01']).toEqual({ tier: 1, at: 1000, hung: 1 })
  expect(award(up, beat(up, '01-01', { wins: 2 }), 2000).won).toEqual([])
  const gold = award(up, beat(up, '01-01', { stars: 3 }), 3000)
  expect(gold.won).toHaveLength(1)
  expect(gold.save.medals!['boss:01-01']).toEqual({ tier: 3, at: 3000, hung: 1 })
})
test('đã được thì không mất khi số đếm tụt lại', () => {
  const card = { box: 4, due: 0, seen: 4, wrong: 0 }
  const s = emptySave()
  const know = award(s, { ...s, cards: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`c${i}`, card])) }, 5).save
  expect(tier(know, 'feat:memory')).toBe(1)
  expect(tier({ ...know, cards: {} }, 'feat:memory')).toBe(1)
})
test('hạ hết boss của một màn lớn thì được Người Vẽ Bản Đồ', () => {
  const w1 = cabinets(emptySave())[1]!.medals.map((m) => m.level!)
  const all = w1.reduce((s, id) => beat(s, id), emptySave())
  expect(tier(all, 'feat:worlds')).toBe(1)
  expect(tier(beat(all, w1[0]!, { wins: 0 }), 'feat:worlds')).toBe(0)
})
test('gộp hai máy: giữ bậc cao hơn, ngày sớm hơn, và cái đã treo vẫn treo', () => {
  const a = { ...emptySave(), medals: { x: { tier: 2, at: 50, hung: 0 }, y: { tier: 1, at: 9, hung: 1 } } }
  const b = { ...emptySave(), medals: { x: { tier: 2, at: 30, hung: 2 }, y: { tier: 3, at: 70, hung: 0 } } }
  const want = { x: { tier: 2, at: 30, hung: 2 }, y: { tier: 3, at: 70, hung: 1 } }
  expect(mergeSave(a, b).medals).toEqual(want)
  expect(mergeSave(b, a).medals).toEqual(want)
})
