import { describe, expect, test } from 'vitest'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import level from '../../src/content/worlds/w09/09-03'
import { database, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === `09-03-${id}`)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const PRICES: Record<string, number> = { ao: 890000, cam: 20000, suoi: 10000 }
const { db, pool } = await database(`
  CREATE TABLE products (id text PRIMARY KEY, price int);
  INSERT INTO products VALUES ('ao', 890000), ('cam', 20000), ('suoi', 10000);
  CREATE TABLE orders (id int, customer_id text, qty int, price int, total int);
`)
const costOf = async (id: string) => (await pool.query('SELECT price FROM products WHERE id = $1', [id])).rows[0]!['price'] as number

type Row = Record<string, unknown>
interface Seen { saved?: unknown[]; status?: number; json?: Row }

/** Chạy thân handler nguyên văn như trong đề, ghi lại thứ được lưu và được trả lời. Hà đang đăng nhập. */
async function handle(code: string[], body: Row, scope: Row = {}): Promise<Seen> {
  const seen: Seen = {}
  const res = {
    status: (n: number) => { seen.status = n; return res },
    json: (j: Row) => { seen.json = j; return res },
  }
  await runCode(code, {
    req: { body, user: { id: 'ha' }, params: { id: 1 } }, res, pool, costOf, prices: PRICES, loi: {}, don: {},
    save: async (...a: unknown[]) => { seen.saved = a },
    saveOrder: async (o: unknown) => { seen.saved = [o] },
    bad: (r: typeof res) => r.status(400).json({}),
    discountOf: async (c?: string) => (c === 'TET' ? 5000 : 0),
    createUser: async (name: string, email: string, role: string) => ({ name, email, role }),
    findOrder: async () => ({ id: 1, total: 190000 }),
    payUrl: (id: number, amount: number) => `/pay?id=${id}&amount=${amount}`,
    ...scope,
  })
  return seen
}
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const good = (id: string) => { const q = question(id, 'forge'); return fill(q.template, q.accepts[0]!) }
const last = (s: Seen) => s.saved!.at(-1)

