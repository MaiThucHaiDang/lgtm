import express, { type RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import type { PipeItem, PipeRequest } from '../../src/content/schema'
import { runPipeline } from '../../src/engine/pipeline'
import { allLevels, allQuestions, isHtml, isJson, notFound, onError, question, quietExpress, runCode, withServer } from './helpers'

const JSON_HEAD = { 'Content-Type': 'application/json' }
const post = (body: string, headers = {}) => ({ method: 'POST', headers: { ...JSON_HEAD, ...headers }, body })
const createBooking: RequestHandler = (req, res) => void res.status(201).json({ pitch: req.body.pitch })
const listPitches: RequestHandler = (_req, res) => void res.json([])
const requireAuth: RequestHandler = (req, res, next) =>
  req.headers.authorization ? next() : void res.status(401).json({ error: { code: 'UNAUTHORIZED' } })
const scope = { express, notFound, onError, createBooking, listPitches, list: listPitches, requireAuth }

/** Dựng app Express thật từ các đốt trong đề. */
function realApp(items: PipeItem[], request: PipeRequest) {
  const app = quietExpress()
  for (const { acts } of items) {
    switch (acts.type) {
      case 'log': app.use((_q, _s, next) => next()); break
      case 'json': app.use(express.json()); break
      case 'guard': app.use(acts.path, requireAuth); break
      case 'notFound': app.use(notFound); break
      case 'error': app.use(onError); break
      case 'route': {
        const handler: RequestHandler = async (req, res) => {
          if (acts.needsBody) {
            const { pitch } = req.body
            void pitch
          }
          if (request.crash) throw new Error('database sập')
          res.status(acts.status).json({ ok: true })
        }
        app[acts.method.toLowerCase() as 'get' | 'post' | 'patch' | 'delete'](acts.path, handler)
      }
    }
  }
  return app
}

function init(r: PipeRequest): RequestInit {
  const headers: Record<string, string> = r.token ? { Authorization: 'Bearer demo' } : {}
  if (!r.body || r.body === 'none') return { method: r.method, headers }
  return { method: r.method, headers: { ...headers, ...JSON_HEAD }, body: r.body === 'ok' ? '{"pitch":"A1"}' : '{"pitch":"A' }
}

const permutations = <T,>(xs: T[]): T[][] =>
  xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]))

describe('mô phỏng ống dẫn trùng với Express thật', () => {
  const demos = allLevels.flatMap((l) => l.briefing.flatMap((b, i) =>
    b.demo.type === 'pipeline' ? [{ id: `${l.id} thẻ ${i + 1}`, items: b.demo.items, simulate: [b.demo.request] }] : []))
  const orders = allQuestions.filter((q) => q.kind === 'order')
  test.concurrent.each([...demos, ...orders])('$id: mọi cách xếp, mọi request', async ({ items, simulate }) => {
    await Promise.all(permutations(items).flatMap((order) => simulate.map(async (r) => {
      const real = await withServer(realApp(order, r), (send) => send(r.path, init(r)))
      const mine = runPipeline(order, r)
      const where = `${order.map((i) => i.id).join(' → ')} · ${r.label}`
      expect({ where, status: mine.status, json: mine.json }).toEqual({ where, status: real.status, json: isJson(real) })
    })))
  })
})

/** Đề nào không tự tạo app thì được đưa sẵn một app. */
async function appFrom(code: string[], extra: Record<string, unknown> = {}) {
  const own = code[0]!.startsWith('const app')
  const app = own ? undefined : quietExpress()
  const built = (await runCode(code, { ...scope, ...extra, ...(app ? { app } : {}) }, 'app')) as ReturnType<typeof quietExpress>
  built.set('env', 'test')
  return built
}

