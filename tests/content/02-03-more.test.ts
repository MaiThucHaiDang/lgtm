import assert from 'node:assert/strict'
import { format } from 'node:util'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w02/02-03'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const ofKind = <K extends QuestionKind>(kind: K) => all.filter((q): q is QuestionOf<K> => q.kind === kind)

/** Chạy nguyên văn code trong đề. Lỗi không ai hứng thì ghi tên lỗi, như người chơi thấy. */
async function printed(code: string[]) {
  const out: string[] = []
  try {
    await runCode(code, { console: { log: (...xs: unknown[]) => void out.push(format(...xs)) } })
  } catch (e) {
    out.push((e as Error).name)
  }
  return out.join(', ')
}
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}

test.each(ofKind('trace').map((q) => [q.id, q] as const))('%s in đúng như đáp án', async (_id, q) => {
  expect(await printed(q.code!)).toBe(q.answer)
})

const spots: Record<string, [string, string]> = {
  '02-03-s5d': ['1030', '40'],
  '02-03-s6b': ['30', '0'],
  '02-03-p2a': ['undefined', '30'],
  '02-03-p2b': ['TypeError', '0'],
  '02-03-p2c': ['string', 'number'],
  '02-03-p2d': ['nhận', 'RangeError'],
  '02-03-p2e': ['qty sai, -9000', 'RangeError'],
  '02-03-p2f': ['nhận nhận', 'RangeError'],
  '02-03-p2g': ['30000', '0'],
  '02-03-p2h': ['9000', '18000'],
}
test.each(ofKind('spot').map((q) => [q.id, q] as const))('%s bản sai hỏng, bản sửa đúng', async (id, q) => {
  expect([await printed(q.code), await printed(q.fixedCode)]).toEqual(spots[id])
})

const forged: Record<string, string> = {
  '02-03-s5e': 'RangeError', '02-03-s6d': '12', '02-03-p3a': '36000, 0', '02-03-p3b': 'RangeError, RangeError, nhận', '02-03-p3c': '138011', '02-03-p3d': '0, 30000',
}
const calls = ['for (const q of [0, 1.5, 2]) {', '  try { console.log(soat(q)) } catch (e) { console.log(e.name) }', '}']
/** Mọi cách xếp n mảnh khác nhau vào n chỗ trống. */
const picks = (tokens: string[], n: number): string[][] => (n === 0 ? [[]] : tokens.flatMap((t) => picks(tokens.filter((x) => x !== t), n - 1).map((p) => [t, ...p])))
test.each(ofKind('forge').map((q) => [q.id, q] as const))('%s chỉ đúng một cách ghép', async (id, q) => {
  const more = id === '02-03-p3b' ? calls : []
  const good: string[][] = []
  for (const p of picks(q.tokens, q.accepts[0]!.length)) if ((await printed([...fill(q.template, p), ...more])) === forged[id]) good.push(p)
  expect(good).toEqual(q.accepts)
})

describe('2.3 giỏ hàng theo đề IA#1', () => {
  type Item = { price: number; qty: number }
  const cartTotal = (items: Item[], round: (n: number) => unknown = Math.round) => {
    for (const { price, qty } of items) if (price < 0 || !Number.isInteger(qty) || qty <= 0) throw new RangeError('bad')
    if (!items.length) return 0
    const tien = items.reduce((s, i) => s + i.price * i.qty, 0)
    return round(tien + tien * 0.08 + (tien >= 500000 ? 0 : 30000))
  }
  const gio = [{ price: 180000, qty: 2 }, { price: 45000, qty: 1 }]
  test('p3e so chặt thì lộ ra chuỗi, in ra thì không', () => {
    assert.equal(cartTotal(gio), 467400)
    const text = cartTotal(gio, (n) => n.toFixed(0))
    expect(() => assert.equal(text, 467400)).toThrow()
    expect(String(text)).toBe('467400')
    expect((12.6).toFixed(0)).toBe('13')
  })
  test('p3f, p3g, m8 giỏ sai thì ném lỗi, giỏ rỗng ra 0', () => {
    for (const qty of [0, 1.5, -1]) assert.throws(() => cartTotal([{ price: 9000, qty }]), RangeError)
    expect(cartTotal([])).toBe(0)
    expect(9000 * -1).toBe(-9000)
  })
  test('m2, m3, m5 chuỗi và số', () => {
    expect((467400).toFixed(0)).toBe('467400')
    expect([3, 2.5, '3', NaN].map(Number.isInteger)).toEqual([true, false, false, false])
    expect((405000).toFixed(0) + 30000).toBe('40500030000')
  })
})
