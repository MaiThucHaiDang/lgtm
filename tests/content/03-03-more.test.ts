import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w03/03-03'
import type { Question } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const get = (id: string) => all.find((q) => q.id === id)!
const answer = (id: string) => (get(id) as { answer: string }).answer

/** Đọc CSS từ trên xuống ở một bề rộng: khối @media đạt mốc thì áp dụng, viết sau đè viết trước. Đã đối chiếu với Chromium. */
function styles(code: string[], width: number): Record<string, string> {
  const css = code.join(' ').replace(/\/\*.*?\*\//g, '')
  const out: Record<string, string> = {}
  for (const m of css.matchAll(/@media \((min|max)-width: ([\d.]+)(px|em)?\) \{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}|\.[\w-]+ \{([^{}]*)\}/g)) {
    const edge = Number(m[2]) * (m[3] === 'em' ? 16 : 1)
    const on = m[1] === undefined || (m[3] !== undefined && (m[1] === 'min' ? width >= edge : width <= edge))
    if (!on) continue
    const body = m[1] === undefined ? m[5]! : [...m[4]!.matchAll(/\{([^{}]*)\}/g)].map((x) => x[1]).join(';')
    for (const d of body.split(';')) {
      const [k, v] = d.split(/:\s*/)
      if (v) out[k!.trim()] = v.trim()
    }
  }
  return out
}
const filled = (id: string) => {
  const q = get(id)
  if (q.kind !== 'forge') throw new Error(id)
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => q.accepts[0]![i++]!))
}

describe('03-03: @media và mốc', () => {
  test('trace: khe hở ở từng bề rộng', () => {
    for (const [id, w] of [['03-03-m4', 360], ['03-03-p1d', 1024], ['03-03-p1e', 1200], ['03-03-s5c', 500], ['03-03-s6a', 1000]] as const) expect(styles(get(id).code!, w).gap, id).toBe(answer(id))
    const f = styles(get('03-03-p1f').code!, 1200)
    expect(`gap ${f.gap}, padding ${f.padding}`).toBe(answer('03-03-p1f'))
    expect(styles(get('03-03-p1g').code!, 640).display).toBe('none')
    expect(styles(get('03-03-p1g').code!, 641).display).toBe('flex')
    // m6 viết số cột trong ghi chú: đọc ghi chú như một luật.
    const m6 = get('03-03-m6').code!.map((l) => l.replace(/\/\*.*?(\d) cột \*\//, '.kho { cot: $1 }'))
    expect(styles(m6, 800).cot).toBe(answer('03-03-m6'))
  })
  test('forge: ghép xong thì chạy đúng ở hai bên mốc', () => {
    const cases: [string, string, [number, string][]][] = [
      ['03-03-p2a', 'grid-template-columns', [[639, '1fr'], [640, '1fr 1fr']]],
      ['03-03-p2b', 'gap', [[360, '8px'], [640, '16px'], [1024, '32px']]],
      ['03-03-p2c', 'gap', [[360, '8px'], [700, '16px'], [1200, '32px']]],
      ['03-03-p2d', 'display', [[1023, 'none'], [1024, 'block']]],
      ['03-03-p2e', 'gap', [[768, '16px']]],
      ['03-03-p2f', 'flex-direction', [[539, 'column'], [540, 'row']]],
      ['03-03-p2g', 'grid-template-columns', [[600, '1fr'], [601, '1fr 1fr']]],
      ['03-03-p2h', 'grid-template-columns', [[576, '1fr 1fr']]],
      ['03-03-s5d', 'gap', [[700, '16px']]],
      ['03-03-s6e', 'grid-template-columns', [[699, '1fr'], [700, '1fr 1fr']]],
    ]
    for (const [id, prop, at] of cases) for (const [w, v] of at) expect(styles(filled(id), w)[prop], `${id} @${w}`).toBe(v)
    expect(styles(filled('03-03-p2e'), 767).gap).toBeUndefined()
    expect(styles(filled('03-03-p2h'), 575)['grid-template-columns']).toBeUndefined()
  })
  test('spot: bản sai sai như đề, bản sửa thì đúng', () => {
    const cases: [string, number, string, string | undefined, string][] = [
      ['03-03-m7', 360, 'grid-template-columns', '1fr 1fr', '1fr'],
      ['03-03-p3a', 1200, 'gap', '16px', '32px'],
      ['03-03-p3b', 1200, 'gap', '8px', '16px'],
      ['03-03-p3c', 2000, 'gap', '8px', '16px'],
      ['03-03-p3d', 360, 'grid-template-columns', 'repeat(4, 1fr)', '1fr'],
      ['03-03-s6b', 2000, 'gap', '4px', '20px'],
      ['03-03-s6d', 1200, 'display', 'none', 'block'],
    ]
    for (const [id, w, prop, wrong, right] of cases) {
      const q = get(id)
      if (q.kind !== 'spot') throw new Error(id)
      expect(styles(q.code, w)[prop], `${id} sai`).toBe(wrong)
      expect(styles(q.fixedCode, w)[prop], `${id} sửa`).toBe(right)
    }
  })
  test('mốc tính từ nội dung', () => {
    const fit = (n: number, item: number, gap: number) => `${n * item + (n - 1) * gap}px`
    expect(fit(5, 100, 10)).toBe(answer('03-03-p1b'))
    expect(fit(2, 280, 16)).toBe(answer('03-03-p1c'))
    expect(fit(2, 150, 10)).toBe(answer('03-03-s6c'))
  })
})
