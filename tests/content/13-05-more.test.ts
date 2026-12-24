import express, { type RequestHandler, type Response } from 'express'
import jwt from 'jsonwebtoken'
import { describe, expect, test } from 'vitest'
import { allLevels, database, question, quietExpress, runCode, withServer } from './helpers'

type User = { id: string; role: string }
declare module 'express-serve-static-core' {
  interface Request { user?: User }
}

const SECRET = 'chi-dung-trong-test'
const HS256 = { algorithms: ['HS256' as const] }
const verify = (token: string) => jwt.verify(token, SECRET, HS256)
const sign = (id: string, role: string, options: jwt.SignOptions = { expiresIn: '2h' }) => jwt.sign({ sub: id, role }, SECRET, options)
const minh = sign('minh', 'customer')
const ha = sign('ha', 'customer')
const tung = sign('tung', 'staff')
const expired = sign('minh', 'customer', { expiresIn: -60 })
const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url')
/** Token của Minh, sửa role thành staff, giữ nguyên chữ ký cũ. */
const edited = (() => {
  const [head, body, seal] = minh.split('.') as [string, string, string]
  return [head, b64({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), role: 'staff' }), seal].join('.')
})()
const unsigned = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'minh', role: 'staff' })}.`

const readToken = (req: express.Request) => (req.headers.authorization ?? '').replace('Bearer ', '')
const requireAuth: RequestHandler = (req, res, next) => {
  try {
    const { sub, role } = verify(readToken(req)) as { sub: string; role: string }
    req.user = { id: sub, role }
  } catch {
    return void res.sendStatus(401)
  }
  next()
}
const requireRole = (role: string): RequestHandler => (req, res, next) => (req.user!.role === role ? next() : void res.sendStatus(403))
const createPitch: RequestHandler = (req, res) => void res.status(201).json(req.body)
const notFound = (res: Response) => res.sendStatus(404)

const as = (token?: string): RequestInit => ({ headers: token ? { Authorization: `Bearer ${token}` } : {} })
const post = (token?: string, body: unknown = { name: 'Sân A9' }): RequestInit => ({
  method: 'POST',
  headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

const { pool } = await database(`
  CREATE TABLE bookings (id int PRIMARY KEY, customer_id text NOT NULL);
  INSERT INTO bookings VALUES (7, 'minh'), (8, 'ha');
`)

/** Ghép nguyên văn đoạn code khai báo route trong đề vào một server thật. */
async function mount(code: string[], extra: Record<string, unknown> = {}) {
  const app = quietExpress()
  const router = express.Router()
  app.use(express.json(), router)
  await runCode(code, { router, pool, requireAuth, requireRole, createPitch, notFound, ...extra })
  return app
}
const pitches = (...guards: RequestHandler[]) => {
  const app = quietExpress()
  app.use(express.json())
  app.post('/api/pitches', ...guards, createPitch)
  return app
}
const statuses = (app: express.Express, path: string, requests: RequestInit[]) =>
  withServer(app, async (send) => {
    const out: number[] = []
    for (const r of requests) out.push((await send(path, r)).status)
    return out
  })
/** Các dòng code trên một trang truyện của chương nối (6 hoặc 7). */
const page = (chapter: number, scene: number) => allLevels.find((l) => l.id === '13-05')!.school[chapter - 1]!.scenes[scene]!.code!.map((c) => c.line)

/** Route xem một booking, dựng từ đúng các dòng của trang «cuốn sổ». */
function bookingRoute(lines = page(6, 3)) {
  const [select, where, and, boxes, missing, found] = lines as [string, string, string, string, string, string]
  return [
    "router.get('/api/bookings/:id', requireAuth, async (req, res) => {",
    `const { rows } = await pool.query(\`${select} ${where} ${and}\`, ${boxes});`,
    missing, found, '});',
  ]
}

