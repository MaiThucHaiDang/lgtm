import express, { type RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w13/13-08'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { notFound, quietExpress, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const ALLOW = 'Access-Control-Allow-Origin'
const FRIEND = 'http://localhost:4000'
const EVIL = 'http://attacker.example'
const origin = (u: string) => new URL(u).origin
const list: RequestHandler = (_req, res) => void res.json(['đơn 1'])
const allowFriends: RequestHandler = (req, res, next) => {
  if (req.get('Origin') === FRIEND) res.set(ALLOW, FRIEND)
  next()
}
const requireAuth: RequestHandler = (req, res, next) => (req.headers.authorization ? next() : void res.sendStatus(401))

/** Chạy code trong đề trên server thật, rồi gọi. Node không canh CORS nên đọc được mọi header, y như curl. */
async function serve<T>(code: string[], more: string[], run: (call: (from?: string, init?: { method?: string; path?: string; token?: boolean }) => Promise<Response>) => Promise<T>): Promise<T> {
  const app = quietExpress()
  const scope: Record<string, unknown> = {
    express: () => app, notFound, list, allowFriends, requireAuth,
    remove: ((_req, res) => void res.json({ ok: true })) as RequestHandler,
  }
  if (!code.some((l) => l.startsWith('const app'))) scope.app = app
  await runCode([...code, ...more], scope)
  const server = app.listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  const { port } = server.address() as { port: number }
  try {
    return await run((from, { method = 'GET', path = '/api/orders', token } = {}) =>
      fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { ...(from && { Origin: from }), ...(token && { Authorization: 'Bearer demo' }) } }))
  } finally {
    server.closeAllConnections()
    await new Promise((r) => server.close(r))
  }
}
const ROUTE = ["app.get('/api/orders', list);"]
/** Giấy phép nhận được khi gọi từ từng origin. */
const permits = (code: string[], from: string[], more = ROUTE) =>
  serve(code, more, async (call) => Promise.all(from.map(async (o) => (await call(o)).headers.get(ALLOW))))

describe('13.8 so origin', () => {
  test.each(['13-08-m5', '13-08-p1c', '13-08-p1g', '13-08-s5b', '13-08-s6c'])('%s in ra đúng', async (id) => {
    const q = question(id, 'trace')
    const printed: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => void printed.push(String(x)) } })
    expect(printed).toEqual(q.reveal)
    expect(printed).toEqual([q.answer])
  })

  test('các cặp địa chỉ trong đề lệch đúng phần đã nói', () => {
    const differs = (a: string, b: string) => {
      const [x, y] = [new URL(a), new URL(b)]
      return [x.protocol !== y.protocol && 'scheme', x.hostname !== y.hostname && 'host', x.port !== y.port && 'port'].filter(Boolean)
    }
    expect(differs('http://localhost:5173', 'http://localhost:3001/api/orders')).toEqual(['port'])
    expect(differs('http://sanbong.vn:8080', 'https://sanbong.vn:8080/api/gia')).toEqual(['scheme'])
    expect(differs('http://localhost:3001', 'http://127.0.0.1:3001/api')).toEqual(['host'])
    expect(new URL('http://sanbong.vn:8080/gia').port).toBe(question('13-08-s5a', 'parry').answer)

    const same = question('13-08-p1e', 'parry')
    expect(same.options.filter((o) => origin(o) === origin('http://localhost:4000/don-hang'))).toEqual([same.answer])
    const page = 'http://localhost:5173/san'
    expect(new URL('/api/orders', page).origin).toBe(origin(page))
    const fetches = question('13-08-s6d', 'parry')
    expect(fetches.options.filter((o) => new URL(o.slice(7, -2), page).origin === origin(page))).toEqual([fetches.answer])
  })
})

