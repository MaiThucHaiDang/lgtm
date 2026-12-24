import { expect, test } from 'vitest'
import { conceptById } from '../../src/content/concepts'
import { FLAWS, specCases } from '../../src/content/specs'
import { critiqueScore, markLines } from '../../src/engine/critique'

const spec = specCases[0]!
const flawed = spec.lines.flatMap((l, i) => (l.flaw ? [i] : []))
const kinds = Object.fromEntries(flawed.map((i) => [i, spec.lines[i]!.flaw!.kind]))

test('chấm phản biện: làm trọn được 10, gạch hết mọi câu thì bị trừ', () => {
  expect(critiqueScore(spec, { picked: new Set(flawed), kinds, rewrites: [3, 3] })).toBe(10)
  expect(critiqueScore(spec, { picked: new Set(flawed), kinds, rewrites: [] })).toBe(6)
  const all = new Set(spec.lines.keys())
  expect(markLines(spec, all).false.length).toBe(spec.lines.length - flawed.length)
  expect(critiqueScore(spec, { picked: all, kinds: {}, rewrites: [] })).toBeLessThan(4)
  expect(critiqueScore(spec, { picked: new Set(), kinds: {}, rewrites: [] })).toBe(0)
})
test('mỗi kiểu hở trỏ tới một khái niệm có thật', () => {
  for (const f of Object.values(FLAWS)) expect(conceptById.has(f.concept), f.concept).toBe(true)
})
