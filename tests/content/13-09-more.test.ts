import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { describe, expect, test } from 'vitest'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import level from '../../src/content/worlds/w13/13-09'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const fill = (id: string) => {
  const q = question(id, 'forge')
  const tokens = [...q.accepts[0]!]
  return q.template.map((l) => l.replace(/▢/g, () => tokens.shift()!))
}

const HOME = 'https://shop.example'
const alive = jwt.sign({ sub: 'minh', role: 'customer' }, 'khoa-moi', { expiresIn: '2h' })
const oldKey = jwt.sign({ sub: 'minh', role: 'customer' }, 'khoa-cu', { expiresIn: '2h' })
const expired = jwt.sign({ sub: 'minh', role: 'customer' }, 'khoa-moi', { expiresIn: -10 })

/** Đúng những hàm mà chương nối đã dạy, trên một trình duyệt giả và một server Express thật. */
async function browser<T>(token: string | null, run: (b: { scope: Record<string, unknown>; printed: string[]; seen: Seen }) => Promise<T>) {
  const seen: Seen = { user: 'Minh', cart: [], moves: [], done: 0, shown: [], orders: 0 }
  const app = quietExpress()
  const requireAuth: RequestHandler = (req, res, next) => {
    try { jwt.verify(String(req.headers.authorization).slice(7), 'khoa-moi', { algorithms: ['HS256'] }) } catch { return void res.sendStatus(401) }
    next()
  }
  app.use('/api', requireAuth)
  app.get('/api/me', (_q, r) => void r.json({}))
  app.get('/api/orders', (_q, r) => { seen.orders++; r.sendStatus(201) })
  app.get('/api/staff', (_q, r) => void r.sendStatus(403))
  app.get('/api/books', (_q, r) => void r.sendStatus(500))
  return withServer(app, (send) => {
    const box = new Map<string, string>()
    const sessionStorage = {
      getItem: (k: string) => box.get(k) ?? null,
      setItem: (k: string, v: string) => void box.set(k, String(v)),
      removeItem: (k: string) => void box.delete(k),
    }
    const printed: string[] = []
    const location = { pathname: '/cart', origin: HOME }
    const getToken = () => sessionStorage.getItem('token')
    const navigate = (to: string) => { seen.moves.push(to); location.pathname = new URL(to, HOME).pathname }
    const setUser = (u: unknown) => void (seen.user = u)
    const signOut = () => { sessionStorage.removeItem('token'); setUser(null) }
    const goSignIn = () => navigate(`/sign-in?next=${encodeURIComponent(location.pathname)}`)
    if (token) sessionStorage.setItem('token', token)
    const scope = {
      HOME, sessionStorage, location, navigate, setUser, signOut, goSignIn, getToken, expect,
      cart: seen.cart, setCart: (c: string[]) => void seen.cart.splice(0, Infinity, ...c),
      saveToken: (t: string) => sessionStorage.setItem('token', t), clearToken: () => sessionStorage.removeItem('token'),
      onExpired: () => { signOut(); goSignIn() },
      show: (s: string) => void seen.shown.push(s), showDone: () => void seen.done++,
      console: { log: (...a: unknown[]) => void printed.push(a.map(String).join(' ')) },
      api: async (path: string) => {
        const { status } = await send(path, { headers: { authorization: `Bearer ${getToken()}` } })
        return { status, ok: status >= 200 && status < 300 }
      },
      safeNext: (next: string) => (new URL(next, HOME).origin === HOME ? next : '/'),
    }
    return run({ scope, printed, seen })
  })
}
interface Seen { user: unknown; cart: string[]; moves: string[]; done: number; shown: string[]; orders: number }

const pick = (scope: Record<string, unknown>, code: string[]) => {
  const mine = code.flatMap((l) => l.match(/^(?:async )?function (\w+)/)?.[1] ?? l.match(/^const (\w+)/)?.[1] ?? [])
  return Object.fromEntries(Object.entries(scope).filter(([k]) => !mine.includes(k)))
}

