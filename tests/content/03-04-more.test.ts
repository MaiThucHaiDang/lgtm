import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w03/03-04'
import type { Question } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const get = (id: string) => all.find((q) => q.id === id)!
const answer = (id: string) => (get(id) as { answer: string }).answer
const flat = (code: string[]) => code.join(' ').replace(/\/\*.*?\*\//g, '').replace(/\s+/g, ' ')
const filled = (id: string) => {
  const q = get(id)
  if (q.kind !== 'forge') throw new Error(id)
  let i = 0
  return flat(q.template.map((l) => l.replace(/▢/g, () => q.accepts[0]![i++]!)))
}
/** Bề rộng một khối theo CSS: width, rồi chặn bởi max-width, rồi min-width. Đã đối chiếu với Chromium ở 360px. */
function width(css: string, room: number, natural = room): number {
  const read = (name: string) => {
    const m = css.match(new RegExp(`(?:^|[ ;{])${name}: (\\d+)(px|%)`))
    return m ? (m[2] === '%' ? (room * Number(m[1])) / 100 : Number(m[1])) : undefined
  }
  return Math.max(Math.min(read('width') ?? natural, read('max-width') ?? Infinity), read('min-width') ?? 0)
}
/** Màu thắng: !important trước, rồi luật viết sau. Các luật ở đây cùng là một class. */
function winner(css: string): string {
  const rules = [...css.matchAll(/\bcolor: ([#\w]+)( !important)?/g)].map((m) => ({ color: m[1]!, loud: !!m[2] }))
  return (rules.filter((r) => r.loud).at(-1) ?? rules.at(-1)!).color
}
const light = (h: string) => {
  const c = parseInt(h[1]! + h[1]!, 16) / 255 // chỉ dùng cho màu xám #xxx
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

describe('03-04: đo khổng lồ', () => {
  test('bề rộng ở màn 360', () => {
    expect(`${width(flat(get('03-04-m4').code!), 360)}px`).toBe(answer('03-04-m4'))
    expect(`${width(flat(get('03-04-s5e').code!), 360)}px`).toBe(answer('03-04-s5e'))
    for (const [id, natural] of [['03-04-p1a', 360], ['03-04-p1b', 800], ['03-04-p1g', 360], ['03-04-s6a', 360]] as const) {
      const q = get(id)
      if (q.kind !== 'spot') throw new Error(id)
      expect(width(flat(q.code), 360, natural), `${id} sai`).toBeGreaterThan(360)
      expect(width(flat(q.fixedCode), 360, natural), `${id} sửa`).toBe(360)
    }
    expect(width(filled('03-04-p3c').split('}')[0]!, 360)).toBe(360)
    expect(width(filled('03-04-p3c').split('}')[0]!, 1400)).toBe(1200)
    expect(filled('03-04-p3c')).toContain('repeat(auto-fill, minmax(240px, 1fr))')
  })
  test('ảnh co đúng tỉ lệ', () => {
    const css = flat(get('03-04-p2b').code!)
    const w = width(css, 360, 800)
    expect(css).toContain('height: auto')
    expect(`${w} × ${(400 * w) / 800}`).toBe(answer('03-04-p2b'))
    for (const id of ['03-04-p3a', '03-04-s5c']) {
      expect(width(filled(id), 360, 800), id).toBe(360)
      expect(width(filled(id), 360, 200), id).toBe(200)
      expect(filled(id)).toContain('height: auto')
    }
  })
  test('nút cao bao nhiêu', () => {
    const tall = (id: string, text: number) => 2 * Number(flat(get(id).code!).match(/padding: (\d+)px/)![1]) + text
    expect(answer('03-04-p2e')).toBe(`${tall('03-04-p2e', 18)}px, chưa đủ`)
    expect(answer('03-04-s6b')).toBe(`${tall('03-04-s6b', 20)}px`)
    const q = get('03-04-p1c')
    if (q.kind !== 'spot') throw new Error()
    expect(Number(flat(q.code).match(/ height: (\d+)px/)![1])).toBeLessThan(44)
    expect(flat(q.fixedCode)).toContain('min-height: 44px')
  })
  test('!important thắng luật viết sau', () => {
    expect(winner(flat(get('03-04-p2d').code!))).toBe(answer('03-04-p2d'))
    expect(winner(flat(get('03-04-s6c').code!))).toBe(answer('03-04-s6c'))
    const q = get('03-04-p1e')
    if (q.kind !== 'spot') throw new Error()
    expect(winner(flat(q.code))).toBe('#222')
    expect(winner(flat(q.fixedCode))).toBe('#b00020')
  })
  test('thiếu viewport thì @media đo 980; chữ tối trên nền tối', () => {
    const css = flat(get('03-04-p2c').code!)
    const [base, big] = [...css.matchAll(/gap: (\d+px)/g)].map((m) => m[1])
    const at = (w: number) => (w >= Number(css.match(/min-width: (\d+)px/)![1]) ? big : base)
    expect(at(980)).toBe(answer('03-04-p2c'))
    expect(at(360)).toBe('8px')
    expect((light('#333') + 0.05) / (light('#222') + 0.05)).toBeCloseTo(1.3, 1)
  })
})
