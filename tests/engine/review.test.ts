import { describe, expect, test } from 'vitest'
import { catalog } from '../../src/content'
import { conceptById } from '../../src/content/concepts'
import { ambushLevel } from '../../src/engine/ambush'
import { Rng } from '../../src/engine/rng'
import { pullIn, review } from '../../src/engine/srs'
import { gradeOf, pickTwist, pickViva, twistsFor, vivaCards } from '../../src/engine/viva'

const levels = await Promise.all(catalog.slice(0, 5).map((l) => l.load()))
const DAY = 86_400_000

describe('phòng vấn đáp', () => {
  const all = levels.flatMap((l) => vivaCards(l, conceptById, new Rng(1)))
  test('câu nào cũng có đủ ba phần đáp án và câu hỏi nối tiếp', () => {
    expect(all.length).toBeGreaterThan(20)
    for (const v of all) for (const part of [v.ask, v.what, v.why, v.test, v.follow]) expect(part.length).toBeGreaterThan(5)
  })
  test('khái niệm đến hạn và hay sai được hỏi trước, không trùng khái niệm', () => {
    const weak = all.at(-1)!.concept
    const cards = Object.fromEntries([...new Set(all.map((v) => v.concept))].map((id) => [id, id === weak ? { box: 1, due: 0, seen: 5, wrong: 4 } : { box: 5, due: 99 * DAY, seen: 5, wrong: 0 }]))
    const picked = pickViva(all, cards, DAY, 5, new Rng(3))
    expect(picked[0]!.concept).toBe(weak)
    expect(new Set(picked.map((v) => v.concept)).size).toBe(5)
  })
  test('thang điểm', () => {
    const g = (what: boolean, why: boolean, t: boolean) => gradeOf({ what, why, test: t })
    expect([g(true, true, true), g(true, true, false), g(false, true, true), g(true, false, false), g(false, false, false)]).toEqual(['A', 'B', 'C', 'C', 'D'])
  })
  test('hụt câu hỏi dồn thì chưa tới A; chỉ đỡ được câu hỏi dồn thì mới là C', () => {
    const all3 = { what: true, why: true, test: true }
    const none = { what: false, why: false, test: false }
    expect([gradeOf({ ...all3, twist: true }), gradeOf({ ...all3, twist: false }), gradeOf({ ...none, twist: true }), gradeOf({ ...none, twist: false })]).toEqual(['A', 'B', 'C', 'D'])
  })
  test('câu hỏi dồn không lặp câu vừa hỏi, và lời đáp là của đúng khái niệm', () => {
    const qs = new Map(levels.flatMap((l) => [...l.minions, ...l.phases.flatMap((p) => p.pool)]).map((q) => [q.id, q]))
    for (const v of all) {
      const c = conceptById.get(v.concept)!
      const t = twistsFor(v, levels, c)
      const others = [...qs.values()].filter((q) => q.id !== v.id && q.needs[0] === v.concept)
      expect(t.smell.map((x) => x.answer)).toEqual([c.smell])
      for (const x of t['why-not']) expect(others.some((q) => Object.values(q.whyWrong).includes(x.answer)), x.ask).toBe(true)
      for (const x of t.change) {
        const q = others.find((o) => o.kind === 'spot' && o.code.join() === x.code.join() && o.explain === x.answer)
        expect(q, x.ask).toBeDefined()
        // Thay lại dòng cũ vào chỗ thầy vừa đổi thì phải ra đúng bản đã sửa.
        if (q?.kind === 'spot' && x.marks.length > 0) expect(q.code.toSpliced(x.marks[0]! - 1, x.marks.length, ...x.was)).toEqual(q.fixedCode)
        expect(x.was.length + x.marks.length).toBeGreaterThan(0)
      }
    }
  })
  test('hỏi nhiều lần thì gặp đủ ba kiểu', () => {
    const rich = all.find((v) => Object.values(twistsFor(v, levels, conceptById.get(v.concept)!)).every((l) => l.length > 0))!
    const kinds = Array.from({ length: 40 }, (_, i) => pickTwist(rich, levels, conceptById.get(rich.concept)!, new Rng(i)).kind)
    expect(new Set(kinds).size).toBe(3)
  })
})

describe('phục kích đêm', () => {
  test('chưa học gì thì không có trận; học rồi thì đủ câu, không trùng', () => {
    expect(ambushLevel([], {}, 0, new Rng(1))).toBeNull()
    for (const some of [levels.slice(0, 1), levels]) {
      const l = ambushLevel(some, {}, 0, new Rng(2))!
      expect(l.minions.length).toBeGreaterThanOrEqual(7)
      for (const p of l.phases) expect(p.pool.length).toBeGreaterThanOrEqual(p.hp + 2)
      const ids = l.phases.flatMap((p) => p.pool.map((q) => q.id))
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
  test('mỗi câu một khái niệm, để một trận chạm được nhiều chỗ sắp quên', () => {
    const l = ambushLevel(levels, {}, 0, new Rng(4))!
    const asked = [...l.minions, ...l.phases.flatMap((p) => p.pool)].map((q) => q.needs[0])
    expect(new Set(asked).size).toBeGreaterThanOrEqual(Math.min(asked.length, new Set(levels.flatMap((x) => x.teaches)).size) - 2)
  })
})

describe('lịch ôn biết ngày thi', () => {
  test('sắp thi thì hẹn lại sớm hơn, chưa đặt ngày hay thi xong thì như thường', () => {
    const card = { box: 4, due: 0, seen: 6, wrong: 0 }
    const days = (left: number | null) => (review(card, true, DAY, left).due - DAY) / DAY
    expect([days(null), days(0), days(40), days(12), days(2)]).toEqual([15, 15, 10, 3, 1])
    expect(pullIn({ a: { ...card, due: 30 * DAY }, b: { ...card, due: DAY } }, 0, 12)).toMatchObject({ a: { due: 3 * DAY }, b: { due: DAY } })
  })
})

test('đặt nhầm ngày thi rồi xoá thì lịch ôn trở về như cũ', () => {
  const a = { a: { box: 5, due: 15 * DAY, seen: 6, wrong: 0 } }
  const near = pullIn(a, 0, 4)
  expect(near['a']!.due).toBe(DAY)
  expect(pullIn(near, 0, null)).toEqual(a)
  expect(pullIn({ a: review({ ...a.a, box: 4, due: 0 }, true, 0, 4) }, 0, null)['a']!.due).toBe(15 * DAY)
})
