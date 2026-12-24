import { spawn } from 'node:child_process'
import express, { type ErrorRequestHandler } from 'express'
import type { AddressInfo } from 'node:net'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w01/01-04'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
function forged(id: string) {
  const q = question(id, 'forge')
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => q.accepts[0]![i++]!))
}

/** App chạy nguyên văn code trong đề; đề chỉ có ruột route thì bọc thêm. */
async function world(code: string[]) {
  const app = quietExpress()
  const book: unknown[] = []
  const errors: string[] = []
  const printed: string[] = []
  if (!code.some((l) => l.includes('express.json()'))) app.use(express.json())
  const whole = code.some((l) => l.startsWith('app.')) ? code : ["app.post('/bookings', (req, res) => {", ...code, '});']
  const kept = await runCode(whole, { app, express, save: (x: unknown) => void book.push(x), console: { log: (x: unknown) => void printed.push(String(x)) } }, "typeof book === 'undefined' ? null : book")
  app.use(((err, _req, _res, next) => { errors.push(err.message); next(err) }) as ErrorRequestHandler)
  return { app, book: (kept as unknown[] | null) ?? book, errors, printed }
}
type World = Awaited<ReturnType<typeof world>>
const post = (w: World, body: unknown, path = '/bookings', headers: Record<string, string> = {}) =>
  withServer(w.app, async (send) => (await send(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })).status)

/** Gõ curl thật, đổi cổng 3001 thành cổng của server thử. */
async function curl(w: World, line: string) {
  const server = w.app.listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  const { port } = server.address() as AddressInfo
  const p = spawn('sh', ['-c', `${line.replace('localhost:3001', `127.0.0.1:${port}`)} -s -i`], { env: { PATH: process.env.PATH } })
  let out = ''
  p.stdout.on('data', (x) => { out += x })
  await new Promise((r) => p.once('close', r))
  await new Promise((r) => server.close(r))
  return { status: Number(out.match(/^HTTP\/1.1 (\d+)/)?.[1]), out }
}

describe('1.4 bắn request', () => {
  test.each([
    ['01-04-m8', { hours: 99 }, '/bookings'],
    ['01-04-s5c', { hours: 99 }, '/bookings'],
    ['01-04-s6d', {}, '/p'],
    ['01-04-p3b', { phone: null }, '/bookings'],
    ['01-04-p3e', { hours: '2' }, '/bookings'],
  ] as const)('%s', async (id, body, path) => {
    const q = question(id, 'trace')
    const w = await world(q.code!)
    expect(String(await post(w, body, path))).toBe(q.answer)
    if (q.answer === '500') expect(w.errors[0]).toMatch(/^Cannot read properties of (undefined|null)/)
  })
  test('p3f hai gói, một lượt vào sổ', async () => {
    const q = question('01-04-p3f', 'trace')
    const w = await world(q.code!)
    expect([await post(w, { hours: 99 }), await post(w, { hours: 3 })]).toEqual([400, 201])
    expect(String(w.book.length)).toBe(q.answer)
  })
  test('p3a curl quên nhãn JSON: 400; có nhãn: 201', async () => {
    const q = question('01-04-p3a', 'trace')
    const line = `curl -X POST localhost:3001/bookings -d '{"hours":2}'`
    expect(String((await curl(await world(q.code!), line)).status)).toBe(q.answer)
    expect((await curl(await world(q.code!), `${line} -H 'Content-Type: application/json'`)).status).toBe(201)
  })
  test('p3d curl không tự đi theo Location, fetch thì có', async () => {
    const q = question('01-04-p3d', 'trace')
    const got = await curl(await world(q.code!), 'curl localhost:3001/cu')
    expect(String(got.status)).toBe(q.answer)
    expect(got.out).toContain('Location: /moi')
    expect((await curl(await world(q.code!), 'curl localhost:3001/cu -L')).out).toContain('200 OK')
    expect(await withServer((await world(q.code!)).app, async (send) => (await send('/cu')).status)).toBe(200)
  })
  test('p3g, p2b, s6e đội lốt Mozilla là qua', async () => {
    const line = `curl -X POST localhost:3001/bookings -H 'Content-Type: application/json' -d '{"hours":99}'`
    const p3g = question('01-04-p3g', 'trace')
    const w = await world(p3g.code!)
    expect([(await curl(w, line)).status, (await curl(w, `${line} -A 'Mozilla'`)).status]).toEqual([403, Number(p3g.answer)])
    const p2b = question('01-04-p2b', 'spot')
    expect((await curl(await world(p2b.code), `${line} -A 'Mozilla'`)).status).toBe(201)
    expect((await curl(await world(p2b.fixedCode), `${line} -A 'Mozilla'`)).status).toBe(400)
  })
  test('p1c nhãn CORS không chặn được curl', async () => {
    const w = await world(["app.use((req, res, next) => { res.set('Access-Control-Allow-Origin', 'http://trang.vn'); next() })", "app.get('/x', (req, res) => res.json(1))"])
    expect((await curl(w, "curl localhost:3001/x -H 'Origin: http://la.vn'")).status).toBe(200)
  })
  test('m6 req.url không có phần sau dấu #', async () => {
    const q = question('01-04-m6', 'trace')
    const w = await world(q.code!)
    await withServer(w.app, (send) => send('/san?gio=18#gia'))
    expect(w.printed).toEqual([q.answer])
  })
  test('p3c thiếu status thì 200, r.ok là true', async () => {
    const q = question('01-04-p3c', 'trace')
    const w = await world(["app.post('/bookings', (req, res) => {", q.code![1]!, '});'])
    const out: string[] = []
    await withServer(w.app, async (send) => {
      const scope = { o: { method: 'POST' }, console: { log: (x: string) => out.push(x) }, fetch: async (path: string, o: RequestInit) => { const r = await send(path, o); return { ok: r.status >= 200 && r.status < 300 } } }
      await runCode(q.code!.slice(3), scope)
    })
    expect(out).toEqual([q.answer])
  })
})