describe('13.9 đoán kết quả', () => {
  test.each([
    ['13-09-p1a', oldKey], ['13-09-p1b', expired], ['13-09-p1c', alive], ['13-09-p1d', null],
    ['13-09-p1e', expired], ['13-09-p1f', alive], ['13-09-p1g', null], ['13-09-p1h', alive], ['13-09-m6', null], ['13-09-s5c', null],
  ] as const)('%s', async (id, token) => {
    const q = question(id, 'trace')
    const printed = await browser(token, async (b) => { await runCode(q.code!, pick(b.scope, q.code!)); return b.printed })
    expect(printed.join(', ')).toBe(q.answer)
    expect(q.reveal.slice(-printed.length)).toEqual(printed)
  })
  test('s6a thẻ hết hạn vẫn nằm trong túi', async () => {
    const q = question('13-09-s6a', 'trace')
    expect(await browser(null, async (b) => { await runCode(q.code!, { ...b.scope, saveToken: () => (b.scope.saveToken as (t: string) => void)(expired) }); return b.printed })).toEqual([q.answer])
  })
})

/** Chạy code với một token, có thể nối thêm dòng gọi, rồi xem app đang ở trạng thái nào. */
const after = (code: string[], token: string | null, more: string[] = [], extra: Record<string, unknown> = {}) =>
  browser(token, async (b) => {
    b.seen.cart.push('Mũ')
    const lines = [...code, ...more]
    await runCode(lines, pick({ ...b.scope, ...extra }, lines))
    return { ...b.seen, token: (b.scope.getToken as () => string | null)() }
  })
const back = '/sign-in?next=%2Fcart'

describe('13.9 tìm dòng sai', () => {
  const both = async (id: string, token: string, more: string[] = [], extra = {}) => {
    const q = question(id, 'spot')
    return [await after(q.code, token, more, extra), await after(q.fixedCode, token, more, extra)] as const
  }
  test('p2a giữ thẻ chết', async () => {
    const [bad, ok] = await both('13-09-p2a', expired)
    expect(bad).toMatchObject({ token: expired, moves: [], done: 0 })
    expect(ok).toMatchObject({ token: null, moves: [back], done: 0, cart: ['Mũ'] })
  })
  test('p2b và s5e đổ giỏ', async () => {
    for (const [bad, ok] of [await both('13-09-p2b', expired, ['onExpired();']), await both('13-09-s5e', expired, [], { res: { status: 401 } })]) {
      expect(bad).toMatchObject({ token: null, cart: [] })
      expect(ok).toMatchObject({ token: null, cart: ['Mũ'], moves: [back] })
    }
  })
  test('p2c nhầm 403 với 401', async () => {
    const dead = await both('13-09-p2c', expired, [], { path: '/api/me' })
    expect(dead.map((x) => x.token)).toEqual([expired, null])
    const good = await both('13-09-p2c', alive, [], { path: '/api/staff' })
    expect(good.map((x) => x.token)).toEqual([null, alive])
  })
  test('s6b vứt thẻ khi server hỏng', async () => {
    expect((await both('13-09-s6b', alive)).map((x) => x.token)).toEqual([null, alive])
    expect((await both('13-09-s6b', expired)).map((x) => x.token)).toEqual([null, null])
  })
  test('p2d next không kiểm', async () => {
    const extra = (next: string) => ({ params: new URLSearchParams({ next }), email: '', pin: '', login: async () => ({ token: alive, user: 'Minh' }) })
    const evil = await both('13-09-p2d', expired, [], extra('https://evil.example'))
    expect(evil.map((x) => x.moves)).toEqual([['https://evil.example'], ['/']])
    expect((await both('13-09-p2d', expired, [], extra('/cart'))).map((x) => x.moves)).toEqual([['/cart'], ['/cart']])
  })
  test('p2e, p2f chỗ quay lại', async () => {
    expect((await both('13-09-p2e', expired, ["await send('/api/orders');"])).map((x) => x.moves)).toEqual([['/sign-in'], [back]])
    expect((await both('13-09-p2f', expired)).map((x) => x.moves.at(-1))).toEqual(['/sign-in?next=%2Fsign-in', back])
  })
  test('p2g báo xong khi thẻ chết; 401 thì chưa lưu đơn', async () => {
    const [bad, ok] = await both('13-09-p2g', expired, ['await placeOrder();'])
    expect(bad).toMatchObject({ done: 1, orders: 0 })
    expect(ok).toMatchObject({ done: 0, orders: 0, token: null, moves: [back] })
    expect((await both('13-09-p2g', alive, ['await placeOrder();'])).map((x) => x.done)).toEqual([1, 1])
  })
})

