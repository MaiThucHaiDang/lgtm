import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w03/03-02'
import type { Question } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const get = (id: string) => all.find((q) => q.id === id)!
const css = (id: string) => get(id).code!.join(' ').replace(/\s+/g, ' ')
const answer = (id: string) => (get(id) as { answer: string }).answer
const px = (s: string, re: RegExp) => Number(s.match(re)?.[1] ?? 0)

/** Bề rộng các cột của grid theo quy tắc CSS, đã đo khớp với Chromium ở 200–1200px. */
function columns(code: string, width: number): number[] {
  const gap = px(code, /gap: (\d+)px/)
  const share = (n: number) => Array.from({ length: n }, () => (width - gap * (n - 1)) / n)
  const auto = code.match(/repeat\(auto-fill, minmax\((\d+)px, 1fr\)\)/)
  if (auto) {
    const min = Number(auto[1])
    const n = Math.max(1, Math.floor((width + gap) / (min + gap)))
    return share(n).map((w) => Math.max(w, min))
  }
  const equal = code.match(/repeat\((\d+), 1fr\)/)
  if (equal) return share(Number(equal[1]))
  const hard = code.match(/repeat\((\d+), (\d+)px\)/)
  if (hard) return Array.from({ length: Number(hard[1]) }, () => Number(hard[2]))
  const side = code.match(/(\d+)px 1fr/)!
  return [Number(side[1]), width - gap - Number(side[1])]
}
const total = (cols: number[], gap: number) => cols.reduce((a, b) => a + b, 0) + gap * (cols.length - 1)

/** Mép trái của từng món trong một hàng flex. */
function line(width: number, n: number, size: number, justify: string): number[] {
  const free = width - n * size
  const start = justify === 'center' ? free / 2 : justify === 'flex-end' ? free : 0
  const between = justify === 'space-between' ? free / (n - 1) : 0
  return Array.from({ length: n }, (_, i) => start + i * (size + between))
}
const draw = (xs: number[], width: number, size: number, dot: number) =>
  xs.map((x, i) => '·'.repeat(Math.round((x - (i ? xs[i - 1]! + size : 0)) / dot)) + `[${i + 1}]`).join('') + '·'.repeat(Math.round((width - xs.at(-1)! - size) / dot))
const justifyOf = (id: string) => css(id).match(/justify-content: ([a-z-]+)/)![1]!

describe('03-02: flex và grid', () => {
  test('số cột của auto-fill', () => {
    for (const [id, width] of [['03-02-m7', 360], ['03-02-p2a', 600], ['03-02-p2b', 320], ['03-02-s6a', 800]] as const) expect(String(columns(css(id), width).length), id).toBe(answer(id))
    expect(columns(css('03-02-p2a'), 600)[0]).toBe(288)
    expect(columns(css('03-02-p2b'), 320)[0]).toBe(150)
    expect(columns(css('03-02-p2g'), 1000)).toHaveLength(3)
    expect(columns(css('03-02-p2a'), 1200)).toHaveLength(4)
  })
  test('bề rộng cột', () => {
    expect(`${columns(css('03-02-p2d'), 320)[0]}px`).toBe(answer('03-02-p2d'))
    expect(`${columns(css('03-02-p2e'), 1000)[1]}px`).toBe(answer('03-02-p2e'))
    expect(`${columns(css('03-02-s6b'), 500)[1]}px`).toBe(answer('03-02-s6b'))
  })
  test('justify-content đặt món ở đâu', () => {
    expect(draw(line(300, 3, 80, justifyOf('03-02-m3')), 300, 80, 15)).toBe(answer('03-02-m3'))
    expect(draw(line(300, 3, 80, justifyOf('03-02-p2c')), 300, 80, 15)).toBe(answer('03-02-p2c'))
    expect(draw(line(300, 3, 80, justifyOf('03-02-s5e')), 300, 80, 20)).toBe(answer('03-02-s5e'))
  })
  test('flex ép món nhỏ lại khi thiếu chỗ', () => {
    const code = css('03-02-p2h')
    const [frame, item] = [px(code, /\.khung \{ width: (\d+)px/), px(code, /\.khien \{ width: (\d+)px/)]
    expect(`${Math.min(item, frame / 5)}px`).toBe(answer('03-02-p2h'))
  })
  test('cột cứng tràn điện thoại, bản sửa thì không', () => {
    for (const id of ['03-02-p3a', '03-02-s6d']) {
      const q = get(id)
      if (q.kind !== 'spot') throw new Error(id)
      const gap = px(css(id), /gap: (\d+)px/)
      expect(total(columns(css(id), 360), gap)).toBeGreaterThan(360)
      expect(total(columns(q.fixedCode.join(' ').replace(/\s+/g, ' '), 360), gap)).toBe(360)
    }
  })
})
