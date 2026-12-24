import express, { type RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w09/09-08'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { isHtml, isJson, notFound, onError, quietExpress, runCode, withServer, type Reply } from './helpers'

// Các câu order đã được express.test.ts chạy đủ mọi cách xếp trên Express thật.
const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const BAND = { Authorization: 'Bearer demo' }
const post = (body: string, headers = {}): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body })
const shape = (r: Reply) => `${r.status}, ${isJson(r) ? 'dạng JSON' : isHtml(r) ? 'trang HTML' : 'không có nội dung'}`
const boom = () => { throw new Error('relation "orders_2026" does not exist') }

type Send = (path: string, init?: RequestInit) => Promise<Reply>
async function play<T>(code: string[], run: (send: Send, printed: string[]) => Promise<T>, extra: Record<string, unknown> = {}) {
  const printed: string[] = []
  const app = quietExpress()
  const requireAuth: RequestHandler = (req, res, next) => (req.headers.authorization ? next() : void res.status(401).json({}))
  const log = (x: unknown) => void printed.push(String(x))
  const scope: Record<string, unknown> = {
    app, express, notFound, onError, requireAuth, list: ((_q, res) => void res.json([])) as RequestHandler,
    shirts: { a1: { price: 90 }, a2: { price: 120 } }, orders: [], taken: new Set([10]), console: { log, error: log }, ...extra,
  }
  await runCode(code, scope)
  return withServer(app, (send) => run(send, printed))
}

/** Gọi thẳng một handler trong đề với req giả, trả về mã, nội dung và lỗi ném ra. */
async function call(code: string[], req: unknown, scope: Record<string, unknown> = {}) {
  const out: { status: number; body: unknown; thrown?: string } = { status: 200, body: undefined }
  const res = { status: (n: number) => { out.status = n; return res }, json: (b: unknown) => { out.body = b }, end: () => undefined }
  const fn = (await runCode(code, scope, 'buy')) as (a: unknown, b: unknown) => unknown
  try { await fn(req, res) } catch (e) { out.thrown = (e as Error).message }
  return out
}

describe('9.8 thư xấu ngày càng xấu', () => {
  test.each([
    ['09-08-p3a', '/orders', post('{"id":"zz"}')],
    ['09-08-p3b', '/buy', post('{}')],
    ['09-08-p3d', '/shirts', undefined],
  ] as const)('%s', async (id, path, init) => {
    const q = question(id, 'trace')
    expect(await play(q.code!, async (send) => shape(await send(path, init)), { save: async () => boom(), list: boom })).toBe(q.answer)
  })

  test.each([['09-08-p3c', '/shirts', undefined, 500], ['09-08-p3g', '/shirts', undefined, 500], ['09-08-m5', '/orders', post('{}'), 401]] as const)('%s in đúng thứ tự', async (id, path, init, status) => {
    const q = question(id, 'trace')
    const got = await play(q.code!, async (send, printed) => [(await send(path, init)).status, printed.join(', ')])
    expect(got).toEqual([status, q.answer])
  })

  test('p3e ba lá thư, một đơn', async () => {
    const q = question('09-08-p3e', 'trace')
    const orders: unknown[] = []
    const got = await play(q.code!, async (send) => [
      (await send('/orders', post('{"id":"a1"}'))).status,
      (await send('/orders', post('{"id":', BAND))).status,
      (await send('/orders', post('{"id":"a1"}', BAND))).status,
    ], { orders })
    expect([got, String(orders.length)]).toEqual([[401, 400, 201], q.answer])
  })

  test('p3f lỗi mang số 409', async () => {
    const q = question('09-08-p3f', 'trace')
    expect(await play(['app.use(express.json());', ...q.code!], async (send) => [String((await send('/orders', post('{"no":10}'))).status), (await send('/orders', post('{"no":7}'))).status])).toEqual([q.answer, 201])
  })
})

