import express, { type RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { describe, expect, test } from 'vitest'
import { database, question, quietExpress, runCode, withServer } from './helpers'

const SECRET = 'chi-dung-trong-test'
type User = { id: string; role: string }
declare module 'express-serve-static-core' {
  interface Request { user?: User }
}

const sign = (id: string, role: string, options: jwt.SignOptions = { expiresIn: '2h' }) => jwt.sign({ sub: id, role }, SECRET, options)
const minh = sign('minh', 'customer')
const ha = sign('ha', 'customer')
const tung = sign('tung', 'staff')
const expired = sign('minh', 'customer', { expiresIn: -60 })
const edited = (() => {
  const [head, body, seal] = minh.split('.') as [string, string, string]
  const payload = { ...JSON.parse(Buffer.from(body, 'base64url').toString()), role: 'staff' }
  return [head, Buffer.from(JSON.stringify(payload)).toString('base64url'), seal].join('.')
})()

const requireAuth: RequestHandler = (req, res, next) => {
  try {
    const token = (req.headers.authorization ?? '').replace('Bearer ', '')
    const p = jwt.verify(token, SECRET, { algorithms: ['HS256'] }) as { sub: string; role: string }
    req.user = { id: p.sub, role: p.role }
  } catch {
    return void res.sendStatus(401)
  }
  next()
}
const requireRole = (role: string): RequestHandler => (req, res, next) => (req.user!.role === role ? next() : void res.sendStatus(403))
const as = (token?: string): RequestInit => ({ headers: token ? { Authorization: `Bearer ${token}` } : {} })
const create = (token?: string, extra = {}): RequestInit => ({
  method: 'POST',
  headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Sân A9', price: 300000, ...extra }),
})

const { pool } = await database(`
  CREATE TABLE bookings (id int PRIMARY KEY, customer_id text NOT NULL);
  INSERT INTO bookings VALUES (7, 'minh'), (8, 'ha');
`)

/** Server KickOff đúng theo luật mà màn 13.5 dạy. */
function kickoff() {
  const app = quietExpress()
  app.use(express.json())
  app.get('/api/bookings/:id', requireAuth, async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM bookings WHERE id = $1 AND (customer_id = $2 OR $3)', [
      Number(req.params.id), req.user!.id, req.user!.role === 'staff',
    ])
    return rows[0] ? void res.json(rows[0]) : void res.sendStatus(404)
  })
  app.post('/api/pitches', requireAuth, requireRole('staff'), (req, res) => void res.status(201).json(req.body))
  return app
}

describe('13.5 mã trạng thái', () => {
  test.each<[string, string, RequestInit]>([
    ['13-05-m1', '/api/bookings/7', as()],
    ['13-05-m2', '/api/bookings/7', as(expired)],
    ['13-05-m3', '/api/bookings/999', as(minh)],
    ['13-05-m4', '/api/bookings/7', as(minh)],
    ['13-05-p1a', '/api/pitches', create(minh)],
    ['13-05-p1b', '/api/bookings/7', as(ha)],
    ['13-05-p1c', '/api/pitches', create(edited)],
    ['13-05-p1d', '/api/bookings/7', as(tung)],
    ['13-05-p1e', '/api/pitches', create()],
    ['13-05-p1f', '/api/pitches', create(ha, { role: 'staff' })],
  ])('%s', async (id, path, request) => {
    const r = await withServer(kickoff(), (send) => send(path, request))
    expect(String(r.status)).toBe(question(id, 'parry').answer)
  })

  test('nhân viên thật thì tạo được sân', async () => {
    expect((await withServer(kickoff(), (send) => send('/api/pitches', create(tung)))).status).toBe(201)
  })
})

describe('13.5 đoạn code trong đề', () => {
  async function mount(code: string[], extra: Record<string, unknown> = {}) {
    const app = quietExpress()
    const router = express.Router()
    app.use(express.json(), router)
    const addPitch = async (name: string, price: number) => ({ name, price })
    const createPitch: RequestHandler = (req, res) => void res.status(201).json(req.body)
    await runCode(code, { router, pool, requireAuth, requireRole, notFound: (res: express.Response) => res.sendStatus(404), addPitch, createPitch, ...extra })
    return app
  }

  test('p2a thiếu chủ sở hữu trong WHERE', async () => {
    const q = question('13-05-p2a', 'spot')
    const go = async (code: string[]) => withServer(await mount(code), async (send) =>
      [(await send('/api/bookings/7', as(ha))).status, (await send('/api/bookings/7', as(minh))).status])
    expect(await go(q.code)).toEqual([200, 200])
    expect(await go(q.fixedCode)).toEqual([404, 200])
  })

  test('p2b 403 cho biết bản ghi có thật', async () => {
    const q = question('13-05-p2b', 'spot')
    const findBooking = async (id: number) => (id === 7 ? { id, customerId: 'minh' } : undefined)
    const go = async (code: string[]) => {
      const app = quietExpress()
      app.get('/:id', requireAuth, async (req, res) => { await runCode(code, { req, res, findBooking, id: Number(req.params.id) }) })
      return withServer(app, async (send) => [(await send('/7', as(ha))).status, (await send('/999', as(ha))).status, (await send('/7', as(minh))).status])
    }
    expect(await go(q.code)).toEqual([403, 404, 200])
    expect(await go(q.fixedCode)).toEqual([404, 404, 200])
  })

  test('p2c sai vai trò mà trả 401', async () => {
    const q = question('13-05-p2c', 'spot')
    const go = async (code: string[]) => {
      const make = (await runCode(code, {}, 'requireRole')) as typeof requireRole
      const app = quietExpress()
      app.post('/', requireAuth, make('staff'), (_req, res) => void res.sendStatus(201))
      return withServer(app, async (send) => [(await send('/', create(minh))).status, (await send('/', create(tung))).status])
    }
    expect(await go(q.code)).toEqual([401, 201])
    expect(await go(q.fixedCode)).toEqual([403, 201])
  })

  test('p2d thiếu requireRole; p2e tin role trong body', async () => {
    const go = async (code: string[], extra = {}) => withServer(await mount(code), async (send) =>
      [(await send('/api/pitches', create(minh, extra))).status, (await send('/api/pitches', create(tung, extra))).status])
    const d = question('13-05-p2d', 'spot')
    expect(await go(d.code)).toEqual([201, 201])
    expect(await go(d.fixedCode)).toEqual([403, 201])
    const e = question('13-05-p2e', 'spot')
    expect(await go(e.code, { role: 'staff' })).toEqual([201, 201])
    expect(await go(e.fixedCode, { role: 'staff' })).toEqual([403, 201])
  })
})