describe('13.8 giấy phép', () => {
  test.each([
    ['13-08-p2b', [FRIEND, EVIL], [FRIEND, EVIL], [FRIEND, null]],
    ['13-08-p2c', ['http://sanbong.vn', 'http://giasanbong.vn'], ['http://sanbong.vn', 'http://giasanbong.vn'], ['http://sanbong.vn', null]],
    ['13-08-p2d', [FRIEND, EVIL], [null, null], [FRIEND, null]],
    ['13-08-s6b', [FRIEND, EVIL], ['*', '*'], [FRIEND, null]],
  ])('%s', async (id, from, bad, good) => {
    const q = question(id, 'spot')
    expect(await permits(q.code, from)).toEqual(bad)
    expect(await permits(q.fixedCode, from)).toEqual(good)
  })

  test('p2e giấy phép dán sau route thì không tới', async () => {
    const q = question('13-08-p2e', 'spot')
    expect(await permits(q.code, [FRIEND, EVIL], [])).toEqual([null, null])
    expect(await permits(q.fixedCode, [FRIEND, EVIL], [])).toEqual([FRIEND, null])
  })

  test('p2f curl tự khai Origin thì xoá được, requireAuth mới chặn', async () => {
    const q = question('13-08-p2f', 'spot')
    const go = (code: string[]) => serve(code, [], async (call) => {
      const del = { method: 'DELETE', path: '/api/orders/7' }
      return [(await call(EVIL, del)).status, (await call(FRIEND, del)).status, (await call(FRIEND, { ...del, token: true })).status]
    })
    expect(await go(q.code)).toEqual([403, 200, 200])
    expect(await go(q.fixedCode)).toEqual([401, 401, 200])
  })

  test.each(['13-08-p2g', '13-08-s6e'])('%s chỉ đáp án khai báo cho đúng kết quả', async (id) => {
    const q = question(id, 'forge')
    const slots = q.template.join('\n').split('▢').length - 1
    const fills = slots === 1 ? q.tokens.map((t) => [t]) : q.tokens.flatMap((a) => q.tokens.filter((b) => b !== a).map((b) => [a, b]))
    const right: string[][] = []
    for (const fill of fills) {
      let i = 0
      const body = q.template.map((l) => l.replace(/▢/g, () => fill[i++]!))
      const code = body.some((l) => l.startsWith('app.use')) ? body : ["const OK = ['http://localhost:4000'];", 'app.use((req, res, next) => {', ...body, '});']
      try {
        if (JSON.stringify(await permits(code, [FRIEND, EVIL])) === JSON.stringify([FRIEND, null])) right.push(fill)
      } catch { /* ghép sai cú pháp */ }
    }
    // OK chỉ có một tên nên ghi cả tờ danh sách tình cờ ra cùng chữ; thêm nước bạn thứ hai là lộ.
    if (id === '13-08-s6e') {
      const two = ["const OK = ['http://localhost:4000', 'http://b.vn'];", 'app.use((req, res, next) => {', "  const o = req.get('Origin') ?? '';", '  if (OK.includes(o)) res.set(', "    'Access-Control-Allow-Origin', OK);", '  next();', '});']
      expect(await permits(two, [FRIEND])).not.toEqual([FRIEND])
      expect(right.filter((r) => r[0] !== 'OK')).toEqual(q.accepts)
    } else expect(right).toEqual(q.accepts)
  })
})

describe('13.8 ngoài trình duyệt không ai canh CORS', () => {
  test('m4, p3f: không cài CORS, gọi từ origin lạ vẫn đọc được', async () => {
    await serve([], ROUTE, async (call) => {
      const r = await call(EVIL)
      expect([r.status, await r.json(), r.headers.get(ALLOW)]).toEqual([200, ['đơn 1'], null])
    })
    const q = question('13-08-p3f', 'trace')
    const app = express().get('/', list)
    const server = app.listen(0, '127.0.0.1')
    await new Promise((r) => server.once('listening', r))
    const printed: string[] = []
    await runCode(q.code!, { url: `http://127.0.0.1:${(server.address() as { port: number }).port}/`, console: { log: (x: unknown) => void printed.push(String(x)) } })
    server.closeAllConnections()
    server.close()
    expect(printed).toEqual([q.answer])
  })

  test('p3c, s5f: requireAuth chặn được curl', async () => {
    await serve(["app.get('/api/orders', requireAuth, list);"], [], async (call) => {
      expect([(await call()).status, (await call(undefined, { token: true })).status]).toEqual([401, 200])
    })
  })
})