const strange = ['https://evil.example/orders', '//evil.example', 'https://shop.example.evil.example', '/\\evil.example', 'javascript:alert(1)']
test('13.9 safeNext: p2h, p3c và các đáp án m4', async () => {
  const q = question('13-09-p2h', 'spot')
  const run = (code: string[], next: string) => runCode(code, { HOME }, `safeNext(${JSON.stringify(next)})`)
  expect(await run(q.code, '//evil.example')).toBe('//evil.example')
  const forged = ['function safeNext(next) {', ...fill('13-09-p3c'), '}']
  for (const code of [q.fixedCode, forged]) {
    for (const s of strange) expect(await run(code, s)).toBe('/')
    expect(await run(code, '/orders?page=2')).toBe('/orders?page=2')
  }
  const m4 = question('13-09-m4', 'parry')
  for (const o of m4.options) expect(new URL(o, HOME).origin === HOME).toBe(o === m4.answer)
})

describe('13.9 rèn code', () => {
  test('p3a, p3b, s5d', async () => {
    expect(await after(fill('13-09-p3a'), expired, [], { res: { status: 401 } })).toMatchObject({ token: null, cart: ['Mũ'], moves: [back] })
    expect((await after(fill('13-09-p3b'), null)).moves).toEqual([back])
    expect((await after(fill('13-09-s5d'), null)).moves).toEqual([back])
  })
  test('p3d, s6c', async () => {
    const extra = { params: new URLSearchParams('next=//evil.example'), email: '', pin: '', login: async () => ({ token: alive }) }
    expect(await after(fill('13-09-p3d'), expired, [], extra)).toMatchObject({ token: alive, moves: ['/'] })
    expect((await after(fill('13-09-s6c'), null, [], { params: new URLSearchParams('next=%2Fcart') })).moves).toEqual(['/cart'])
  })
  test('p3e, s6f', async () => {
    for (const id of ['13-09-p3e', '13-09-s6f']) expect(await after(fill(id), alive, ['signOut();'])).toMatchObject({ token: null, user: null, cart: ['Mũ'] })
  })
  test('p3f bài test xanh với code đúng, đỏ với code giữ thẻ chết', async () => {
    const good = question('13-09-p2g', 'spot')
    const go = (code: string[]) => browser(null, (b) => runCode([...code, ...fill('13-09-p3f')], pick(b.scope, code)))
    await go(good.fixedCode)
    await expect(go(good.code)).rejects.toThrow()
  })
  test('p3g', async () => {
    const res = (status: number) => ({ res: { status, json: async () => ({ token: alive }) } })
    expect(await after(fill('13-09-p3g'), null, [], res(401))).toMatchObject({ token: null, shown: ['Sai email/mật khẩu'] })
    expect(await after(fill('13-09-p3g'), null, [], res(200))).toMatchObject({ token: alive, shown: [] })
  })
})

test('13.9 gói tờ giấy thì không bị cắt', () => {
  const page = '/books?loai=toan&trang=3'
  expect(new URLSearchParams(`next=${encodeURIComponent(page)}`).get('next')).toBe(page)
  expect(new URLSearchParams('next=%2Fcart').get('next')).toBe(question('13-09-s5f', 'parry').answer)
})
