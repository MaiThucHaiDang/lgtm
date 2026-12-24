import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w04/04-01'
import type { Question } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const get = (id: string) => all.find((q) => q.id === id)!

const ROLES: Record<string, string> = { header: 'banner', nav: 'navigation', main: 'main', footer: 'contentinfo' }
/** Vùng mà phần mềm đọc màn hình thấy, đã đối chiếu với cây Accessibility của Chromium. */
const regions = (code: string[]) => [...code.join('\n').matchAll(/<(header|nav|main|footer)\b/g)].map((m) => ROLES[m[1]!]!)
const headings = (code: string[]) => [...code.join('\n').matchAll(/<h([1-6])\b[^>]*>([^<]*)/g)].map((m) => ({ level: Number(m[1]), text: m[2]!.trim() }))
const skips = (code: string[]) => headings(code).filter((h, i, hs) => h.level > (hs[i - 1]?.level ?? 0) + 1)
/** Ba lỗi ngữ pháp dùng trong màn: thẻ chưa đóng, đóng nhầm, id trùng. */
function grammar(code: string[]) {
  const open: string[] = []
  const errors: string[] = []
  for (const m of code.join('\n').replace(/<!--.*?-->/g, '').matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*>/g)) {
    if (!m[1]) open.push(m[2]!)
    else if (open.pop() !== m[2]) errors.push(`đóng nhầm ${m[2]}`)
  }
  const ids = [...code.join('\n').matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
  return [...errors, ...open.map((t) => `chưa đóng ${t}`), ...ids.filter((x, i) => ids.indexOf(x) !== i).map((x) => `trùng id ${x}`)]
}

describe('04-01: vùng, tiêu đề, ngữ pháp', () => {
  test('forge: ghép đúng thì đúng ngữ pháp và không hụt bậc', () => {
    for (const q of all) {
      if (q.kind !== 'forge' || q.template.some((l) => l.includes('/*'))) continue
      for (const ok of q.accepts) {
        let i = 0
        const code = q.template.map((l) => l.replace(/▢/g, () => ok[i++]!))
        expect(grammar(code), q.id).toEqual([])
        // p1g là một đoạn cắt ra, đề nói trang đã có h1.
        expect(skips(q.id === '04-01-p1g' ? ['<h1>x</h1>', ...code] : code), q.id).toEqual([])
        expect(regions(code).length + headings(code).length, q.id).toBeGreaterThan(0)
      }
    }
  })
  test('spot: bản sai có đúng lỗi đề nói, bản sửa hết lỗi', () => {
    for (const q of all) {
      if (q.kind !== 'spot') continue
      expect(grammar(q.fixedCode), q.id).toEqual([])
      expect(skips(q.fixedCode), q.id).toEqual([])
      expect(headings(q.fixedCode).filter((h) => h.level === 1).length, q.id).toBeLessThan(2)
    }
    const code = (id: string) => get(id).code!
    expect(skips(code('04-01-p2a')).map((h) => h.text)).toEqual(['Giờ còn trống'])
    expect(skips(code('04-01-s6b')).map((h) => h.text)).toEqual(['Thứ bảy'])
    expect(headings(code('04-01-p2b')).filter((h) => h.level === 1)).toHaveLength(2)
    expect(regions(code('04-01-p2c'))).not.toContain('main')
    expect(skips(code('04-01-p2d')).map((h) => h.text)).toEqual(['Nhớ huỷ trước 24 giờ nhé.'])
    expect(headings(code('04-01-p2e'))).toEqual([])
    expect(grammar(code('04-01-p2f'))).toEqual(['trùng id san'])
    expect(regions(code('04-01-p2g'))).toEqual(['main', 'main'])
    expect(grammar(code('04-01-p2h'))).not.toEqual([])
    expect(regions(code('04-01-m7'))).not.toContain('navigation')
  })
  test('trace: đáp án khớp với thứ đọc ra được', () => {
    const code = (id: string) => get(id).code!
    const answer = (id: string) => (get(id) as { answer: string }).answer
    expect(regions(code('04-01-p3a')).join(', ')).toBe(answer('04-01-p3a'))
    expect(headings(code('04-01-p3b')).map((h) => h.text).join(', ')).toBe(answer('04-01-p3b'))
    expect(headings(code('04-01-p3c')).find((h) => h.level === 1)!.text).toBe(answer('04-01-p3c'))
    expect(`${grammar(code('04-01-p3d')).length} lỗi, ${regions(code('04-01-p3d')).length} vùng`).toBe(answer('04-01-p3d'))
    expect(regions(code('04-01-s5e')).join()).toBe(answer('04-01-s5e'))
    expect(`${headings(code('04-01-s6c')).length} dòng`).toBe(answer('04-01-s6c'))
    expect(skips(code('04-01-m4'))[0]!.level - 1).toBe(2)
  })
})
