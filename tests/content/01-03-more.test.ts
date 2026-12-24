import express from 'express'
import { format } from 'node:util'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w01/01-03'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const LOI = { error: 'có lỗi' }
const quiet = { log: () => {}, error: () => {} }
const post = (body: string): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body })
/** Dựng server từ code trong đề rồi gửi một request. */
async function hit(code: string[], path: string, init: RequestInit = {}, scope: Record<string, unknown> = {}) {
  const app = quietExpress()
  app.use(express.json())
  await runCode(code, { app, express, LOI, console: quiet, ...scope })
  return withServer(app, (send) => send(path, { redirect: 'manual', ...init }))
}
/** Vài dòng nằm trong thân một handler. */
const handler = (code: string[]) => ["app.post('/x', (req, res) => {", ...code, '});']

describe('1.3 dấu đóng nhầm chỗ', () => {
  const broken = { docSo: () => Promise.reject(new Error('sập')) }
  test.each([
    ['01-03-p2a', '/bookings', post('{"name":"Hà"}'), {}, 500, 400],
    ['01-03-p2b', '/san', {}, broken, 400, 500],
    ['01-03-p2c', '/bookings', post('{"gio":19}'), { daCo: () => true }, 200, 409],
    ['01-03-p2d', '/bookings', {}, { timBooking: () => [] }, 404, 200],
    ['01-03-p2g', '/san', {}, {}, 200, 302],
  ] as const)('%s', async (id, path, init, scope, before, after) => {
    const q = question(id, 'spot')
    expect((await hit(q.code, path, init, scope)).status).toBe(before)
    expect((await hit(q.fixedCode, path, init, scope)).status).toBe(after)
  })
  test('phiếu đúng vẫn qua được', async () => {
    expect((await hit(question('01-03-p2a', 'spot').fixedCode, '/bookings', post('{"date":"x"}'))).status).toBe(201)
    expect((await hit(question('01-03-p2c', 'spot').fixedCode, '/bookings', post('{}'), { daCo: () => false })).status).toBe(201)
  })
  test('s5d, s5c', async () => {
    const q = question('01-03-s5d', 'spot')
    expect((await hit(handler(q.code), '/x', post('{}'))).status).toBe(500)
    expect((await hit(handler(q.fixedCode), '/x', post('{}'))).status).toBe(400)
    const c = question('01-03-s5c', 'trace')
    expect(String((await hit(handler(c.code!), '/x', post('{}'))).status)).toBe(c.answer)
  })
  test('s6c, m6 danh sách trống', async () => {
    const q = question('01-03-s6c', 'spot')
    expect((await hit(handler(q.code), '/x', post('{}'), { timSanTrong: () => [] })).status).toBe(404)
    expect(await hit(handler(q.fixedCode), '/x', post('{}'), { timSanTrong: () => [] })).toMatchObject({ status: 200, text: '[]' })
  })
  test('p2e stack trace lộ đường dẫn file', async () => {
    const q = question('01-03-p2e', 'spot')
    const run = (code: string[]) => hit(["app.get('/x', () => { throw new Error('nổ') });", ...code, 'app.use(onError);'], '/x')
    const before = await run(q.code)
    expect([before.status, /\.[jt]s:\d+/.test(before.text)]).toEqual([500, true])
    const after = await run(q.fixedCode)
    expect([after.status, /\.[jt]s:\d+/.test(after.text)]).toEqual([500, false])
  })
  test('p2f chỉ thử lại khi server hỏng', async () => {
    const q = question('01-03-p2f', 'spot')
    const count = async (code: string[], status: number) => {
      let n = 0
      await runCode([...code, 'await gui({});'], { post: () => (n++, { status }) })
      return n
    }
    expect([await count(q.code, 400), await count(q.fixedCode, 400), await count(q.fixedCode, 503), await count(q.fixedCode, 201)]).toEqual([3, 1, 3, 1])
  })
  test('p2h, s5e 201 cũng là xong', async () => {
    const q = question('01-03-p2h', 'spot')
    const scope = { post: () => new Response(null, { status: 201 }) }
    expect(await runCode(q.code, scope, 'await datSan({})')).toBe('Thất bại')
    expect(await runCode(q.fixedCode, scope, 'await datSan({})')).toBe('Đặt sân xong')
  })
})

describe('1.3 đoán kết quả', () => {
  test.each(['01-03-m4', '01-03-p3d', '01-03-s6b', '01-03-p3b'])('%s', async (id) => {
    const q = question(id, 'trace')
    const app = quietExpress()
    app.get('/pitches', (_req, res) => void res.status(500).end())
    const out: string[] = []
    await withServer(app, async (send) => {
      const get = async (path: string) => {
        const r = await send(path)
        return { status: r.status, ok: r.status >= 200 && r.status < 300 }
      }
      await runCode(q.code!, { fetch: get, console: { log: (...xs: unknown[]) => void out.push(format(...xs)) } })
    })
    expect(out.join(', ')).toBe(q.answer)
  })
  test('fetch thật không ném lỗi khi nhận 500, chỉ ném khi không có thư về', async () => {
    const app = quietExpress()
    app.get('/x', (_req, res) => void res.status(500).end())
    await withServer(app, async (send) => expect((await send('/x')).status).toBe(500))
    expect([new Response(null, { status: 500 }).ok, new Response(null, { status: 204 }).ok]).toEqual([false, true])
    await expect(fetch('http://127.0.0.1:1/')).rejects.toThrow()
  })
  test('p3a, p1e, p1h, p3f JSON hỏng là 400, code tự nổ là 500', async () => {
    const q = question('01-03-p3a', 'trace')
    const run = async (body: string) => {
      const app = quietExpress()
      await runCode(q.code!, { app, express })
      return withServer(app, async (send) => (await send('/x', post(body))).status)
    }
    expect(`${await run('{"a":')}, ${await run('{"a":1}')}`).toBe(q.answer)
  })
  test.each([['01-03-p3c', '/a', [302, 302, 200]], ['01-03-s6f', '/cu', [302, 200]]] as const)('%s chuỗi chuyển hướng', async (id, start, want) => {
    const app = quietExpress()
    const seen: number[] = []
    app.use((_req, res, next) => {
      res.on('finish', () => seen.push(res.statusCode))
      next()
    })
    await runCode(question(id, 'trace').code!, { app })
    await withServer(app, async (send) => expect((await send(start)).status).toBe(200))
    expect(seen).toEqual(want)
  })
  test('s5a, m3, s5b, p3g mã mặc định và Location', async () => {
    expect((await hit(["app.get('/x', (req, res) => res.json([1]));"], '/x')).status).toBe(200)
    const app = quietExpress()
    await runCode([question('01-03-p3g', 'oral').line], { app })
    const server = app.listen(0, '127.0.0.1')
    await new Promise((r) => server.once('listening', r))
    const r = await fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}/san`, { redirect: 'manual' })
    expect([r.status, r.headers.get('location')]).toEqual([302, '/pitches'])
    server.closeAllConnections()
    server.close()
  })
  test('s6e server trả 304 khi bản đã cất còn mới', async () => {
    const app = quietExpress()
    app.get('/x', (_req, res) => void res.set('ETag', '"a"').send('chào'))
    await withServer(app, async (send) => {
      const r = await send('/x', { headers: { 'if-none-match': '"a"', 'cache-control': 'max-age=0' } })
      expect([r.status, r.text]).toEqual([304, ''])
    })
  })
})