describe('9.3 câu spot: bản sai lộ đúng triệu chứng, bản sửa thì không', () => {
  test('m4, p1b, p1g: giá của khách', async () => {
    for (const id of ['m4', 'p1g']) {
      const q = question(id, 'spot')
      const body = { productId: 'ao', qty: 1, price: 1 }
      expect(last(await handle(q.code, body))).toBe(1)
      expect(last(await handle(q.fixedCode, body))).toBe(890000)
    }
    const q = question('p1b', 'spot')
    const body = { items: [{ id: 'ao', qty: 1, price: 1 }, { id: 'cam', qty: 2, price: 1 }] }
    expect(last(await handle(q.code, body))).toBe(3)
    expect(last(await handle(q.fixedCode, body))).toBe(930000)
  })
  test('p1a: chỉ sai khi phiếu có total', async () => {
    const q = question('p1a', 'spot')
    const honest = { productId: 'ao', qty: 1 }
    expect((await handle(q.code, honest)).json).toMatchObject({ total: 890000 })
    expect(await handle(q.code, { ...honest, total: 1 })).toMatchObject({ status: 201, json: { price: 890000, total: 1 } })
    expect((await handle(q.fixedCode, { ...honest, total: 1 })).json).toMatchObject({ total: 890000 })
  })
  test('p1c: đơn ghi tên người khác, chạy trên Express thật', async () => {
    const q = question('p1c', 'spot')
    const owners: unknown[] = []
    for (const code of [q.code, q.fixedCode]) {
      const app = quietExpress()
      const express = (await import('express')).default
      app.use(express.json())
      const requireAuth = (req: { user?: unknown }, _res: unknown, next: () => void) => { req.user = { id: 'ha' }; next() }
      await runCode(code, { app, requireAuth, costOf, save: async (o: unknown) => { owners.push(o) } })
      const r = await withServer(app, (send) => send('/api/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: 'cam', qty: 2, userId: 'minh' }),
      }))
      expect([r.status, JSON.parse(r.text)]).toEqual([201, { total: 40000 }])
    }
    expect(owners).toEqual(['minh', 'ha'])
  })
  test('p1d: chép cả phiếu', async () => {
    const q = question('p1d', 'spot')
    const body = { productId: 'cam', qty: 1, status: 'paid', total: 1 }
    expect(last(await handle(q.code, body))).toMatchObject({ status: 'paid', total: 1 })
    expect(last(await handle(q.fixedCode, body))).toEqual({ status: 'placed', total: 20000, productId: 'cam', qty: 1 })
  })
  test('p1e: tự phong nhân viên', async () => {
    const q = question('p1e', 'spot')
    const body = { name: 'Chi', email: 'c@x', role: 'staff' }
    expect((await handle(q.code, body)).json).toMatchObject({ user: { role: 'staff' } })
    expect((await handle(q.fixedCode, body)).json).toMatchObject({ user: { role: 'customer' } })
  })
  test('p1f: đòi thiếu tiền', async () => {
    const q = question('p1f', 'spot')
    expect((await handle(q.code, { amount: 1000 })).json).toEqual({ url: '/pay?id=1&amount=1000' })
    expect((await handle(q.fixedCode, { amount: 1000 })).json).toEqual({ url: '/pay?id=1&amount=190000' })
  })
  test('p1h: tự phát giảm giá', async () => {
    const q = question('p1h', 'spot')
    const body = { productId: 'cam', qty: 1, discount: 20000, code: 'TET' }
    expect(last(await handle(q.code, body))).toBe(0)
    expect(last(await handle(q.fixedCode, body))).toBe(15000)
  })
  test('chương nối s5c, s6a', async () => {
    const c = question('s5c', 'spot')
    expect(last(await handle(c.code, { productId: 'ao', total: 1 }))).toBe(1)
    expect(last(await handle(c.fixedCode, { productId: 'ao', total: 1 }))).toBe(890000)
    const a = question('s6a', 'spot')
    const body = { items: [{ id: 'ao', price: 1 }] }
    const run = (code: string[]) => runCode(code, { req: { body }, prices: PRICES }, 'total')
    expect([await run(a.code), await run(a.fixedCode)]).toEqual([1, 890000])
  })
})

describe('9.3 câu forge', () => {
  const total = (code: string[], body: Row) => runCode(code, { req: { body }, pool, prices: PRICES, costOf }, 'total')
  test('p2a, p2b, s5d: tổng không phụ thuộc giá trên phiếu', async () => {
    const lie = { productId: 'cam', qty: 2, price: 1, total: 1 }
    expect(await total(good('p2a'), lie)).toBe(40000)
    expect(await total(good('s5d'), lie)).toBe(40000)
    const q = question('p2b', 'forge')
    for (const a of q.accepts) {
      expect(await total(fill(q.template, a), { items: [{ id: 'cam', qty: 2, price: 1 }, { id: 'suoi', qty: 1, price: 1 }] })).toBe(50000)
    }
  })
  test('p2c: chủ từ token, tổng từ server', async () => {
    await db.exec('DELETE FROM orders')
    await handle(good('p2c'), { userId: 'minh', total: 1 }, { price: 20000, qty: 2 })
    expect((await pool.query('SELECT customer_id, total FROM orders')).rows).toEqual([{ customer_id: 'ha', total: 40000 }])
  })
  test('p2d: staff không có đường vào; lấy cả role thì code không chạy', async () => {
    const q = question('p2d', 'forge')
    const roles: string[] = []
    const scope = { createUser: async (_n: string, _e: string, r: string) => { roles.push(r) } }
    const body = { name: 'Chi', email: 'c@x', role: 'staff' }
    await handle(good('p2d'), body, scope)
    await handle(fill(q.template, ['name, email', 'req.body.role']), body, scope)
    expect(roles).toEqual(['customer', 'staff'])
    await expect(handle(fill(q.template, ['name, email, role', "'customer'"]), body, scope)).rejects.toThrow(SyntaxError)
  })
  test('p2f, s6f: số lượng âm', async () => {
    const q = question('p2f', 'forge')
    expect(await handle(good('p2f'), { productId: 'cam', qty: -2 })).toEqual({ status: 400, json: {} })
    expect((await handle(good('p2f'), { productId: 'cam', qty: 1 })).saved).toEqual(['cam', 1])
    expect((await handle(fill(q.template, ['qty > 0', 'res.status(201).json(don)']), { productId: 'cam', qty: -2 })).saved).toEqual(['cam', -2])
    expect((await handle(good('s6f'), { qty: -2 })).status).toBe(400)
    expect((await handle(good('s6f'), { qty: 1 })).status).toBeUndefined()
  })
  test('p2g: trả thiếu thì 409, trả đủ thì đánh dấu', async () => {
    const paidIds: number[] = []
    const run = (paid: number) => handle(good('p2g'), {}, { id: 1, paid, markPaid: async (id: number) => { paidIds.push(id) } })
    expect((await run(1000)).status).toBe(409)
    expect(paidIds).toEqual([])
    expect((await run(190000)).status).toBeUndefined()
    expect(paidIds).toEqual([1])
  })
  test('p2h: database tự nhân lại tổng', async () => {
    await db.exec("DELETE FROM orders; INSERT INTO orders VALUES (1, 'ha', 1, 20000, 20000), (2, 'minh', 1, 20000, 20000)")
    await handle(good('p2h'), { qty: 10, total: 1 })
    expect((await pool.query('SELECT qty, total FROM orders ORDER BY id')).rows).toEqual([{ qty: 10, total: 200000 }, { qty: 1, total: 20000 }])
    await expect(handle(fill(question('p2h', 'forge').template, ['$3', 'req.params.id']), { qty: 10 })).rejects.toThrow()
  })
})