describe('13.5 chương nối: code trong truyện', () => {
  test('trang requireAuth và câu s6e', async () => {
    const run = (code: string[]) => {
      const app = quietExpress()
      app.get('/', (req, res, next) => void runCode(code, { req, res, next, token: readToken(req), verify }), (req, res) => void res.json(req.user))
      return withServer(app, async (send) => {
        const good = await send('/', as(minh))
        return [good.text, (await send('/', as())).status, (await send('/', as(expired))).status, (await send('/', as(edited))).status]
      })
    }
    const label = JSON.stringify({ id: 'minh', role: 'customer' })
    expect(await run(page(6, 1))).toEqual([label, 401, 401, 401])
    const q = question('13-05-s6e', 'spot')
    expect(await run(q.code)).toEqual([label, 403, 403, 403])
    expect(await run(q.fixedCode)).toEqual([label, 401, 401, 401])
  })

  test('trang requireRole', async () => {
    const [, ...body] = page(6, 2)
    const guard = (await runCode(['const guard =', ...body, '}'], {}, 'guard')) as RequestHandler
    expect(await statuses(pitches(requireAuth, guard), '/api/pitches', [post(minh), post(tung)])).toEqual([403, 201])
  })

  test('trang cuốn sổ, câu s6d và s7f', async () => {
    const good = await mount(bookingRoute())
    expect(await statuses(good, '/api/bookings/7', [as(ha), as(minh), as()])).toEqual([404, 200, 401])
    expect(await statuses(good, '/api/bookings/999', [as(minh)])).toEqual([404])
    expect(page(6, 3).slice(1, 4)).toEqual(question('13-05-s6d', 'parry').code)
    expect(page(6, 3)).toContain(question('13-05-s7f', 'oral').line)
    // Bỏ AND customer_id: Hà đọc được, còn người không vòng tay vẫn bị chặn.
    const open = await mount(["router.get('/api/bookings/:id', requireAuth, async (req, res) => {", 'const { rows } = await pool.query(`SELECT * FROM bookings WHERE id = $1`, [req.params.id]);', 'res.json(rows[0]); });'])
    expect(await statuses(open, '/api/bookings/7', [as(ha), as(minh), as()])).toEqual([200, 200, 401])
  })

  test('trang cửa tạo sân, câu s7a và s7d', async () => {
    const route = page(7, 0).slice(0, 4)
    expect(route).toEqual(question('13-05-s7a', 'parry').code)
    expect(await statuses(await mount(route), '/api/pitches', [post(), post(minh), post(tung)])).toEqual([401, 403, 201])
    // Đảo chỗ hai bác: server hỏng.
    const swapped = [route[0]!, route[2]!, route[1]!, route[3]!]
    expect(await statuses(await mount(swapped), '/api/pitches', [post(tung)])).toEqual([500])
  })

  test('trang xem một booking: chưa hỏi chủ', async () => {
    const findBooking = async (id: string) => (id === '7' ? { id: 7, owner: 'minh' } : undefined)
    const app = await mount([...page(7, 2), '});'], { findBooking })
    expect(await statuses(app, '/api/bookings/7', [as(), as(minh), as(ha)])).toEqual([401, 200, 200])
    expect(await statuses(app, '/api/bookings/999', [as(minh)])).toEqual([404])
  })
})

describe('13.5 chương nối: câu hỏi', () => {
  test('s6c chỉ nhận token ở dòng Authorization', async () => {
    const app = await mount(bookingRoute())
    expect(question('13-05-s6c', 'parry').answer).toBe('Authorization: Bearer <token>')
    expect(await statuses(app, '/api/bookings/7', [as(minh)])).toEqual([200])
    expect(await statuses(app, `/api/bookings/${minh}`, [as()])).toEqual([401])
    expect(await statuses(pitches(requireAuth), '/api/pitches', [post(undefined, { role: 'customer' })])).toEqual([401])
  })

  test('s7b lấy chủ từ thư tự viết; p3e lấy chủ từ token', async () => {
    const q = question('13-05-s7b', 'spot')
    const addBooking = async (owner: string, hour: number) => ({ owner, hour })
    const owner = async (code: string[]) => withServer(await mount(code, { addBooking }), async (send) => {
      const r = await send('/api/bookings', post(ha, { hour: 19, owner: 'minh' }))
      return [r.status, JSON.parse(r.text).owner, (await send('/api/bookings', post(undefined, { hour: 19, owner: 'minh' }))).status]
    })
    expect(await owner(q.code)).toEqual([201, 'minh', 401])
    expect(await owner(q.fixedCode)).toEqual([201, 'ha', 401])
    expect(q.fixedCode.map((l) => l.trim())).toContain(question('13-05-p3e', 'oral').line)
  })

  test('s7c thiếu cả hai bác', async () => {
    const q = question('13-05-s7c', 'spot')
    const all = [as(), as(minh), as(tung)]
    expect(await statuses(await mount(q.code), '/api/bookings', all)).toEqual([200, 200, 200])
    expect(await statuses(await mount(q.fixedCode), '/api/bookings', all)).toEqual([401, 403, 200])
  })

  test('s7e requireAuth trên dòng route', async () => {
    const showBooking: RequestHandler = (req, res) => (req.user!.id === 'minh' ? void res.json({ id: 7 }) : void res.sendStatus(404))
    const app = await mount([question('13-05-s7e', 'oral').line], { showBooking })
    expect(await statuses(app, '/api/bookings/7', [as(), as(minh)])).toEqual([401, 200])
  })
})

