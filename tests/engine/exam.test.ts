import { describe, expect, test } from 'vitest'
import { catalog } from '../../src/content'
import { answerText, buildExam, examScore, PARTS } from '../../src/engine/exam'
import { judge, solution } from '../../src/engine/judges'
import { stateOf, tally, worthReplaying } from '../../src/engine/progress'
import { vivaCards } from '../../src/engine/viva'
import { conceptById } from '../../src/content/concepts'
import { Rng } from '../../src/engine/rng'

const levels = await Promise.all(catalog.map((l) => l.load()))

describe('đề thi thử', () => {
  test('đúng tỉ lệ, không câu nào lặp, đề sau khác đề trước', () => {
    const papers = [1, 2, 3, 4, 5].map((seed) => buildExam(levels, new Rng(seed)))
    for (const p of papers) {
      expect(PARTS.map((x) => p.filter((i) => i.part === x.id).length)).toEqual([6, 7, 7])
      expect(new Set(p.map((i) => i.q.id)).size).toBe(20)
      expect(p.filter((i) => i.part === 'critique').every((i) => ['15-03', '16-06'].includes(i.level))).toBe(true)
      expect(p.filter((i) => i.level === '15-04')).toHaveLength(4)
      // Đề thật không có phần tìm bug trong code hay viết code.
      expect(p.filter((i) => i.part === 'design' && i.level !== '15-04').every((i) => i.q.kind === 'oral')).toBe(true)
      expect(p.filter((i) => i.part === 'concept').every((i) => /^(01|05|08|09|13)-/.test(i.level))).toBe(true)
    }
    expect(papers[0]!.map((i) => i.q.id)).not.toEqual(papers[1]!.map((i) => i.q.id))
  })
  test('mới học năm màn đầu vẫn ra đủ hai mươi câu', () => {
    const few = levels.filter((l) => ['13-05', '09-02', '11-02', '01-01', '01-02'].includes(l.id))
    const p = buildExam(few, new Rng(7))
    expect(p).toHaveLength(20)
    expect(new Set(p.map((i) => i.q.id)).size).toBe(20)
  })
  test('điểm theo trọng số 3 / 3,5 / 3,5', () => {
    const p = buildExam(levels, new Rng(3))
    expect(examScore(p, p.map(() => true)).score).toBe(10)
    expect(examScore(p, p.map((x) => x.part === 'concept')).score).toBe(3)
    expect(examScore(p, p.map((x) => x.part === 'design')).score).toBe(3.5)
    expect(examScore(p, []).score).toBe(0)
  })
  test('đáp án viết thành chữ thì câu nào cũng có, và chấm là đúng', () => {
    for (const l of levels) for (const q of [...l.minions, ...l.phases.flatMap((x) => x.pool)]) {
      expect(judge(q, solution(q)).correct, q.id).toBe(true)
      const text = answerText(q)
      expect(text.length, q.id).toBeGreaterThan(0)
      expect(text.every((t) => t.trim().length > 0), q.id).toBe(true)
    }
  })
})

describe('tiến độ', () => {
  const card = (box: number, wrong = 0, due = 0) => ({ box, due, seen: 3, wrong })
  test('xếp loại thẻ nhớ', () => {
    expect([stateOf(undefined), stateOf(card(1)), stateOf(card(1, 2)), stateOf(card(2, 2)), stateOf(card(3, 1))]).toEqual(['fresh', 'learning', 'weak', 'learning', 'strong'])
    expect(tally(['a', 'b', 'c'], { a: card(5), b: card(1, 1) })).toEqual({ total: 3, strong: 1, learning: 0, weak: 1, fresh: 1 })
  })
  test('màn nhiều chỗ sai được đề nghị trước, màn chưa đụng tới thì không', () => {
    const t = [{ world: 'w', level: 'x', concepts: ['a'] }, { world: 'w', level: 'y', concepts: ['b', 'c'] }, { world: 'w', level: 'z', concepts: ['d'] }]
    expect(worthReplaying(t, { a: card(2, 0, 5), b: card(1, 1, 99), c: card(1, 2, 99) }, 10, 3).map((x) => x.level)).toEqual(['y', 'x'])
  })
})

test('phòng vấn đáp dùng được mọi câu soi lỗi', () => {
  for (const l of levels) {
    const spots = [...l.minions, ...l.phases.flatMap((p) => p.pool)].filter((q) => q.kind === 'spot')
    const cards = vivaCards(l, conceptById, new Rng(1))
    for (const q of spots) expect(cards.find((c) => c.id === q.id)?.point, q.id).toBeGreaterThan(0)
  }
})