describe('9.3 câu về test', () => {
  const cheated = async (b: Row) => ({ body: { total: b['total'] ?? ((b['price'] as number) ?? PRICES[b['productId'] as string]!) * (b['qty'] as number) } })
  const honest = async (b: Row) => ({ body: { total: PRICES[b['productId'] as string]! * (b['qty'] as number) } })
  const green = async (code: string[], order: unknown) => {
    try { await runCode(code, { order, expect }); return true } catch { return false }
  }
  test('p2e, s6c, m7: chỉ phiếu nói dối mới phân biệt được', async () => {
    for (const id of ['p2e', 's6c']) {
      expect([await green(good(id), cheated), await green(good(id), honest)]).toEqual([false, true])
    }
    const q = question('p2e', 'forge')
    const truthful = fill(q.template, ['price: 20000', '40000'])
    expect([await green(truthful, cheated), await green(truthful, honest)]).toEqual([true, true])
    const praise = fill(q.template, ['price: 1', '2'])
    expect([await green(praise, cheated), await green(praise, honest)]).toEqual([true, false])
  })
  test('p3f: xanh dù server còn lỗi', async () => {
    const q = question('p3f', 'trace')
    expect(await green(q.code!, async (b: Row) => ({ body: { total: b['total'] ?? 20000 * (b['qty'] as number) } }))).toBe(true)
    expect(q.answer.startsWith('Xanh')).toBe(true)
  })
})

describe('9.3 câu trace: chạy thật đúng đáp án', () => {
  test.each(['p3a', 'p3b', 'p3c', 'p3d', 'p3e', 'p3g', 's6b', 's6e'])('%s', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (...a: unknown[]) => out.push(a.join(' ')) } })
    expect(out).toEqual([q.answer])
  })
  test('s5e, s5f, s6d', async () => {
    const e = question('s5e', 'trace')
    expect(String(await runCode([e.code![0]!], {}, e.code![1]))).toBe(e.answer)
    expect(await runCode(question('s5f', 'parry').code!, { req: { body: { productId: 'cam', qty: 2, price: 1 } } }, 'typeof price')).toBe('undefined')
    const d = question('s6d', 'parry').code!
    expect(await runCode(d, { req: { body: { role: 'staff' } } }, 'role')).toBe('staff')
    expect(await runCode(d, { req: { body: {} } }, 'role')).toBe('customer')
  })
})