describe('13.5 câu thêm cho trận đánh', () => {
  test('m7: 403 chỉ tới khi đã biết là ai', async () => {
    expect(await statuses(pitches(requireAuth, requireRole('staff')), '/api/pitches', [post(ha), post(expired)])).toEqual([403, 401])
  })

  test('m8: không có requireAuth thì ai cũng xem được', async () => {
    const app = await mount(["router.get('/api/pitches', (req, res) => { res.json(['A1']) });"])
    expect(String((await statuses(app, '/api/pitches', [as()]))[0])).toBe(question('13-05-m8', 'parry').answer)
  })

  test('p1g: của người khác và không có thật trả lời y hệt nhau', async () => {
    const app = await mount(bookingRoute())
    const [other, none] = await withServer(app, async (send) => [await send('/api/bookings/8', as(minh)), await send('/api/bookings/999', as(minh))])
    expect(other!.status).toBe(404)
    expect(other).toEqual(none)
  })

  test('p1h: thiếu requireRole cho đúng ba kết quả trong đề', async () => {
    const three = [post(), post(minh), post(tung)]
    expect(await statuses(pitches(requireAuth), '/api/pitches', three)).toEqual([401, 201, 201])
    expect(await statuses(pitches(requireAuth, requireRole('staff')), '/api/pitches', three)).toEqual([401, 403, 201])
  })

  test('p2f đảo chỗ hai guard', async () => {
    const q = question('13-05-p2f', 'spot')
    const all = [as(tung), as(minh), as()]
    expect(await statuses(await mount(q.code), '/api/bookings', all)).toEqual([500, 500, 500])
    expect(await statuses(await mount(q.fixedCode), '/api/bookings', all)).toEqual([200, 403, 401])
  })

  test('p2g decode thay vì verify', async () => {
    const q = question('13-05-p2g', 'spot')
    const go = async (code: string[]) => {
      const guard = (await runCode(code, { jwt, SECRET, readToken }, 'requireAuth')) as RequestHandler
      return statuses(pitches(guard, requireRole('staff')), '/api/pitches', [post(edited), post(unsigned), post(expired), post(), post(minh), post(tung)])
    }
    expect(await go(q.code)).toEqual([201, 201, 403, 401, 403, 201])
    expect(await go(q.fixedCode)).toEqual([401, 401, 401, 401, 403, 201])
  })

  test('p2h điều kiện vai trò bị ngược', async () => {
    const q = question('13-05-p2h', 'spot')
    const go = async (code: string[]) => {
      const guard = (await runCode(code, {}, 'onlyStaff')) as RequestHandler
      return statuses(pitches(requireAuth, guard), '/api/pitches', [post(tung), post(minh)])
    }
    expect(await go(q.code)).toEqual([403, 201])
    expect(await go(q.fixedCode)).toEqual([201, 403])
  })

  test('p3f verify bỏ token bị sửa, nhận token thật', async () => {
    const check = (token: string) => runCode([], { jwt, SECRET, token }, question('13-05-p3f', 'oral').line)
    await expect(check(edited)).rejects.toThrow('invalid signature')
    await expect(check(unsigned)).rejects.toThrow()
    await expect(check(expired)).rejects.toThrow('jwt expired')
    await expect(check(tung)).resolves.toMatchObject({ sub: 'tung', role: 'staff' })
    // Payload không phải bí mật: không có SECRET vẫn đọc được.
    expect(jwt.decode(minh)).toMatchObject({ role: 'customer' })
  })

  test('p3g bỏ dòng 404 thì nhận 200 với body rỗng', async () => {
    const lines = page(6, 3)
    const go = async (missing: string) => withServer(await mount(bookingRoute([...lines.slice(0, 4), missing, lines[5]!])), async (send) => {
      const [none, own, others, stranger] = [await send('/api/bookings/999', as(minh)), await send('/api/bookings/7', as(minh)), await send('/api/bookings/7', as(ha)), await send('/api/bookings/999', as())]
      return [none!.status, none!.text, own!.status, others!.text.includes('minh'), stranger!.status]
    })
    expect(await go(question('13-05-p3g', 'oral').line)).toEqual([404, 'Not Found', 200, false, 401])
    expect(await go('')).toEqual([200, '', 200, false, 401])
  })
})
