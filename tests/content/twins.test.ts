import { expect, test, describe } from 'vitest'
import { catalog } from '../../src/content'
import { conceptById } from '../../src/content/concepts'
import { twins } from '../../src/content/twins'

const words = (s: string) => s.trim().split(/\s+/).length
const levels = await Promise.all(catalog.map((l) => l.load()))
const taught = new Set(levels.flatMap((l) => l.teaches))

test('có khoảng 25 cặp trở lên, không cặp nào lặp lại', () => {
  expect(twins.length).toBeGreaterThanOrEqual(25)
  expect(new Set(twins.map((t) => t.sides.map((s) => s.concept).toSorted().join(' '))).size).toBe(twins.length)
})

describe.each(twins.map((t) => [t.sides.map((s) => s.name).join(' và '), t] as const))('cặp %s', (_, t) => {
  test('hai khái niệm khác nhau, có thật và có màn dạy', () => {
    const [a, b] = t.sides
    expect(a.concept).not.toBe(b.concept)
    for (const s of t.sides) {
      expect(conceptById.has(s.concept), s.concept).toBe(true)
      expect(taught.has(s.concept), s.concept).toBe(true)
    }
    expect(t.source.length).toBeGreaterThan(0)
  })
  test('đúng luật viết, mỗi rổ ba tình huống', () => {
    expect(words(t.task)).toBeLessThanOrEqual(16)
    expect(words(t.apart), t.apart).toBeLessThanOrEqual(32)
    expect(t.sides[0].name).not.toBe(t.sides[1].name)
    const all = t.sides.flatMap((s) => s.cases)
    expect(new Set(all.map((c) => c.text)).size).toBe(6)
    for (const s of t.sides) {
      expect(s.name.length, s.name).toBeLessThanOrEqual(14)
      expect(s.cases.length).toBe(3)
    }
    for (const c of all) {
      expect(c.text.length, c.text).toBeLessThanOrEqual(60)
      expect(words(c.why), c.why).toBeLessThanOrEqual(16)
    }
  })
})
