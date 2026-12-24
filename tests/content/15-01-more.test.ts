import express, { type Express, type RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w15/15-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { notFound, onError, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `15-01-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}
const fill = (id: string, tokens = q(id, 'forge').accepts[0]!) => {
  let i = 0
  return q(id, 'forge').template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}

const SECRET = 'x'.repeat(32)
const ALG = { algorithms: ['HS256'] as jwt.Algorithm[] }
const minh = { id: 'minh', email: 'minh@kickoff.test', name: 'Minh', role: 'customer', password: 'dung' }
const findUser = async (email: string) => (email === minh.email ? minh : undefined)
const passOk = (user: typeof minh | undefined, password: string) => user?.password === password
const phieu = { email: minh.email, password: 'dung' }
const JSON_HEADERS = { 'Content-Type': 'application/json' }
const goodToken = () => jwt.sign({ sub: 'minh' }, SECRET, { expiresIn: '24h' })
const requireAuth: RequestHandler = (req, res, next) => {
  try {
    ;(req as { user?: unknown }).user = jwt.verify(req.headers.authorization?.split(' ')[1] ?? '', SECRET, ALG)
  } catch {
    return void res.sendStatus(401)
  }
  next()
}
/** Phòng đăng nhập: đọc req.body.email như đề nói. */
const authRouter = () => {
  const r = express.Router()
  r.post('/login', async (req, res) => {
    const email = req.body.email
    const user = await findUser(email)
    if (!passOk(user, req.body.password)) return void res.status(401).json({ error: { code: 'UNAUTHORIZED' } })
    res.json({ token: jwt.sign({ sub: user!.id }, SECRET, { expiresIn: '24h' }), name: user!.name })
  })
  return r
}
const bookings: RequestHandler = (_req, res) => void res.json([])
async function build(code: string[]) {
  const app = quietExpress()
  await runCode(code, { app, express, authRouter: authRouter(), requireAuth, bookings, notFound, onError })
  app.use(onError)
  return app
}
const good = () => build(['app.use(express.json());', "app.use('/api/auth', authRouter);", "app.use('/api/bookings', requireAuth, bookings);", 'app.use(notFound);'])
const post = (body: unknown = phieu): RequestInit => ({ method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) })
const login = (app: Express, body?: unknown) => withServer(app, async (send) => (await send('/api/auth/login', post(body))).status)

/** Chạy code phía client của đề: fetch gửi tới server thật trong test. */
const client = async (app: Express, code: string[], scope: Record<string, unknown>, returns: string) =>
  withServer(app, (send) => runCode(code, {
    JSON_HEADERS, phieu, ...phieu, console: { log: () => {} },
    fetch: async (path: string, init?: RequestInit) => {
      const r = await send(path, init)
      return new Response(r.text, { status: r.status })
    }, ...scope,
  }, returns))
/** sessionStorage giả: chỉ giữ được chữ. */
const bag = () => {
  let kept: string | null = null
  return { saveToken: (t: unknown) => void (kept = String(t)), getToken: () => kept, clearToken: () => void (kept = null) }
}
/** Chạy code trong route của server, ghi lại câu trả lời và những gì in ra. */
async function handler(code: string[], scope: Record<string, unknown>) {
  const printed: string[] = []
  let answer: unknown
  const res = { sendStatus: (n: number) => { answer = n }, json: (x: unknown) => { answer = x } }
  await runCode(code, { res, jwt, SECRET, findUser, passOk, console: { log: (x: string) => void printed.push(x) }, ...scope })
  return { printed, answer }
}

describe('15.1 phía server', () => {
  test('bảy phòng viết đúng: 200, sai mật khẩu 401, thư sau có vòng 200, không vòng 401', async () => {
    const app = await good()
    expect(await login(app)).toBe(200)
    expect(await login(app, { ...phieu, password: 'sai' })).toBe(401)
    expect(await login(app, { email: 'la@x.test', password: 'dung' })).toBe(401)
    await withServer(app, async (send) => {
      expect((await send('/api/bookings')).status).toBe(401)
      expect((await send('/api/bookings', { headers: { Authorization: `Bearer ${goodToken()}` } })).status).toBe(200)
    })
  })
  test('p2c: chỉ một cách ghép vừa đọc được giấy vừa cho người mới vào', async () => {
    expect(await login(await build(fill('p2c')))).toBe(200)
    expect(await login(await build(fill('p2c', ['requireAuth', 'authRouter'])))).toBe(401)
    expect(await login(await build(fill('p2c', ['express.json()', 'requireAuth'])))).toBe(401)
    expect(await login(await build(fill('p2c', ['authRouter', 'express.json()'])))).toBe(404)
  })
  test.each([['p3a', 500], ['p3f', 401], ['s6a', 500]] as const)('%s trả %i', async (id, code) => {
    expect(await login(await build(q(id, 'trace').code!))).toBe(code)
    expect(q(id, 'trace').answer).toMatch(String(code))
  })
  test('s6f: bác gác đứng trước phòng phát vòng, đảo lại thì 200', async () => {
    const code = q('s6f', 'parry').code!
    expect(await login(await build(code))).toBe(401)
    expect(await login(await build([code[0]!, code[2]!, code[1]!]))).toBe(200)
    expect(await login(await build([code[2]!, code[0]!, code[1]!]))).toBe(500)
  })
  test('p2d, s6c: từ chối đúng người', async () => {
    const scope = (password: string, email = minh.email) => ({ email, password })
    expect((await handler(fill('p2d'), scope('sai'))).answer).toBe(401)
    expect((await handler(fill('p2d'), scope('dung', 'la@x.test'))).answer).toBe(401)
    expect((await handler(fill('p2d'), scope('dung'))).answer).toBeUndefined()
    expect((await handler(fill('p2d', ['ok', '401']), scope('dung'))).answer).toBe(401)
    const six = { user: minh, data: { sub: 'minh' }, HAN: { expiresIn: '24h' } }
    expect((await handler(fill('s6c'), { ...six, password: 'sai' })).answer).toBe(401)
    expect((await handler(fill('s6c'), { ...six, password: 'dung' })).answer).toBeUndefined()
  })
  test('p2e: vòng có dấu thật, hạn đúng một ngày', async () => {
    const { answer } = await handler(fill('p2e'), { user: minh })
    const p = jwt.verify((answer as { token: string }).token, SECRET, ALG) as jwt.JwtPayload
    expect([p.sub, p.exp! - p.iat!]).toEqual(['minh', 86400])
    await expect(handler(fill('p2e', ['verify', '24h']), { user: minh })).rejects.toThrow()
  })
  test('p2h: vòng thật đi tiếp, vòng giả 401, decode thì để lọt', async () => {
    const gate = async (token: string, tokens?: string[]) => {
      let passed = false
      const { answer } = await handler(fill('p2h', tokens), { token, req: {}, next: () => { passed = true } })
      return [answer, passed]
    }
    const fake = jwt.sign({ sub: 'minh' }, 'con-dau-khac')
    expect(await gate(goodToken())).toEqual([undefined, true])
    expect(await gate(fake)).toEqual([401, false])
    expect(await gate(fake, ['decode', '401', 'next'])).toEqual([undefined, true])
  })
  test('p3d, s6e: in đúng những gì đề nói', async () => {
    const d = await handler(q('p3d', 'trace').code!, { email: 'la@x.test', password: 'gi', makeToken: () => 't' })
    expect([d.printed.join(', '), d.answer]).toEqual([q('p3d', 'trace').answer, 401])
    const e = await handler(q('s6e', 'trace').code!, { email: minh.email, password: 'sai' })
    expect([e.printed.join(', '), e.answer]).toEqual([q('s6e', 'trace').answer, 401])
  })
  test('p3e: vòng thật mà người đã bị xoá', async () => {
    const ask = async (user: unknown) => (await handler(q('p3e', 'trace').code!, { token: goodToken(), findById: async () => user })).answer
    expect(String(await ask(undefined))).toBe(q('p3e', 'trace').answer)
    expect(await ask(minh)).toEqual({ name: 'Minh' })
  })
})

describe('15.1 phía client', () => {
  test('m5, s5e: cắt dòng Authorization', async () => {
    for (const id of ['m5', 's5e']) expect(await runCode(q(id, 'trace').code!.slice(0, 2), {}, 'token')).toBe(q(id, 'trace').answer)
  })
  test('m8: GET không mang được body, POST thì được', async () => {
    const { code, fixedCode } = q('m8', 'spot')
    await expect(client(await good(), code, {}, 'res.status')).rejects.toThrow(/body/)
    expect(await client(await good(), fixedCode, {}, 'res.status')).toBe(200)
  })
  test('p2a: gửi đúng thì 200', async () => {
    expect(await client(await good(), fill('p2a'), {}, 'res.status')).toBe(200)
    await expect(client(await good(), fill('p2a', ['GET', 'JSON.stringify']), {}, 'res.status')).rejects.toThrow()
    await expect(client(await good(), fill('p2a', ['POST', 'JSON.parse']), {}, 'res.status')).rejects.toThrow()
  })
  test('p2f, s5d: vòng vào túi, tên lên màn hình', async () => {
    let shown = ''
    const b = bag()
    const scope = { ...b, setUser: (n: string) => void (shown = n), showError: () => 'lỗi' }
    const res = () => new Response(JSON.stringify({ token: 'abc', name: 'Minh' }))
    await runCode(fill('p2f'), { ...scope, res: res() })
    expect([b.getToken(), shown]).toEqual(['abc', 'Minh'])
    await runCode(fill('p2f', ['text', 'saveToken']), { ...scope, res: res() })
    expect(b.getToken()).toBe('undefined')
    await runCode(fill('s5d'), { ...scope, token: 'xyz', name: 'Hà' })
    expect([b.getToken(), shown]).toEqual(['xyz', 'Hà'])
  })
  test('p2g: có Bearer thì qua, và p1f: không tự gắn thì 401', async () => {
    const scope = { path: '/api/bookings', getToken: goodToken }
    expect(await client(await good(), fill('p2g'), scope, 'res.status')).toBe(200)
    expect(await client(await good(), ['const res = await fetch(path);'], scope, 'res.status')).toBe(401)
  })
  test('p3b, s6b: quên hỏi res.ok thì túi giữ chữ undefined', async () => {
    const res = () => new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED' } }), { status: 401 })
    const b = bag()
    const printed: string[] = []
    await runCode(q('p3b', 'trace').code!, { ...b, res: res(), console: { log: (x: string) => void printed.push(x) } })
    expect(printed).toEqual([q('p3b', 'trace').answer])
    const kept = async (code: string[]) => {
      const mine = bag()
      await runCode(code, { ...mine, phieu, sendLogin: async () => res(), showError: () => {} })
      return mine.getToken()
    }
    expect(await kept(q('s6b', 'spot').code)).toBe('undefined')
    expect(await kept(q('s6b', 'spot').fixedCode)).toBeNull()
  })
  test('p3g: thiếu Content-Type thì khay trống, 500', async () => {
    expect(String(await client(await good(), q('p3g', 'trace').code!, {}, 'res.status'))).toBe(q('p3g', 'trace').answer)
  })
})

describe('15.1 cửa của Vite, chạy Vite thật', () => {
  /** Trả về [mã client nhận, số thư Express thấy]. */
  async function through(proxyCode: string[], path: string) {
    const server = (await runCode([`const c = { ${proxyCode.join('\n')} };`], {}, 'c')) as { proxy?: Record<string, string>; server?: { proxy: Record<string, string> } }
    const proxy = server.server?.proxy ?? server.proxy!
    let seen = 0
    const app = quietExpress()
    app.use((_req, _res, next) => { seen++; next() })
    app.use(await good())
    const back = app.listen(0, '127.0.0.1')
    await new Promise((r) => back.once('listening', r))
    // Cổng 3001 của đề được thay bằng cổng trống mà Express vừa nhận.
    const { port } = back.address() as { port: number }
    const targets = Object.fromEntries(Object.entries(proxy).map(([k, v]) => [k, v.replace('localhost:3001', `127.0.0.1:${port}`)]))
    const vite = await createServer({ configFile: false, root: mkdtempSync(join(tmpdir(), 'vite-')), logLevel: 'silent', server: { port: 0, host: '127.0.0.1', proxy: targets, ws: false }, optimizeDeps: { noDiscovery: true } })
    try {
      await vite.listen()
      const at = vite.httpServer!.address() as { port: number }
      const r = await fetch(`http://127.0.0.1:${at.port}${path}`, post())
      return [r.status, seen]
    } finally {
      await vite.close()
      back.closeAllConnections()
      back.close()
    }
  }
  test('p2b: /api sang 3001 thì đăng nhập được; p3c: khoá /auth thì 404 và Express không thấy gì', async () => {
    expect(await through(fill('p2b'), '/api/auth/login')).toEqual([200, 1])
    expect(await through(q('p3c', 'trace').code!, '/api/auth/login')).toEqual([404, 0])
    // s6d, thẻ hướng dẫn 2: thư thiếu /api.
    expect(await through(fill('p2b'), '/auth/login')).toEqual([404, 0])
  }, 30_000)
})
