import { transformSync } from 'esbuild'
import type { Express, RequestHandler } from 'express'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import express from 'express'
import level from '../../src/content/worlds/w08/08-03'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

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
const printed = async (code: string[], scope: Record<string, unknown> = {}) => {
  const out: string[] = []
  await runCode(code, { console: { log: (...x: unknown[]) => void out.push(x.map(String).join(' ')) }, ...scope })
  return out
}

const PRODUCTS = [{ id: 'cap', name: 'Cap', price: 90 }, { id: 'hoodie', name: 'Hoodie', price: 350 }]
/** Server làm đúng contract. */
function api(): Express {
  const app = quietExpress()
  app.use(express.json())
  app.get('/api/products', (req, res) => void res.json(PRODUCTS.filter((p) => p.id.includes(String(req.query.q ?? '')))))
  app.get('/api/products/:id', (req, res) => {
    const p = PRODUCTS.find((x) => x.id === req.params.id)
    if (p) return void res.json(p)
    res.status(404).json({ error: { code: 'NOT_FOUND', message: `No product with id ${req.params.id}` } })
  })
  app.post('/api/orders', (_req, res) => void res.status(201).json({ id: 1 }))
  return app
}

// Dev server Vite thật, với đúng một index.html, và /api thật được chuyển sang server ở trên.
let vite: ViteDevServer
let dir: string
let base: string
const server = api().listen(0, '127.0.0.1')
beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'lgtm-vite-'))
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>shop</title>')
  vite = await createServer({
    root: dir, configFile: false, logLevel: 'silent', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null, ws: false }, optimizeDeps: { noDiscovery: true },
    plugins: [{
      name: 'mock',
      configureServer: (s) => void s.middlewares.use((req, res, next) => {
        const known = /^\/api\/(products(\/\w+)?|orders)(\?|$)/.test(req.url ?? '')
        if (!known) return next()
        void fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}${req.url}`).then(async (r) => {
          res.statusCode = r.status
          res.setHeader('content-type', r.headers.get('content-type') ?? '')
          res.end(await r.text())
        })
      }),
    }],
  })
  await vite.listen()
  base = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}`
})
afterAll(async () => { await vite.close(); server.close(); rmSync(dir, { recursive: true, force: true }) })
const get = (path: string, init?: RequestInit) => fetch(base + path, init)

describe('8.3 mở túi xem hàng', () => {
  test.each(['08-03-m4', '08-03-s6b', '08-03-s6c', '08-03-p2d', '08-03-p2h'])('%s chạy thẳng', async (id) => {
    const q = question(id, 'trace')
    expect(await printed(q.code!)).toEqual([q.answer])
  })
  test('p2a, m3, p3g: đường bịa nhận 200 text/html từ Vite', async () => {
    const q = question('08-03-p2a', 'trace')
    expect(await printed(q.code!, { fetch: get })).toEqual([q.answer])
    for (const path of ['/api/product/cap', '/api/hot-deals']) {
      const res = await get(path)
      expect([res.status, res.headers.get('content-type')]).toEqual([200, 'text/html'])
      expect(await res.text()).toMatch(/^<!doctype html>/i)
    }
  })
  test('p2b qua được res.ok, nghẹn ở res.json()', async () => {
    const q = question('08-03-p2b', 'trace')
    expect(await printed(q.code!, { fetch: get, url: '/api/hot-deals' })).toEqual([q.answer])
  })
  test('p2c lỗi đúng khuôn thì đọc được mã', async () => {
    const q = question('08-03-p2c', 'trace')
    expect(await printed(q.code!, { fetch: get })).toEqual([q.answer])
  })
  test('m2 chỉ một lời gọi có trong contract', async () => {
    const q = question('08-03-m2', 'parry')
    for (const o of q.options) {
      const [method, path] = o.split(' ') as [string, string]
      const hit = await withServer(api(), async (send) => (await send(path, { method })).status)
      expect([o, hit]).toEqual([o, o === q.answer ? 200 : 404])
    }
  })
})

describe('8.3 dò hiệp ước', () => {
  test('p1a thiếu chữ s', async () => {
    const q = question('08-03-p1a', 'spot')
    const load = async (code: string[]) => (await runCode(code, { fetch: get }, 'loadProduct')) as (id: string) => Promise<unknown>
    await expect((await load(q.code))('cap')).rejects.toThrow('Unexpected token')
    expect(await (await load(q.fixedCode))('cap')).toEqual(PRODUCTS[0])
  })
  test('p1b, s6a trường bịa', async () => {
    const q = question('08-03-p1b', 'spot')
    const show = async (code: string[]) => ((await runCode(code, {}, 'show')) as (p: unknown) => string[])(PRODUCTS[0]).join('|')
    expect(await show(q.code)).toContain('Còn undefined đ')
    expect(await show(q.fixedCode)).not.toContain('undefined')
    const s = question('08-03-s6a', 'spot')
    const html = async (code: string[]) => {
      const js = transformSync(code.join('\n'), { loader: 'jsx', jsxFactory: 'h' }).code
      const h = (tag: string, _p: unknown, ...kids: unknown[]) => `<${tag}>${kids.map((k) => k ?? '').join('')}</${tag}>`
      return ((await runCode([js], { h }, 'Card')) as (x: unknown) => string)({ p: PRODUCTS[0] })
    }
    expect(await html(s.code)).toContain('<b> sao</b>')
    expect(await html(s.fixedCode)).not.toContain('sao')
  })
  test('p1c sai kiểu thư', async () => {
    const q = question('08-03-p1c', 'spot')
    const status = (code: string[]) => withServer(api(), async (send) => {
      const place = (await runCode(code, { fetch: send, JSON_TYPE: { 'Content-Type': 'application/json' } }, 'placeOrder')) as (o: unknown) => Promise<{ status: number }>
      return (await place({ name: 'Bình' })).status
    })
    expect([await status(q.code), await status(q.fixedCode)]).toEqual([404, 201])
  })
  test('p1d chờ nhầm số', async () => {
    const q = question('08-03-p1d', 'spot')
    const say = async (code: string[]) => ((await runCode(code, {}, 'onAnswer')) as (r: Response) => Promise<string>)(Response.json({ id: 1 }, { status: 201 }))
    expect([await say(q.code), await say(q.fixedCode)]).toEqual(['Đặt hàng thất bại', 'Đơn #1'])
  })
  test('p1e, p3d khuôn lỗi phía server', async () => {
    const body = (code: string[]) => {
      const app = quietExpress()
      return runCode(code, { app, find: () => undefined }).then(() => withServer(app, async (send) => {
        const r = await send('/api/products/nope')
        return [r.status, Object.keys(JSON.parse(r.text) as object)[0]]
      }))
    }
    const q = question('08-03-p1e', 'spot')
    expect([await body(q.code), await body(q.fixedCode)]).toEqual([[404, 'msg'], [404, 'error']])
    const app = quietExpress()
    app.use(new Function('req', 'res', fill('08-03-p3d').join('\n')) as RequestHandler)
    const r = await withServer(app, (send) => send('/'))
    expect([r.status, JSON.parse(r.text)]).toEqual([404, { error: { code: 'NOT_FOUND', message: 'Không có món này' } }])
  })
  test('p1f mã lỗi bịa', async () => {
    const q = question('08-03-p1f', 'spot')
    const data = await (await get('/api/products/nope')).json()
    const say = async (code: string[]) => ((await runCode(code, {}, 'messageFor')) as (d: unknown) => string)(data)
    expect([await say(q.code), await say(q.fixedCode)]).toEqual(['Thử lại nhé', 'Không có món này'])
  })
  test('p1h tên ô tìm bịa', async () => {
    const q = question('08-03-p1h', 'spot')
    const count = async (code: string[]) => (await ((await runCode(code, { fetch: get }, 'search')) as (t: string) => Promise<unknown[]>)('cap')).length
    expect([await count(q.code), await count(q.fixedCode)]).toEqual([2, 1])
  })
  test('m8, s5c đường nào có trong contract', async () => {
    for (const [id, bad] of [['08-03-m8', 6], ['08-03-s5c', 5]] as const) {
      const q = question(id, 'spot')
      const rules = q.code.flatMap((l) => l.match(/^\/\/ \w+ +(\S+)/)?.[1] ?? []).map((p) => new RegExp(`^${p.replace(/:\w+/g, '[^/]+')}$`))
      q.code.forEach((l, i) => {
        const path = l.match(/\('(.+)'\)/)?.[1]
        if (path) expect([l, rules.some((r) => r.test(path))]).toEqual([l, i + 1 !== bad])
      })
    }
  })
})

describe('8.3 viết lại hiệp ước', () => {
  test('p3a, s5d ví dụ rèn ra khớp server thật', async () => {
    const [ask, , status, ...body] = fill('08-03-p3a')
    const res = await get(ask!.split(' ')[1]!)
    expect(status).toBe(`HTTP/1.1 ${res.status} ${res.statusText}`)
    const real = (await res.json()) as { error: { code: string } }
    const sample = JSON.parse(body.join('')) as typeof real
    expect([Object.keys(sample.error), sample.error.code]).toEqual([Object.keys(real.error), real.error.code])
    expect(Object.keys((JSON.parse(fill('08-03-s5d').join('')) as typeof real).error)).toEqual(Object.keys(real.error))
  })
  test('p3c, s6d đọc thư theo contract', async () => {
    const read = (await runCode(fill('08-03-p3c'), {}, 'read')) as (r: Response) => Promise<string>
    expect([await read(await get('/api/products/cap')), await read(await get('/api/products/nope')), await read(new Response('', { status: 500 }))]).toEqual(['Cap', 'Không có món này', 'Thử lại'])
    const s = async (r: Response) => runCode(['const run = async () => {', ...fill('08-03-s6d'), '};'], { res: r }, 'run()')
    expect(await s(new Response('', { status: 404 }))).toBeNull()
    await expect(s(new Response('', { status: 500 }))).rejects.toThrow()
  })
})
