import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w02/02-07'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
/** Diff sau khi nhận: bỏ dòng trừ, bỏ dấu cộng. */
const after = (code: string[]) => code.filter((l) => !l.startsWith('-')).map((l) => l.replace(/^\+ ?/, '').replace(/^export /, ''))
const before = (code: string[]) => code.filter((l) => !l.startsWith('+')).map((l) => l.replace(/^- ?/, ''))
const clean = (code: string[]) => code.filter((l) => !l.startsWith('import ')).map((l) => l.replace(/^export /, ''))
const log = () => { const out: string[] = []; return { out, console: { log: (x: unknown) => void out.push(String(x)) } } }
const red = async (run: () => Promise<unknown>) => run().then(() => 'xanh', (e) => (e instanceof assert.AssertionError ? 'đỏ' : e.name))

describe('2.7 hàm bịa', () => {
  test('mảng không có sum, last, unique; at(-1) thì có', async () => {
    for (const name of ['sum', 'last', 'unique']) expect(name in Array.prototype).toBe(false)
    expect(['T2', 'T3', 'T4'].at(-1)).toBe('T4')
    for (const id of ['02-07-m1', '02-07-s5c']) {
      const q = question(id, 'trace')
      await expect(runCode(q.code!, log())).rejects.toThrow(q.reveal[1])
      await expect(runCode(q.code!, log())).rejects.toBeInstanceOf(TypeError)
    }
  })
  test('p1a bản mới nổ, bản cũ chạy', async () => {
    const { code } = question('02-07-p1a', 'parry')
    const items = [{ tag: 'a' }, { tag: 'b' }, { tag: 'a' }]
    const go = (lines: string[]) => runCode(['const f = () => {', ...lines, '}'], { items }, 'f()')
    expect(await go(before(code!))).toEqual(['a', 'b'])
    await expect(go(after(code!))).rejects.toThrow('tags.unique is not a function')
  })
  test('p2a node:fs không có readJson', () => {
    expect('readJson' in fs).toBe(false)
    expect('readFileSync' in fs).toBe(true)
  })
})

describe('2.7 nuốt lỗi', () => {
  test.each(['02-07-m3', '02-07-s6c'])('%s in đúng', async (id) => {
    const q = question(id, 'trace')
    const s = log()
    await runCode(q.code!, { console: s.console })
    expect(s.out).toEqual([q.answer])
  })
  test('p1c, s5e: đơn hỏng mà khách thấy thành công', async () => {
    const shown: string[] = []
    const scope = { cart: [], console: log().console, saveOrder: async () => { throw new Error('hỏng') }, show: (x: string) => shown.push(x), showError: () => shown.push('báo lỗi') }
    await runCode(after(question('02-07-p1c', 'parry').code!), scope)
    expect(shown.splice(0)).toEqual(['Đặt hàng thành công!'])
    const q = question('02-07-s5e', 'spot')
    await runCode(q.code, scope, 'buy([])')
    expect(shown.splice(0)).toEqual(['Xong!'])
    await runCode(q.fixedCode, scope, 'buy([])')
    expect(shown).toEqual(['báo lỗi'])
  })
  test('p2b bản sai trả [], bản sửa ném lỗi', async () => {
    const q = question('02-07-p2b', 'spot')
    const scope = { console: log().console, fetchJson: async () => { throw new Error('500') } }
    expect(await runCode(q.code, scope, 'loadCart()')).toEqual([])
    await expect(runCode(q.fixedCode, scope, 'loadCart()')).rejects.toThrow('500')
  })
})

describe('2.7 test không thể đỏ', () => {
  const inline = { test: (_: string, f: () => void) => f(), assert }
  test('m6, p1f: phá code vẫn xanh', async () => {
    expect(await red(() => runCode(question('02-07-m6', 'trace').code!, { assert }))).toBe('xanh')
    expect(await red(() => runCode(after(question('02-07-p1f', 'parry').code!), inline))).toBe('xanh')
  })
  test('p2c, s6b: hàm hỏng thì bản sai xanh, bản sửa đỏ; hàm đúng thì bản sửa xanh', async () => {
    const good = (c: { price: number; qty?: number }[]) => c.reduce((s, i) => s + i.price * (i.qty ?? 1), 0)
    for (const [id, name] of [['02-07-p2c', 'cartTotal'], ['02-07-s6b', 'total']] as const) {
      const q = question(id, 'spot')
      expect(await red(() => runCode(clean(q.code), { ...inline, [name]: () => -1 }))).toBe('xanh')
      expect(await red(() => runCode(clean(q.fixedCode), { ...inline, [name]: () => -1 }))).toBe('đỏ')
      expect(await red(() => runCode(clean(q.fixedCode), { ...inline, [name]: good }))).toBe('xanh')
    }
  })
  test('p2h: test bị nới thì xanh với thuế sai', async () => {
    const q = question('02-07-p2h', 'spot')
    const go = (code: string[]) => red(() => runCode([...after(code).slice(0, 1), 'const vat = (n) => n * RATE;', ...after(code).slice(1)], { assert }))
    expect([await go(q.code), await go(q.fixedCode)]).toEqual(['xanh', 'xanh'])
    expect(await go([q.code[1]!, q.fixedCode[2]!])).toBe('đỏ')
  })
})

describe('2.7 diff nhận được', () => {
  test('p1d: test đỏ với ||, xanh với ??', async () => {
    const { code } = question('02-07-p1d', 'parry')
    const go = (line: string) => red(() => runCode(['const mix = (order) => {', line.slice(2), 'return sugar; };', code![2]!.slice(2)], { assert }))
    expect([await go(code![0]!), await go(code![1]!)]).toEqual(['đỏ', 'xanh'])
  })
  test('p1g: 1.5 và 0 bị chặn, bỏ luật thì test đỏ', async () => {
    const lines = after(question('02-07-p1g', 'parry').code!)
    expect(await red(() => runCode(['const check = (qty) => {', ...lines.slice(0, 3), '};', ...lines.slice(3)], { assert }))).toBe('xanh')
    expect(await red(() => runCode(['const check = (qty) => {};', ...lines.slice(3)], { assert }))).toBe('đỏ')
  })
  test('s6a chạy đúng', async () => {
    expect(await red(() => runCode(after(question('02-07-s6a', 'parry').code!), { assert }))).toBe('xanh')
  })
  test('p2f bản không dùng gói cho cùng kết quả', async () => {
    const q = question('02-07-p2f', 'spot')
    const _ = { concat: (a: unknown[], b: unknown[]) => a.concat(b) }
    for (const code of [q.code, q.fixedCode]) expect(await runCode(clean(code), { _ }, 'mergeCarts([1], [2, 3])')).toEqual([1, 2, 3])
  })
  test('p2g toFixed ra chữ, Math.round ra số', async () => {
    const q = question('02-07-p2g', 'spot')
    const cart = [{ price: 180000, qty: 2 }, { price: 45000, qty: 1 }]
    expect(await runCode(clean(q.code), { cart }, 'cartTotal(cart)')).toBe('467400')
    expect(await runCode(clean(q.fixedCode), { cart }, 'cartTotal(cart)')).toBe(467400)
  })
})
