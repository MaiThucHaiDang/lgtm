import { randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import express, { type RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { afterEach, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w13/13-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const SECRET = 'bi-mat-chi-de-test-dai-hon-32-ky-tu'
// Đúng như từ điển và chương nối mô tả hai hàm có sẵn trong đề.
const readToken = (req: express.Request): string | undefined => {
  try {
    return (jwt.verify(req.headers.authorization?.slice(7) ?? '', SECRET, { algorithms: ['HS256'] }) as { sub: string }).sub
  } catch { return undefined }
}
const checkPassword = (req: express.Request) => req.headers['x-login']
/** Thay cho cookie-parser: đọc header Cookie thành req.cookies. */
const cookies: RequestHandler = (req, _res, next) => {
  req.cookies = Object.fromEntries((req.headers.cookie ?? '').split('; ').filter(Boolean).map((c) => c.split('=')))
  next()
}

const LOGIN = question('13-01-p2e', 'spot').fixedCode
const GUARD = question('13-01-p1a', 'trace').code!
const ME = "app.get('/me', requireAuth, (req, res) => res.json(req.user ?? 'được vào'));"
const closers: (() => void)[] = []
afterEach(() => { for (const close of closers.splice(0)) close() })

/** Bật một server mới với code trong đề. Gọi lần nữa là «khởi động lại». */
async function boot(code: string[], more: string[] = []) {
  const app = quietExpress()
  app.use(cookies)
  const lines = [...code, ...more]
  if (!lines.some((l) => l.includes('sessions = new Map'))) lines.unshift('const sessions = new Map();')
  const out = (await runCode(lines, { app, randomUUID, checkPassword, readToken, banned: new Set(['bo']) }, 'sessions')) as Map<string, string>
  const server = app.listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  closers.push(() => { server.closeAllConnections(); server.close() })
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const send = async (path: string, headers: Record<string, string> = {}, method = 'GET') => {
    const res = await fetch(base + path, { method, headers })
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : '', sid: res.headers.get('set-cookie')?.match(/sid=([^;]*)/)?.[1] ?? '' }
  }
  return {
    sessions: out,
    login: async (name: string) => `sid=${(await send('/login', { 'x-login': name }, 'POST')).sid}`,
    logout: (cookie: string) => send('/logout', { cookie }, 'POST'),
    me: async (headers: Record<string, string> = {}) => {
      const r = await send('/me', headers)
      return r.status === 200 ? `200, ${r.body}` : String(r.status)
    },
  }
}
const bearer = (sub: string, more = {}) => ({ authorization: `Bearer ${jwt.sign({ sub, ...more }, SECRET, { expiresIn: '2h' })}` })
const answer = (id: string) => question(id, 'trace').answer
const code = (id: string) => question(id, 'trace').code!

describe('13.1 đoán kết quả', () => {
  test.each(['13-01-m3', '13-01-s5d', '13-01-s6a'])('%s in đúng', async (id) => {
    const out: unknown[] = []
    await runCode(code(id), { console: { log: (x: unknown) => void out.push(x) } })
    expect(out.map(String).join(', ')).toBe(answer(id))
  })

  test('p1a, m1: đăng nhập rồi mà thư thiếu cookie thì 401; có cookie thì 200', async () => {
    const s = await boot(GUARD, [...LOGIN, ME])
    const c = await s.login('minh')
    expect(await s.me()).toBe(answer('13-01-p1a'))
    expect(await s.me({ cookie: c })).toBe('200, minh')
  })

  test('p1b: biến chung nhớ người cuối', async () => {
    const s = await boot(code('13-01-p1b'))
    await s.login('minh')
    await s.login('ha')
    expect(await s.me()).toBe(`200, ${answer('13-01-p1b')}`)
  })

  test('p1c, m6: cookie bị chép dùng được tới khi đăng xuất', async () => {
    const s = await boot(code('13-01-p1c'), [...LOGIN, ME])
    const c = await s.login('minh')
    expect(await s.me({ cookie: c })).toBe('200, minh')
    await s.logout(c)
    expect(await s.me({ cookie: c })).toBe(answer('13-01-p1c'))
  })

  test('p1d, p3b: đăng xuất không làm token hỏng', async () => {
    const s = await boot(code('13-01-p1d'), [ME])
    const t = bearer('minh')
    await s.logout('')
    expect(await s.me(t)).toBe(answer('13-01-p1d'))
    expect(await s.me()).toBe('401')
  })

  test('p1e, p1g, s6b: sổ riêng của từng lần bật, từng máy', async () => {
    for (const [id, more] of [['13-01-p1e', [ME]], ['13-01-p1g', [ME]], ['13-01-s6b', []]] as const) {
      const a = await boot(code(id), [...LOGIN, ...more])
      const b = await boot(code(id), [...LOGIN, ...more])
      const c = await a.login('ha')
      expect(await a.me({ cookie: c })).toBe('200, ha')
      expect(await b.me({ cookie: c })).toBe(answer(id))
    }
  })

  test('p1f, p3d: server nào cùng SECRET cũng nhận token', async () => {
    const t = bearer('minh')
    for (let i = 0; i < 2; i++) expect(await (await boot(code('13-01-p1f'), [ME])).me(t)).toBe(answer('13-01-p1f'))
  })

  test('p1h, p3g: mỗi máy một dòng, xoá hết dòng là đuổi hết', async () => {
    const s = await boot(code('13-01-p1h'), [...GUARD.slice(1), ME])
    const phone = await s.login('minh')
    const laptop = await s.login('minh')
    await s.logout(phone)
    expect(String(s.sessions.size)).toBe(answer('13-01-p1h'))
    expect(await s.me({ cookie: laptop })).toBe('200, minh')
    s.sessions.clear()
    expect(await s.me({ cookie: laptop })).toBe('401')
  })
})

/** [có thẻ, rồi ngay sau đó không có thẻ, thẻ sau khi đăng xuất] */
describe('13.1 tìm dòng sai', () => {
  const spot = (id: string) => question(id, 'spot')

  test.each(['13-01-p2a', '13-01-p2g'])('%s: người đi sau được cho qua nhầm', async (id) => {
    const go = async (lines: string[]) => {
      const s = await boot(lines, [...LOGIN, ME])
      const c = await s.login('minh')
      const before = await s.me()
      const real = (await s.me({ cookie: c })).slice(0, 3)
      return [before, real, (await s.me()).slice(0, 3)]
    }
    expect(await go(spot(id).code)).toEqual(['401', '200', '200'])
    expect(await go(spot(id).fixedCode)).toEqual(['401', '200', '401'])
  })

  test('p2b: chỉ clearCookie thì thẻ chép vẫn sống', async () => {
    const go = async (lines: string[]) => {
      const s = await boot(GUARD, [...LOGIN, ...lines, ME])
      const c = await s.login('minh')
      await s.logout(c)
      return s.me({ cookie: c })
    }
    expect([await go(spot('13-01-p2b').code), await go(spot('13-01-p2b').fixedCode)]).toEqual(['200, minh', '401'])
  })

  test('p2c số đếm đoán được, p2e đưa nhầm tên', async () => {
    const go = async (lines: string[], guess?: string) => {
      const s = await boot(GUARD, [...lines, ME])
      const c = await s.login('minh')
      return s.me({ cookie: guess ?? c })
    }
    expect([await go(spot('13-01-p2c').code, 'sid=1'), await go(spot('13-01-p2c').fixedCode, 'sid=1')]).toEqual(['200, minh', '401'])
    expect([await go(spot('13-01-p2e').code), await go(spot('13-01-p2e').fixedCode)]).toEqual(['401', '200, minh'])
  })

  test('p2d tin tên tự khai, p2f sổ luôn trống', async () => {
    const go = async (lines: string[]) => {
      const s = await boot(lines, [...LOGIN, ME])
      const c = await s.login('minh')
      return [await s.me({ 'x-name': 'minh' }), await s.me({ cookie: c })]
    }
    expect(await go(spot('13-01-p2d').code)).toEqual(['200, minh', '401'])
    expect(await go(spot('13-01-p2d').fixedCode)).toEqual(['401', '200, minh'])
    // Bản sai khai sổ trong hàm, nên phần đăng nhập ghi vào một cuốn sổ khác nằm ngoài.
    expect(await go(['const sessions = new Map();', ...spot('13-01-p2f').code])).toEqual(['401', '401'])
    expect(await go(spot('13-01-p2f').fixedCode)).toEqual(['401', '200, minh'])
  })

  test('p2h, s6e: sổ cấm phải được hỏi tới', async () => {
    const go = async (lines: string[]) => {
      const s = await boot(lines, [ME])
      return [await s.me(bearer('bo')), await s.me(bearer('minh'))]
    }
    expect(await go(spot('13-01-p2h').code)).toEqual(['200, bo', '200, minh'])
    expect(await go(spot('13-01-p2h').fixedCode)).toEqual(['401', '200, minh'])
    const s6e = ['function requireAuth(req, res, next) {', ...question('13-01-s6e', 'parry').code!, '}']
    expect((await go(s6e))[0]).toContain('200')
  })

  test('s5e bảng chung, s6c biến ngoài hàm', async () => {
    const go = async (lines: string[], login: string[]) => {
      const s = await boot(lines, login)
      const minh = await s.login('minh')
      const ha = await s.login('ha')
      return [await s.me({ cookie: minh }), await s.me({ cookie: ha }), await s.me()]
    }
    const board = ["app.post('/login', (req, res) => {", '  current = checkPassword(req);', '  res.end();', '});']
    expect(await go(spot('13-01-s5e').code, board)).toEqual(['200, ha', '200, ha', '200, ha'])
    expect(await go(spot('13-01-s5e').fixedCode, LOGIN)).toEqual(['200, minh', '200, ha', '200, null'])
    expect(await go(spot('13-01-s6c').code, LOGIN)).toEqual(['200, minh', '200, ha', '200, ha'])
    expect(await go(spot('13-01-s6c').fixedCode, LOGIN)).toEqual(['200, minh', '200, ha', '200, null'])
  })
})

describe('13.1 rèn code', () => {
  /** Mọi cách lắp mảnh, giữ lại cách chạy đúng. */
  const working = async (id: string, ok: (lines: string[]) => Promise<boolean>) => {
    const q = question(id, 'forge')
    const good: string[][] = []
    for (const a of q.tokens) for (const b of q.tokens) {
      const pieces = [a, b]
      const lines = q.template.join('\n').replace(/▢/g, () => pieces.shift()!).split('\n')
      if (await ok(lines).catch(() => false)) good.push([a, b])
    }
    expect(good).toEqual(q.accepts)
  }
  const guard = (body: string[]) => ['function requireAuth(req, res, next) {', ...body, '  if (!req.user) return res.status(401).end();', '  next();', '}']
  const trip = async (lines: string[], more: string[]) => {
    const s = await boot(lines, more)
    const c = await s.login('minh')
    return (await s.me({ cookie: c })) === '200, minh' && (await s.me()) === '401'
  }

  test('m5 lính gác session', () => working('13-01-m5', (l) => trip(guard(l), [...LOGIN, ME])))
  test('m7 đăng nhập', () => working('13-01-m7', (l) => trip(GUARD, ["app.post('/login', (req, res) => {", 'const name = checkPassword(req);', ...l, '});', ME])))
  test('s6d cửa Tôi là ai', () => working('13-01-s6d', (l) => trip(["app.get('/me', (req, res) => {", ...l, '});'], LOGIN)))
  test('s5c gạch rồi tra', () => working('13-01-s5c', async (l) => {
    const sessions = new Map([['bo', 'bo']])
    const last = l[1]!.replace(/;.*/, '')
    const got = await runCode([l[0]!], { sessions }, last)
    return got === undefined && !sessions.has('bo') && last.includes('get')
  }))
})

test('p3f vai trên token giữ nguyên dù database đã đổi', () => {
  const t = jwt.sign({ sub: 'ha', role: 'staff' }, SECRET, { expiresIn: '2h' })
  const db = new Map([['ha', 'staff']])
  db.set('ha', 'customer')
  expect(jwt.verify(t, SECRET, { algorithms: ['HS256'] })).toMatchObject({ role: 'staff' })
})
