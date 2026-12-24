import assert from 'node:assert/strict'
import type { RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w10/10-02'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { notFound, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

interface User { id: string; role: string }
interface Booking { id: number; owner: string }
type Ask = (id: number, who?: User) => Promise<number>
const minh: User = { id: 'minh', role: 'customer' }
const ha: User = { id: 'ha', role: 'customer' }
const lan: User = { id: 'lan', role: 'staff' }

const PIPE = ["app.use('/bookings', requireAuth);", "app.get('/bookings/:id', show);", "app.delete('/bookings/:id', cancel);", "app.post('/pitches', requireAuth, staffOnly, create);", 'app.use(notFound);']
const SHUT = ['app.use((req, res) => {', '  res.sendStatus(404);', '});']

interface Tools { get: Ask; del: Ask; add: (who?: User) => Promise<number>; pitch: (id: number) => Promise<number> }

/** Dựng server bằng nguyên văn code trong đề, mỗi lần một cuốn sổ mới: lượt 7 của Minh, lượt 8 của Hà. */
async function play<T>(server: string[], run: (t: Tools) => Promise<T>, broken = false): Promise<T> {
  let list: Booking[] = [{ id: 7, owner: 'minh' }, { id: 8, owner: 'ha' }]
  const find = (id: string) => {
    if (broken) throw new Error('database sập')
    return list.find((b) => b.id === Number(id))
  }
  const remove = (b: Booking) => { list = list.filter((x) => x !== b) }
  const readBand = (req: { headers: { authorization?: string } }) => [minh, ha, lan].find((u) => `Bearer ${u.id}` === req.headers.authorization)
  const requireAuth: RequestHandler = (req, res, next) => {
    const user = readBand(req)
    if (!user) return void res.sendStatus(401)
    Object.assign(req, { user })
    next()
  }
  const userOf = (req: object) => (req as { user: User }).user
  const staffOnly: RequestHandler = (req, res, next) => (userOf(req).role === 'staff' ? next() : void res.sendStatus(403))
  const own = (done: (b: Booking, res: Parameters<RequestHandler>[1]) => void): RequestHandler => (req, res) => {
    const b = find(String(req.params.id))
    if (!b || b.owner !== userOf(req).id) return void res.sendStatus(404)
    done(b, res)
  }
  const app = quietExpress()
  await runCode(server, {
    app, find, remove, readBand, requireAuth, staffOnly, notFound, pitches: [{ id: 7 }],
    show: own((b, res) => void res.json(b)),
    cancel: own((b, res) => { remove(b); res.sendStatus(204) }),
    create: ((_req, res) => void res.sendStatus(201)) as RequestHandler,
  })
  return withServer(app, async (send) => {
    const ask = async (method: string, path: string, who?: User) => (await send(path, { method, headers: who ? { Authorization: `Bearer ${who.id}` } : {} })).status
    return run({
      get: (id, who) => ask('GET', `/bookings/${id}`, who),
      del: (id, who) => ask('DELETE', `/bookings/${id}`, who),
      add: (who) => ask('POST', '/pitches', who),
      pitch: (id) => ask('GET', `/pitches/${id}`),
    })
  })
}

/** Màu đèn: «xanh», hoặc cặp số lệch đầu tiên mà node:assert báo. */
const light = (server: string[], lines: string[], broken = false) => play(server, async (t) => {
  try {
    await runCode(lines, { assert, minh, ha, lan, ...t, test: undefined })
    return 'xanh'
  } catch (e) {
    return (e as Error).message.match(/\d+ !== \d+/)?.[0] ?? String(e)
  }
}, broken)
const cut = (code: string[]) => {
  const i = code.findIndex((l) => l.startsWith('// Phần test'))
  return [code.slice(0, i), code.slice(i + 1)] as const
}
const three = (server: string[]) => play(server, async (t) => [await t.get(7), await t.get(7, ha), await t.get(7, minh)])
const fill = (q: QuestionOf<'forge'>, tokens = q.accepts[0]!) => {
  const rest = [...tokens]
  return q.template.map((l) => l.replace(/▢/g, () => rest.shift()!))
}

describe('10.2 đoán đèn', () => {
  test.each([
    ['10-02-m5', 'xanh', []],
    ['10-02-p3a', 'xanh', []],
    ['10-02-p3b', '401 !== 404', []],
    ['10-02-p3c', 'xanh', []],
    ['10-02-p3d', '404 !== 204', []],
    ['10-02-p3e', 'xanh', PIPE],
    ['10-02-p3f', '204 !== 404', PIPE],
    ['10-02-s5e', '404 !== 200', []],
    ['10-02-s6c', 'xanh', []],
  ] as const)('%s', async (id, want, more) => {
    const [server, lines] = cut(question(id, 'trace').code!)
    expect(await light([...server, ...more], lines)).toBe(want)
  })

  test('p3c Minh xin huỷ thì nhận 404; m5 Minh cũng bị 401', async () => {
    expect(await play(cut(question('10-02-p3c', 'trace').code!)[0], (t) => t.del(7, minh))).toBe(404)
    expect(await play(cut(question('10-02-m5', 'trace').code!)[0], (t) => t.get(7, minh))).toBe(401)
  })

  test('p3g ba lá thư', async () => {
    const q = question('10-02-p3g', 'trace')
    const got = await play([...q.code!.slice(0, 9), ...PIPE], async (t) => [await t.del(7), await t.del(7, ha), await t.del(7, minh)])
    expect(got.join(', ')).toBe(q.answer)
  })
})

describe('10.2 rèn test: đúng thì xanh với server tốt, đỏ với server từ chối hết', () => {
  const tests = ['10-02-m6', '10-02-p1a', '10-02-p1b', '10-02-p1c', '10-02-p1d', '10-02-p1g', '10-02-p1h', '10-02-s5c', '10-02-s6a']
  test.each(tests)('%s', async (id) => {
    const lines = fill(question(id, 'forge'))
    expect(await light(PIPE, lines)).toBe('xanh')
    expect(await light(SHUT, lines)).toMatch(/!==/)
    expect(await light(["app.use('/bookings', requireAuth);", "app.use('/pitches', requireAuth);", 'app.use(notFound);'], lines)).toMatch(/!==/)
  })

  test('chỉ có dòng từ chối thì server hỏng vẫn xanh', async () => {
    for (const id of ['10-02-p1a', '10-02-p1d']) {
      const lines = question(id, 'forge').template.slice(0, -1)
      expect([await light(PIPE, lines), await light(SHUT, lines)]).toEqual(['xanh', 'xanh'])
    }
  })

  test('p1e fetch thật: có vòng tay thì 200, chữ trống thì 401', async () => {
    const q = question('10-02-p1e', 'forge')
    const app = quietExpress()
    app.get('/', (req, res) => void res.sendStatus(req.headers.authorization === 'Bearer abc' ? 200 : 401))
    const server = app.listen(0, '127.0.0.1')
    await new Promise((r) => server.once('listening', r))
    const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`
    try {
      await runCode(fill(q), { assert, url, token: 'abc' })
      await runCode(fill(q, ["''", '401']), { assert, url, token: 'abc' })
    } finally {
      server.closeAllConnections()
      server.close()
    }
  })

  test('p1f bác bảo vệ: chỉ !user là đúng', async () => {
    const q = question('10-02-p1f', 'forge')
    const go = (tokens: string[]) => three(['function requireAuth(req, res, next) {', ...fill(q, tokens), '}', ...PIPE])
    expect(await go(q.accepts[0]!)).toEqual([401, 404, 200])
    expect(await go(['true', '401'])).toEqual([401, 401, 401])
    expect((await go(['user', '401'])).slice(1)).toEqual([401, 401])
  })
})

describe('10.2 tìm chỗ khoá nhầm', () => {
  test.each([
    ['10-02-m4', [], [401, 404, 404]],
    ['10-02-p2a', PIPE, [401, 401, 401]],
    ['10-02-p2b', PIPE, [401, 404, 404]],
    ['10-02-p2f', [], [401, 404, 404]],
    ['10-02-s5d', [], [401, 404, 404]],
    ['10-02-s6b', PIPE, [401, 404, 404]],
  ] as const)('%s', async (id, more, bad) => {
    const q = question(id, 'spot')
    expect(await three([...q.code, ...more])).toEqual(bad)
    expect(await three([...q.fixedCode, ...more])).toEqual([401, 404, 200])
  })

  test.each([['10-02-p2c', false], ['10-02-s6f', true]] as const)('%s sai chữ hoa thì cấm cả nhân viên', async (id, wrap) => {
    const q = question(id, 'spot')
    const go = (code: string[]) => play([...(wrap ? ['function staffOnly(req, res, next) {', ...code, '}'] : code), ...PIPE], async (t) => [await t.add(minh), await t.add(lan)])
    expect([await go(q.code), await go(q.fixedCode)]).toEqual([[403, 403], [403, 201]])
  })

  test('p2g chữ 7 khác số 7', async () => {
    const q = question('10-02-p2g', 'spot')
    const go = (code: string[]) => play([...code, "app.get('/pitches/:id', showPitch);"], async (t) => [await t.pitch(7), await t.pitch(999)])
    expect([await go(q.code), await go(q.fixedCode)]).toEqual([[404, 404], [200, 404]])
  })

  test('p2d bài 2 bỏ lọt server cấm hết việc tạo sân', async () => {
    const q = question('10-02-p2d', 'spot')
    const noOne = ['function staffOnly(req, res, next) { res.sendStatus(403); }', ...PIPE]
    expect([await light(noOne, q.code), await light(noOne, q.fixedCode), await light(PIPE, q.fixedCode)]).toEqual(['xanh', '403 !== 201', 'xanh'])
  })

  test('p2e thử nhầm cổng', async () => {
    const q = question('10-02-p2e', 'spot')
    const noCancel = PIPE.filter((l) => !l.startsWith('app.delete'))
    const body = (code: string[]) => code.slice(1, -1)
    expect([await light(noCancel, body(q.code)), await light(noCancel, body(q.fixedCode)), await light(PIPE, body(q.fixedCode))]).toEqual(['xanh', '404 !== 204', 'xanh'])
  })

  test('p2h mong sai cho chủ', async () => {
    const q = question('10-02-p2h', 'spot')
    const shutInside = ['function show(req, res) { res.sendStatus(404); }', ...PIPE]
    expect([await light(shutInside, q.code), await light(shutInside, q.fixedCode), await light(PIPE, q.fixedCode)]).toEqual(['xanh', '404 !== 200', 'xanh'])
  })
})

describe('10.2 câu chọn đáp án', () => {
  test('m1 chỉ dòng của Minh lộ server đuổi hết; m7 lời báo', async () => {
    const got = await play(SHUT, async (t) => [await t.get(7, minh), await t.get(7, ha), await t.get(999, minh)])
    expect(got).toEqual([404, 404, 404])
    expect(await light(SHUT, question('10-02-m7', 'parry').code!)).toBe('404 !== 200')
  })
  test('m2 chưa có route thì vẫn 404', async () => {
    const app = quietExpress()
    app.use(notFound)
    expect(await withServer(app, async (send) => (await send('/bookings/999', { method: 'PATCH' })).status)).toBe(404)
  })
  test('m3 chỉ Minh huỷ mới lộ route huỷ chưa có', async () => {
    const noCancel = PIPE.filter((l) => !l.startsWith('app.delete'))
    expect(await play(noCancel, async (t) => [await t.del(7, minh), await t.get(7, minh), await t.del(999, minh), await t.del(7, ha)])).toEqual([404, 200, 404, 404])
  })
  test('m8 database sập: người lạ vẫn 401, Minh 500', async () => {
    expect(await play(PIPE, async (t) => [await t.get(7), await t.get(7, minh)], true)).toEqual([401, 500])
  })
  test('s6d đỏ ở dòng 2, s6e sau khi huỷ thì ai cũng 404', async () => {
    const lines = question('10-02-s6d', 'parry').code!
    expect([await light(SHUT, lines.slice(0, 1)), await light(SHUT, lines)]).toEqual(['xanh', '404 !== 401'])
    expect(await light(PIPE, question('10-02-s6e', 'parry').code!)).toBe('xanh')
    expect(await play(PIPE, async (t) => [await t.del(7, minh), await t.del(7, minh)])).toEqual([204, 404])
  })
  test('s5b đuổi hết với 401; s5f chỉ đuổi người không vòng tay', async () => {
    expect(await three(question('10-02-s5b', 'parry').code!)).toEqual([401, 401, 401])
    const guard = ['function requireAuth(req, res, next) {', 'const user = readBand(req);', ...question('10-02-s5f', 'parry').code!, 'req.user = user; next();', '}']
    expect(await three([...guard, ...PIPE])).toEqual([401, 404, 200])
  })
})