describe('1.4 dời khiên về server', () => {
  const GOOD = { phone: '0912345678', hours: 2, name: 'Minh', count: 1 }
  test.each([
    ['01-04-p2a', { ...GOOD, hours: 99 }, 201],
    ['01-04-p2c', { ...GOOD, phone: 'gọi 0912345678 nhé' }, 201],
    ['01-04-p2d', { ...GOOD, phone: 'abc' }, 503],
    ['01-04-p2e', { ...GOOD, hours: 99 }, 400],
    ['01-04-s5d', { ...GOOD, hours: 99 }, 500],
    ['01-04-s6b', { ...GOOD, count: 'nhiều' }, 201],
  ] as const)('%s', async (id, bad, was) => {
    const q = question(id, 'spot')
    const before = await world(q.code)
    expect(await post(before, bad)).toBe(was)
    if (id === '01-04-p2e') expect(before.book).toHaveLength(1)
    const after = await world(q.fixedCode)
    expect([await post(after, bad), after.book.length, await post(after, GOOD)]).toEqual([400, 0, 201])
  })
  test.each([
    ['01-04-p2f', 'phone', [['0912345678', 201], ['091234567', 400], ['x0912345678', 400], ['0912345678x', 400], [undefined, 400]]],
    ['01-04-s6c', 'phone', [['0912345678', 201], ['abc', 400]]],
    ['01-04-p2g', 'hours', [[1, 201], [3, 201], [0, 400], [4, 400], [1.5, 400], ['2', 400]]],
    ['01-04-s6f', 'hours', [[1, 201], [3, 201], [0, 400], [4, 400]]],
  ] as const)('%s rèn đúng', async (id, field, cases) => {
    const w = await world([`const { ${field} } = req.body;`, ...forged(id), 'res.status(201).end();'])
    for (const [value, status] of cases) expect([value, await post(w, { [field]: value })]).toEqual([value, status])
    expect('isNumber' in Number).toBe(false)
  })
  test('p2h: test rèn xong xanh với server có khiên, đỏ với server hở hoặc đuổi hết', async () => {
    const run = async (body: string[]) => {
      const w = await world(body)
      const send = async (x: unknown) => ({ status: await post(w, x) })
      return runCode(forged('01-04-p2h'), { send, expect }).then(() => 'xanh', () => 'đỏ')
    }
    expect(await run(question('01-04-s5c', 'trace').code!)).toBe('xanh')
    expect(await run(['res.status(201).end();'])).toBe('đỏ')
    expect(await run(['res.status(400).end();'])).toBe('đỏ')
  })
})

describe('1.4 lệnh và mẫu', () => {
  test('m2, s5b: lệnh curl ghép xong gửi đúng ruột', async () => {
    for (const [id, body] of [['01-04-m2', { phone: 'abc' }], ['01-04-s5b', { hours: 99 }]] as const) {
      const w = await world(['save(req.body);', 'res.status(201).end();'])
      expect((await curl(w, forged(id).join('\n'))).status).toBe(201)
      expect(w.book).toEqual([body])
    }
  })
  test.each(['01-04-m3', '01-04-s5f'])('%s', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => out.push(String(x)) } })
    expect(out).toEqual([q.answer])
  })
})
