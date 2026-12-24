import { describe, expect, test } from 'vitest'
import { FLAWS, specCases } from '../../src/content/specs'

const words = (s: string) => s.trim().split(/\s+/).length
const lines = specCases.flatMap((c) => c.lines.map((l, i) => ({ ...l, at: `${c.id} câu ${i + 1}` })))
const flawed = lines.flatMap((l) => (l.flaw ? [{ at: l.at, ...l.flaw }] : []))
const PEOPLE = /(^|[^\p{L}])(An|Bình|Hà|Minh|Khoa|Lan|Tú|Phúc|Tuấn|Nam|Hạnh|Thảo)(?!\p{L})/u

test('đủ 8 đề, id và tên đề không trùng', () => {
  expect(specCases.map((c) => c.id)).toEqual(Array.from({ length: 8 }, (_, i) => `spec-0${i + 1}`))
  expect(new Set(specCases.map((c) => c.title)).size).toBe(specCases.length)
  expect(new Set(lines.map((l) => l.text)).size).toBe(lines.length)
})

describe.each(specCases)('$id $title', (c) => {
  const flaws = c.lines.flatMap((l) => (l.flaw ? [l.flaw] : []))
  test('8–10 câu, 4–5 câu hở, ít nhất ba kiểu hở', () => {
    expect(c.lines.length).toBeGreaterThanOrEqual(8)
    expect(c.lines.length).toBeLessThanOrEqual(10)
    expect(flaws.length).toBeGreaterThanOrEqual(4)
    expect(flaws.length).toBeLessThanOrEqual(5)
    expect(new Set(flaws.map((f) => f.kind)).size).toBeGreaterThanOrEqual(3)
  })
  test('có chuyện kể và nguồn slide', () => {
    expect(c.story).not.toBe('')
    expect(c.source.length).toBeGreaterThan(0)
    for (const s of c.source) expect(s).toMatch(/^S\d\d §\d+[a-z]?$/)
  })
  test('câu cãi nhau trỏ đúng một câu tốt khác, và nhắc số câu đó', () => {
    for (const [i, { flaw }] of c.lines.entries()) {
      if (flaw?.kind !== 'conflict') {
        expect(flaw && 'with' in flaw, `câu ${i + 1}`).toBeFalsy()
        continue
      }
      const to = flaw.with!
      expect(to).not.toBe(i + 1)
      expect(c.lines[to - 1]?.good, `câu ${i + 1} trỏ câu ${to}`).toBeTruthy()
      expect(c.lines[to - 1]?.flaw).toBeUndefined()
      expect(flaw.why.toLowerCase()).toMatch(new RegExp(`câu ${to}(?!\\d)`))
    }
  })
})

describe('từng câu', () => {
  test.each(lines)('$at: hoặc hở hoặc tốt, và đủ ngắn', (l) => {
    expect(Boolean(l.flaw)).not.toBe(Boolean(l.good))
    expect(words(l.text)).toBeLessThanOrEqual(26)
    if (l.good) expect(words(l.good)).toBeLessThanOrEqual(25)
  })
  test.each(flawed)('$at: lời giải và bản viết lại', (f) => {
    expect(Object.keys(FLAWS)).toContain(f.kind)
    expect(words(f.why)).toBeLessThanOrEqual(45)
    expect(words(f.model)).toBeLessThanOrEqual(55)
    const [rule, example] = f.model.split('Ví dụ: ')
    expect(rule).not.toBe('')
    expect(example).toMatch(/nhận/)
    expect(example).toMatch(/\d/)
    // Đề mẫu spec-01 viết trước luật này.
    if (!f.at.startsWith('spec-01')) {
      expect(f.why).toMatch(PEOPLE)
      expect(example).toMatch(/gửi|chạy|đăng nhập/i)
    }
  })
})