describe('9.8 tìm chỗ rò', () => {
  const minh = { user: { id: 'minh' }, body: { id: 'a1', userId: 'ha', qty: -3 } }
  test('p2a chủ đơn', async () => {
    const q = question('09-08-p2a', 'spot')
    const owner = async (code: string[]) => (await call(code, minh, { shirts: { a1: { price: 90 } }, orders: [] })).body
    expect(await owner(q.code)).toEqual({ owner: 'ha', total: 90 })
    expect(await owner(q.fixedCode)).toEqual({ owner: 'minh', total: 90 })
  })
  test('p2b nuốt lỗi thành 200', async () => {
    const q = question('09-08-p2b', 'spot')
    expect(await call(q.code, minh, { save: async () => boom() })).toEqual({ status: 200, body: { ok: false } })
    expect((await call(q.fixedCode, minh, { save: async () => boom() })).thrown).toContain('orders_2026')
  })
  test('p2f ghi sổ trước khi soi', async () => {
    const q = question('09-08-p2f', 'spot')
    const go = async (code: string[]) => { const orders: unknown[] = []; return [(await call(code, minh, { orders })).status, orders.length] }
    expect([await go(q.code), await go(q.fixedCode)]).toEqual([[400, 1], [400, 0]])
  })
  test('p2c, p2e, s5d tấm lưới', async () => {
    const hit = (code: string[], path: string) => play(['app.use(express.json());', "app.post('/no', () => {});", "app.get('/boom', boom);", ...code], async (send) => send(path, path === '/boom' ? undefined : post('{"a')), { boom })
    const c = question('09-08-p2c', 'spot')
    expect([(await hit(c.code, '/no')).status, (await hit(c.fixedCode, '/no')).status]).toEqual([500, 400])
    for (const id of ['09-08-p2e', '09-08-s5d']) {
      const q = question(id, 'spot')
      expect((await hit(q.code, '/boom')).text).toContain('orders_2026')
      const good = await hit(q.fixedCode, '/boom')
      expect([shape(good), good.text.includes('orders_2026')]).toEqual(['500, dạng JSON', false])
    }
  })
  test('p2d thư lạc nhận HTML', async () => {
    const q = question('09-08-p2d', 'spot')
    const go = (code: string[]) => play(code, async (send) => shape(await send('/nope')))
    expect([await go(q.code), await go(q.fixedCode)]).toEqual(['404, trang HTML', '404, dạng JSON'])
  })
  test('p2g Sync chặn cả luồng, await thì không', async () => {
    const q = question('09-08-p2g', 'spot')
    const slow = () => { const end = Date.now() + 250; while (Date.now() < end); return 'gia' }
    const later = () => new Promise((r) => setTimeout(() => r('ao'), 250))
    const go = (code: string[]) => play(code, async (send) => {
      const order: string[] = []
      await Promise.all([send('/prices').then(() => order.push('giá')), send('/quick').then(() => order.push('khách khác'))])
      return order[0]
    }, { readFileSync: slow, readFile: later })
    const quick = "app.get('/quick', (q, res) => res.send('ok'));"
    expect(await go([...q.fixedCode, quick])).toBe('khách khác')
    expect(q.code[1]).toContain('readFileSync')
  })
  test('p2h khoá dự phòng', async () => {
    const q = question('09-08-p2h', 'spot')
    const start = async (code: string[]) => {
      let up = false
      const env = { process: { env: {} }, app: { listen: () => { up = true } } }
      try { await runCode(code.map((l) => l.replace('export ', '')), env) } catch { /* dừng hẳn */ }
      return up
    }
    expect([await start(q.code), await start(q.fixedCode)]).toEqual([true, false])
  })
  test('m8 một mẫu lỗi', async () => {
    const q = question('09-08-m8', 'spot')
    const codes = (code: string[]) => runCode(code, {}, '[e401, e404, e500].map((e) => e.error?.code)')
    expect(await codes(q.code)).toEqual(['UNAUTHORIZED', undefined, 'SERVER_ERROR'])
    expect(await codes(q.fixedCode)).toEqual(['UNAUTHORIZED', 'NOT_FOUND', 'SERVER_ERROR'])
  })
})

test('m1, m4: body rách, và total bị bỏ qua', async () => {
  const code = ['app.use(express.json());', "app.post('/orders', (req, res) => { res.status(201).json({ total: 90000 * req.body.qty }); });", 'app.use(onError);']
  await play(code, async (send) => {
    expect(shape(await send('/orders', post('{"qty":2')))).toBe(question('09-08-m1', 'parry').answer)
    const r = await send('/orders', post('{"qty":2,"total":1}'))
    expect(`${r.status}, total ${JSON.parse(r.text).total}`).toBe(question('09-08-m4', 'parry').answer)
  })
})

test('phần học: code in đúng chữ', async () => {
  for (const id of ['09-08-s5e', '09-08-s6c', '09-08-s6e']) {
    const q = question(id, 'trace')
    const printed: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => printed.push(String(x)) } })
    expect(printed.join(', ')).toBe(q.answer)
  }
  const d = question('09-08-s6d', 'spot')
  const order = (code: string[]) => runCode(code, { shirts: { a1: { price: 90 } }, req: { user: { id: 'minh' }, body: { id: 'a1', price: 1 } } }, 'order')
  expect([await order(d.code), await order(d.fixedCode)]).toEqual([{ owner: 'minh', total: 1 }, { owner: 'minh', total: 90 }])
  const b = question('09-08-s6b', 'spot')
  const sent: unknown[] = []
  await runCode(b.code, { id: 7, removeOrder: async () => boom(), res: { json: (x: unknown) => sent.push(x) } })
  expect(sent).toEqual([{ loi: 'hỏng rồi' }])
  await expect(runCode(b.fixedCode, { id: 7, removeOrder: async () => boom(), res: {} })).rejects.toThrow()
})