describe('9.2 các đoạn code trong đề', () => {
  test('p2a json đứng sau route: 500; đưa lên trước: 201', async () => {
    const q = question('09-02-p2a', 'spot')
    const go = async (code: string[]) => withServer(await appFrom(code), (send) => send('/bookings', post('{"pitch":"A1"}')))
    expect((await go(q.code)).status).toBe(500)
    expect((await go(q.fixedCode)).status).toBe(201)
  })

  test('p2b 404 nuốt route đứng sau', async () => {
    const q = question('09-02-p2b', 'spot')
    const go = async (code: string[]) => withServer(await appFrom(code), async (send) =>
      [(await send('/pitches')).status, (await send('/bookings', post('{}'))).status])
    expect(await go(q.code)).toEqual([200, 404])
    expect(await go(q.fixedCode)).toEqual([200, 201])
  })

  test.each(['09-02-p2c', '09-02-p2d'])('%s body hỏng: bản sai ra HTML, bản đúng ra JSON', async (id) => {
    const q = question(id, 'spot')
    const go = async (code: string[]) => withServer(await appFrom(code), (send) => send('/bookings', post('{"pitch":')))
    const bad = await go(q.code)
    expect([bad.status, isHtml(bad)]).toEqual([400, true])
    const good = await go(q.fixedCode)
    expect([good.status, isJson(good)]).toEqual([400, true])
  })

  test('p2e gác đứng sau route thì không gác', async () => {
    const q = question('09-02-p2e', 'spot')
    const remove: RequestHandler = (_req, res) => void res.sendStatus(204)
    const go = async (code: string[]) => withServer(await appFrom(code, { remove }), async (send) => [
      (await send('/pitches/3', { method: 'DELETE' })).status,
      (await send('/pitches/3', { method: 'DELETE', headers: { Authorization: 'Bearer demo' } })).status,
    ])
    expect(await go(q.code)).toEqual([204, 204])
    expect(await go(q.fixedCode)).toEqual([401, 204])
  })

  test('p2f stack trace lộ đường dẫn file', async () => {
    const q = question('09-02-p2f', 'spot')
    const go = async (code: string[]) => {
      const app = quietExpress()
      app.get('/', () => { throw new Error('hỏng') })
      await runCode(code, { app, console: { error() {} } })
      return withServer(app, (send) => send('/'))
    }
    expect((await go(q.code)).text).toContain('express.test.ts')
    const good = await go(q.fixedCode)
    expect([good.status, good.text.includes('express.test.ts')]).toEqual([500, false])
  })

  test('m5 thứ tự log', async () => {
    const q = question('09-02-m5', 'trace')
    const log: string[] = []
    const app = quietExpress()
    await runCode(q.code!, { app, console: { log: (x: string) => log.push(x) } })
    await withServer(app, (send) => send('/pitches'))
    expect(log.join(', ')).toBe(q.answer)
  })

  test.each([
    ['09-02-p3a', '/nope', undefined],
    ['09-02-p3b', '/bookings', post('{"pitch":')],
    ['09-02-p3c', '/bookings', post('{"pitch":"A1"}')],
  ] as const)('%s đoán đúng kết quả', async (id, path, request) => {
    const q = question(id, 'trace')
    const r = await withServer(await appFrom(q.code!), (send) => send(path, request))
    expect(`${r.status}, ${isJson(r) ? 'dạng JSON' : 'trang HTML'}`).toBe(q.answer)
    expect(q.reveal[0]).toContain(`HTTP/1.1 ${r.status}`)
    expect(r.type).toContain(q.reveal[1]!.replace('Content-Type: ', ''))
    expect(r.text).toContain(q.reveal[2]!.replace('…', '').trim())
  })

  test('m2 route trước json: req.body là undefined; m3 quên next(): treo; m4 đếm tham số', async () => {
    let seen: unknown = 'chưa chạy'
    const early = quietExpress()
    early.post('/', (req, res) => { seen = req.body; res.end() })
    early.use(express.json())
    await withServer(early, (send) => send('/', post('{"a":1}')))
    expect(seen).toBeUndefined()

    const stuck = quietExpress()
    stuck.use(() => {})
    stuck.use(notFound)
    await withServer(stuck, async (send) => {
      await expect(send('/', { signal: AbortSignal.timeout(300) })).rejects.toThrow()
    })

    const renamed = quietExpress()
    renamed.get('/', () => { throw new Error('hỏng') })
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- chính số tham số là thứ đang thử
    renamed.use(((e: Error, _q: unknown, s: express.Response, _n: unknown) => void s.status(500).json({ e: e.message })) as express.ErrorRequestHandler)
    renamed.use(notFound)
    expect(isJson(await withServer(renamed, (send) => send('/')))).toBe(true)
  })
})

describe('9.2 phần học', () => {
  const booking = async (code: string[]) => (await withServer(await appFrom(code, { create: createBooking }), (send) => send('/bookings', post('{"pitch":"A1"}')))).status

  test('s5a trạm 404 chen lên trước thì đặt sân ra 404', async () => {
    const q = question('09-02-s5a', 'spot')
    expect([await booking(q.code), await booking(q.fixedCode)]).toEqual([404, 201])
  })
  test('s5b mở phong bì trễ thì đặt sân ra 500', async () => {
    const q = question('09-02-s5b', 'spot')
    expect([await booking(q.code), await booking(q.fixedCode)]).toEqual([500, 201])
  })
  test('s4b chỉ hàm đủ bốn tham số mới hứng được lỗi', async () => {
    const q = question('09-02-s4b', 'parry')
    const caught = async (params: string) => {
      const app = quietExpress()
      app.get('/', () => { throw new Error('hỏng') })
      app.use(await runCode([], {}, `${params} => res.status(500).json({ caught: true })`) as RequestHandler)
      return isJson(await withServer(app, (send) => send('/')))
    }
    const works = await Promise.all(q.options.map(async (o) => ((await caught(o)) ? [o] : [])))
    expect(works.flat()).toEqual([q.answer])
  })
})
