import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w08/08-04'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const fill = (id: string) => {
  const q = question(id, 'forge')
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => q.accepts[0]![i++]!))
}

const SHOP = ['Cap', 'Hoodie', 'Mug', 'Jacket', 'Tee', 'Socks', 'Bag', 'Pen']
const visible = (items: string[]) => (url: string) => {
  const q = (new URL(url, 'https://shop.example').searchParams.get('q') ?? '').toLowerCase()
  return items.filter((n) => n.toLowerCase().includes(q)).length
}

interface Result { name: string; lamp: 'xanh' | 'đỏ' | 'bỏ qua'; got?: unknown; want?: unknown }
/** Máy chạy check tí hon: đúng thứ tự khai báo, beforeAll một lần, beforeEach mỗi lần; phép so là của Vitest thật. */
function bench(code: string[], count = visible(SHOP), extra: Record<string, unknown> = {}): Result[] {
  const cases: { name: string; fn: () => void; only: boolean }[] = []
  const once: (() => void)[] = []
  const each: (() => void)[] = []
  const add = (only: boolean) => (name: string, fn: () => void) => void cases.push({ name, fn, only })
  const scope: Record<string, unknown> = {
    test: Object.assign(add(false), { only: add(true) }), expect, count,
    beforeAll: (f: () => void) => void once.push(f), beforeEach: (f: () => void) => void each.push(f), ...extra,
  }
  new Function(...Object.keys(scope), code.join('\n'))(...Object.values(scope))
  once.forEach((f) => f())
  const only = cases.some((c) => c.only)
  return cases.map(({ name, fn, only: mine }) => {
    if (only && !mine) return { name, lamp: 'bỏ qua' as const }
    each.forEach((f) => f())
    try { fn(); return { name, lamp: 'xanh' as const } } catch (e) {
      const { actual, expected } = e as { actual: unknown; expected: unknown }
      return { name, lamp: 'đỏ' as const, got: Number(actual), want: Number(expected) }
    }
  })
}
const lamps = (code: string[]) => bench(code).map((r) => `${r.name} ${r.lamp}`)

describe('8.4 đèn nào xanh, đèn nào đỏ', () => {
  test('p2a, p2c: C6 đỏ, chờ 8 thấy 1', () => {
    for (const id of ['08-04-p2a', '08-04-p2c']) {
      const q = question(id, 'trace')
      expect(lamps(q.code!).join(', ')).toBe(q.answer)
      expect(bench(q.code!)[1]).toMatchObject({ want: 8, got: 1 })
    }
  })
  test('p2b, p2h, s6a: cả hai xanh', () => {
    expect(question('08-04-p2b', 'trace').answer).toBe('Cả hai xanh')
    expect(question('08-04-p2h', 'trace').answer).toBe('Cả hai xanh')
    expect(question('08-04-s6a', 'trace').answer).toBe('Xanh')
    for (const id of ['08-04-p2b', '08-04-p2h', '08-04-s6a']) expect(bench(question(id, 'trace').code!).map((r) => r.lamp)).toEqual(['xanh', 'xanh'])
  })
  test('p2d dọn url mà quên giỏ', () => {
    const q = question('08-04-p2d', 'trace')
    const got = bench(q.code!)
    expect(got.map((r) => r.lamp).join(', rồi ')).toBe(q.answer.toLowerCase())
    expect(got[1]).toMatchObject({ want: 0, got: 1 })
    const clean = q.code!.map((l) => l.replace("url = '/'; });", "url = '/'; cart.length = 0; });"))
    expect(bench(clean).map((r) => r.lamp)).toEqual(['xanh', 'xanh'])
  })
  test('p2e thước nới thì trang hỏng vẫn xanh', () => {
    const q = question('08-04-p2e', 'trace')
    expect(bench(q.code!)[0]!.lamp).toBe(q.answer.toLowerCase())
    expect(bench(q.code!.map((l) => l.replace('toBeGreaterThan(0)', 'toBe(8)')))[0]!.lamp).toBe('đỏ')
  })
  test('p2f, m6, s6c: chạy riêng thì xanh', () => {
    const q = question('08-04-p2f', 'trace')
    expect(lamps(q.code!)).toEqual(['C4 bỏ qua', 'C6 xanh'])
    expect(q.answer).toBe('C6 xanh, C4 không chạy')
  })
  test('p2g dọn rồi thì lộ con số sửa bậy', () => {
    const q = question('08-04-p2g', 'trace')
    const [r] = bench(q.code!)
    expect(`${r!.lamp}: chờ ${r!.want}, thấy ${r!.got}`).toBe(q.answer.replace('Đỏ', 'đỏ'))
  })
  test('m5, s5c in ra số thẻ', () => {
    for (const id of ['08-04-m5', '08-04-s5c']) {
      const q = question(id, 'trace')
      const out: string[] = []
      bench(q.code!, undefined, { console: { log: (x: unknown) => out.push(String(x)) } })
      expect(out).toEqual([q.answer])
    }
  })
})

describe('8.4 nắn thẳng cây thước', () => {
  const broken = visible(SHOP.slice(0, 1))
  test('m8 bản mới của diff để trang hỏng lọt', () => {
    const q = question('08-04-m8', 'spot')
    const after = ["let url = '/';", ...q.code.filter((l) => !l.startsWith('-')).map((l) => l.replace(/^\+/, ' '))]
    expect(bench(after, broken)[0]!.lamp).toBe('xanh')
    const fixed = ["let url = '/';", ...q.fixedCode]
    expect([bench(fixed)[0]!.lamp, bench(fixed, broken)[0]!.lamp]).toEqual(['xanh', 'đỏ'])
  })
  test('p3b dọn một lần và dọn mỗi lần', () => {
    const q = question('08-04-p3b', 'spot')
    const go = (setup: string[]) => {
      let url = '/'
      const store = new Map<string, string>()
      const extra = {
        window: { history: { replaceState: (_s: unknown, _t: string, to: string) => { url = to } } },
        sessionStorage: { clear: () => store.clear() }, open: (to: string) => { url = to }, here: () => url,
      }
      return bench([...setup, "test('C4', () => { open('/?q=hood'); expect(count(here())).toBe(1); });", "test('C6', () => { expect(count(here())).toBe(8); });"], undefined, extra).map((r) => r.lamp)
    }
    expect(go(q.code)).toEqual(['xanh', 'đỏ'])
    expect(go(q.fixedCode)).toEqual(['xanh', 'xanh'])
    expect(go(fill('08-04-p3d'))).toEqual(['xanh', 'xanh'])
  })
  test('p3c harness trả lời thay cho trang', () => {
    const q = question('08-04-p3c', 'spot')
    expect([bench(q.code, broken)[0]!.lamp, bench(q.fixedCode, broken)[0]!.lamp, bench(q.fixedCode)[0]!.lamp]).toEqual(['xanh', 'đỏ', 'xanh'])
  })
  test('s5d beforeEach dọn được', () => {
    const c4c6 = question('08-04-p2a', 'trace').code!
    expect(bench([c4c6[0]!, ...fill('08-04-s5d'), ...c4c6.slice(1)]).map((r) => r.lamp)).toEqual(['xanh', 'xanh'])
  })
})
