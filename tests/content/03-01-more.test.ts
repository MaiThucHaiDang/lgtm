import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w03/03-01'
import type { Question } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const get = (id: string) => all.find((q) => q.id === id)!
const answer = (id: string) => (get(id) as { answer: string }).answer
const options = (id: string) => (get(id) as { options: string[] }).options
const SCALE = [4, 8, 16, 24, 40, 64]

/** Công thức tương phản của WCAG 2. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const h = hex.length === 4 ? hex.slice(1).split('').map((c) => c + c).join('') : hex.slice(1)
    const [r, g, bl] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!
  }
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p)
  return (x! + 0.05) / (y! + 0.05)
}
/** Mọi khoảng cách viết thẳng bằng px, theo thứ tự dòng. */
const gaps = (code: string[]) => code.flatMap((l, i) => [...l.matchAll(/(?:margin(?:-\w+)?|padding|gap): (\d+)px/g)].map((m) => ({ line: i + 1, px: Number(m[1]) })))
const strange = (code: string[]) => gaps(code).filter((g) => !SCALE.includes(g.px))
const biggest = (code: string[]) => code.map((l, i) => ({ line: i + 1, px: Number(l.match(/font-size: (\d+)px/)?.[1] ?? 0) })).sort((a, b) => b.px - a.px)[0]!
const filled = (id: string) => {
  const q = get(id)
  if (q.kind !== 'forge') throw new Error(id)
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => q.accepts[0]![i++]!))
}

describe('03-01: đo chứ không đoán', () => {
  test('các con số tương phản ghi trong màn', () => {
    for (const [ink, paper, says] of [['#aaa', '#fff', 2.3], ['#999', '#fff', 2.8], ['#bbb', '#fff', 1.9], ['#ccc', '#fff', 1.6], ['#333', '#fff', 12.6], ['#777', '#333', 2.8], ['#ddd', '#333', 9.3], ['#fff', '#ffd000', 1.5], ['#222', '#ffd000', 10.8], ['#444', '#222', 1.6], ['#eee', '#222', 13.7]] as const)
      expect(Math.abs(contrast(ink, paper) - says), `${ink} trên ${paper}`).toBeLessThan(0.051)
    expect(contrast('#777', '#fff').toFixed(2)).toBe('4.48')
    expect(contrast('#767676', '#fff').toFixed(2)).toBe('4.54')
    expect(contrast('#000', '#fff')).toBeCloseTo(21)
    expect(contrast('#fff', '#fff')).toBe(1)
  })
  test('chọn màu chữ: chỉ đáp án đúng đạt 4.5', () => {
    for (const [id, paper] of [['03-01-m3', '#fff'], ['03-01-p2b', '#333'], ['03-01-p2c', '#ffd000']] as const) expect(options(id).filter((o) => contrast(o, paper) >= 4.5), id).toEqual([answer(id)])
    expect([...options('03-01-s5c')].sort((a, b) => contrast(b, '#fff') - contrast(a, '#fff'))[0]).toBe(answer('03-01-s5c'))
    for (const id of ['03-01-p3d', '03-01-s6e']) for (const m of filled(id).join(' ').matchAll(/background: (#\w+);\s+color: (#\w+)/g)) expect(contrast(m[1]!, m[2]!), id).toBeGreaterThan(4.5)
    for (const id of ['03-01-p1a', '03-01-s6b']) {
      const q = get(id)
      if (q.kind !== 'spot') throw new Error(id)
      const ink = (code: string[]) => code.join().match(/ color: (#\w+)/)![1]!
      expect(contrast(ink(q.code), '#fff')).toBeLessThan(4.5)
      expect(contrast(ink(q.fixedCode), '#fff')).toBeGreaterThan(4.5)
    }
  })
  test('số lệch thang', () => {
    for (const id of ['03-01-m7', '03-01-p1h', '03-01-s6a']) {
      const q = get(id)
      if (q.kind !== 'spot') throw new Error(id)
      expect(strange(q.code).map((g) => g.line), id).toEqual(q.answerLines)
      expect(strange(q.fixedCode), id).toEqual([])
    }
    expect(String(strange(get('03-01-p2h').code!).length)).toBe(answer('03-01-p2h'))
    expect(options('03-01-m2').filter((o) => !SCALE.includes(parseInt(o)))).toEqual([answer('03-01-m2')])
  })
  test('mép trái, cặp đôi, thứ nổi nhất, biến', () => {
    expect(String(new Set(gaps(get('03-01-p2e').code!).map((g) => g.px)).size)).toBe(answer('03-01-p2e'))
    expect(gaps(get('03-01-p1d').code!).filter((g) => g.px !== 16).map((g) => g.line)).toEqual([3])
    expect(gaps(get('03-01-p2f').code!).sort((a, b) => a.px - b.px)[0]!.line).toBe(4)
    expect(gaps(get('03-01-p1b').code!).sort((a, b) => b.px - a.px)[0]!.line).toBe(1)
    expect(biggest(get('03-01-p1c').code!).line).toBe(3)
    expect(biggest(get('03-01-p2d').code!).line).toBe(2)
    expect(biggest(get('03-01-s6c').code!).line).toBe(3)
    for (const id of ['03-01-p3c', '03-01-s5e']) expect(biggest(filled(id)).line, id).toBe(1)
    for (const id of ['03-01-m6', '03-01-s5d']) {
      const code = get(id).code!.join(' ')
      expect(code.match(new RegExp(`${code.match(/var\((--[\w-]+)\)/)![1]}: (\\w+)`))![1], id).toBe(answer(id))
    }
    expect(options('03-01-p2g').filter((o) => Number(o) >= 45 && Number(o) <= 75)).toEqual([answer('03-01-p2g')])
  })
})
