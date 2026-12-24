import { randomBytes, scrypt as scryptCb, scryptSync, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { RequestHandler } from 'express'
import express from 'express'
import jwt from 'jsonwebtoken'
import { beforeEach, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w15/15-06'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, isJson, notFound, onError, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `15-06-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}
const printed = async (code: string[], scope: Record<string, unknown> = {}) => {
  const out: string[] = []
  await runCode(code, { ...scope, console: { log: (x: unknown) => void out.push(String(x)) } })
  return out.join(', ')
}
const { db, pool } = await database('CREATE TABLE bookings (id int, customer_id text); CREATE TABLE pitches (name text)')
const names = async () => (await pool.query('SELECT * FROM pitches')).rows.length
beforeEach(() => db.exec('TRUNCATE bookings; TRUNCATE pitches'))

describe('15.6 vòng hai: bỏ dòng này thì sao', () => {
  test('p2a: quên release thì người thứ ba chờ mãi; có release thì không', async () => {
    const third = async (code: string[]) => {
      // Quầy có hai kết nối; hết thì người tới sau xếp hàng, như pool của pg.
      const waiting: ((c: unknown) => void)[] = []
      const free: unknown[] = []
      const back = (c: unknown) => { const next = waiting.shift(); if (next) next(c); else free.push(c) }
      const make = () => { const c = { query: async () => {}, release: () => back(c) }; return c }
      free.push(make(), make())
      const lend = { connect: async () => free.pop() ?? new Promise((r) => waiting.push(r)) }
      const go = () => new Promise((done) => void runCode(code, { pool: lend, addBooking: '', res: { sendStatus: done } }))
      const seen = [await go(), await go()]
      return [...seen, await Promise.race([go(), new Promise((r) => setTimeout(r, 40, 'chờ mãi'))])]
    }
    const { code } = q('p2a', 'trace')
    expect(await third(code!)).toEqual([201, 201, 'chờ mãi'])
    expect(await third(code!.map((l) => l.replace('// đã bỏ: ', '')))).toEqual([201, 201, 201])
  })
  test('p2b: thiếu await thì r.rows là undefined', async () => {
    const { code, answer } = q('p2b', 'trace')
    expect(await printed(code!, { pool })).toBe(answer)
    const out: unknown[] = []
    await runCode([code![0]!.replace('= ', '= await '), code![1]!], { pool, console: { log: (x: unknown) => void out.push(x) } })
    expect(out).toEqual([[{ n: 1 }]])
  })
  test('p2c, s5e: ROLLBACK bỏ hết từ BEGIN, COMMIT thì giữ', async () => {
    await db.exec('DROP TABLE bookings; CREATE TABLE bookings (id int)')
    const c = q('p2c', 'trace')
    const count = async () => String((await pool.query('SELECT * FROM bookings')).rows.length)
    await db.exec(c.code!.join('\n'))
    expect(await count()).toBe(c.answer)
    await db.exec(c.code!.join('\n').replace('ROLLBACK', 'COMMIT'))
    expect(await count()).toBe('2')
    await db.exec('DELETE FROM bookings')
    await db.exec(q('s5e', 'trace').code!.join('\n'))
    expect(await count()).toBe(q('s5e', 'trace').answer)
    await db.exec('DROP TABLE bookings; CREATE TABLE bookings (id int, customer_id text)')
  })
  test('p2d: bỏ điều kiện chủ thì Hà xem được booking của Minh', async () => {
    await db.exec("INSERT INTO bookings VALUES (7, 'minh')")
    let got: unknown
    const res = { sendStatus: (n: number) => { got = n }, json: () => { got = 200 } }
    await runCode(q('p2d', 'trace').code!, { pool, res })
    expect(String(got)).toBe(q('p2d', 'trace').answer)
    expect((await pool.query('SELECT * FROM bookings WHERE id=$1 AND customer_id=$2', [7, 'ha'])).rows).toEqual([])
  })
  test('p2e, s6b: không dọn thì mỗi lần chạy lại dày thêm', async () => {
    for (const [id, times] of [['p2e', 2], ['s6b', 3]] as const) {
      const { code, answer } = q(id, 'trace')
      const full = code!.join('\n').replace('-- đã bỏ: ', '')
      for (let i = 0; i < times; i++) await db.exec(full)
      const clean = await names()
      await db.exec('DELETE FROM pitches')
      for (let i = 0; i < times; i++) await db.exec(code!.join('\n'))
      expect([String(await names()), clean]).toEqual([answer, Number(answer) / times])
      await db.exec('DELETE FROM pitches')
    }
  })
  test('p2f: chép thẳng chữ vào lệnh thì ra cả 3 sân, $1 thì 0', async () => {
    await db.exec("INSERT INTO pitches VALUES ('A1'), ('A2'), ('B1')")
    const { code, answer } = q('p2f', 'trace')
    const sql = (await runCode(code!, {}, 'sql')) as string
    expect(String((await pool.query(sql)).rows.length)).toBe(answer)
    expect((await pool.query('SELECT * FROM pitches WHERE name = $1', ["x' OR '1'='1"])).rows).toEqual([])
  })
  test.each(['p2g', 'p2h', 's6c'])('%s: in đúng đáp án', async (id) => {
    expect(await printed(q(id, 'trace').code!, { Buffer })).toBe(q(id, 'trace').answer)
  })
})

describe('15.6 vòng một: từng dòng, còn và mất', () => {
  const JSON_POST: RequestInit = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"pitch":1,"price":1}' }
  test('p1a, s5a: thiếu express.json thì POST thành 500, GET vẫn 200', async () => {
    const codes = (json: boolean) => {
      const app = quietExpress()
      if (json) app.use(express.json())
      app.get('/pitches', (_q, r) => void r.json([]))
      app.post('/bookings', (req, r) => void r.status(201).json({ pitch: req.body.pitch }))
      app.use(notFound, onError)
      return withServer(app, async (send) => [(await send('/bookings', JSON_POST)).status, (await send('/pitches')).status, (await send('/la', JSON_POST)).status])
    }
    expect(await codes(true)).toEqual([201, 200, 404])
    expect(await codes(false)).toEqual([500, 200, 404])
  })
  test('p1b, s6f: có lưới thì 500 JSON, không lưới thì HTML', async () => {
    const boom = (net: boolean) => {
      const app = quietExpress()
      app.get('/no', () => { throw new Error('bí mật trong nhà') })
      if (net) app.use(onError)
      return withServer(app, (send) => send('/no'))
    }
    const [a, b] = [await boom(true), await boom(false)]
    expect([a.status, isJson(a), a.text.includes('bí mật')]).toEqual([500, true, false])
    expect([b.status, isJson(b)]).toEqual([500, false])
  })
  test('p1c, s5d, s6d: thiếu return thì vẫn 401 mà sân mất; bỏ gác thì 200', async () => {
    const strict: RequestHandler = (req, res, next) => { if (!req.headers.authorization) return void res.status(401).end(); next() }
    const leaky: RequestHandler = (req, res, next) => { if (!req.headers.authorization) res.status(401).end(); next() }
    const run = (guard: RequestHandler[], token = false) => {
      const pitches = new Set(['7'])
      const app = quietExpress()
      app.delete('/pitches/:id', ...guard, (req, res) => { pitches.delete(String(req.params.id)); if (!res.headersSent) res.json({ ok: true }) })
      return withServer(app, async (send) => [(await send('/pitches/7', { method: 'DELETE', headers: token ? { Authorization: 'x' } : {} })).status, pitches.size])
    }
    expect(await run([strict])).toEqual([401, 1])
    expect(await run([leaky])).toEqual([401, 0])
    expect(await run([])).toEqual([200, 0])
    expect(await run([strict], true)).toEqual([200, 0])
  })
  test('p1d: thiếu JWT_SECRET thì dừng', async () => {
    const { line } = q('p1d', 'oral')
    await expect(runCode([line], { process: { env: {} } })).rejects.toThrow('Thiếu JWT_SECRET')
    await runCode([line], { process: { env: { JWT_SECRET: 'x' } } })
  })
  test('p1e, s6a: tổng tiền theo giá trong sổ', async () => {
    const scope = { pitch: { price: 190000 }, hours: 2, req: { body: { price: 1 } } }
    for (const id of ['p1e', 's6a']) expect(await runCode([q(id, 'oral').line], scope, 'total')).toBe(380000)
  })
  test('p1f: bản Sync ra cùng hash, nhưng chặn hẹn giờ; bản await thì không', async () => {
    const salt = randomBytes(16)
    const scrypt = promisify(scryptCb)
    const hash = await runCode([q('p1f', 'oral').line], { scrypt, password: 'mk', salt }, 'hash')
    expect(scryptSync('mk', salt, 64).equals(hash as Buffer)).toBe(true)
    let ticks = 0
    const timer = setInterval(() => ticks++, 1)
    for (let i = 0; i < 3; i++) scryptSync('mk', salt, 64)
    expect(ticks).toBe(0)
    for (let i = 0; i < 3; i++) await scrypt('mk', salt, 64)
    clearInterval(timer)
    expect(ticks).toBeGreaterThan(0)
  })
})

describe('15.6 vòng cuối', () => {
  const SECRET = 'k'.repeat(64)
  const verify = async (token: string, line = q('p3a', 'oral').line) => {
    try { return await runCode([], { jwt, token, SECRET }, line) ? 200 : 401 } catch { return 401 }
  }
  test('p3a: có algorithms thì HS512 bị từ chối, bỏ đi thì lọt', async () => {
    const odd = jwt.sign({ sub: 'minh' }, SECRET, { algorithm: 'HS512' })
    const none = jwt.sign({ sub: 'minh' }, '', { algorithm: 'none' })
    expect([await verify(odd), await verify(none), await verify(jwt.sign({ sub: 'minh' }, SECRET))]).toEqual([401, 401, 200])
    expect(await verify(odd, 'jwt.verify(token, SECRET)')).toBe(200)
  })
  test('p3b: hạn đúng một ngày, quá hạn thì 401', async () => {
    const token = (await runCode([], { jwt, SECRET, sub: 'minh', role: 'customer' }, q('p3b', 'oral').line)) as string
    const p = jwt.decode(token) as jwt.JwtPayload
    expect([p.exp! - p.iat!, await verify(token)]).toEqual([86400, 200])
    expect(await verify(jwt.sign({ sub: 'minh', exp: 1 }, SECRET))).toBe(401)
  })
  test('p3c: dài khác nhau không nổ, sai byte cuối là false', async () => {
    const same = (a: string, b: string) => runCode([], { timingSafeEqual, a: Buffer.from(a), b: Buffer.from(b) }, q('p3c', 'oral').line)
    expect([await same('abcd', 'abcd'), await same('abcd', 'abce'), await same('ab', 'abcd')]).toEqual([true, false, false])
    expect(() => timingSafeEqual(Buffer.from('ab'), Buffer.from('abcd'))).toThrow()
  })
  test('p3d: ghi cứng thì không tự phong được, giá trị mặc định thì được', async () => {
    const req = { body: { role: 'staff' } }
    expect(await runCode([q('p3d', 'oral').line], { req }, 'role')).toBe('customer')
    expect(await runCode(["const { role = 'customer' } = req.body"], { req }, 'role')).toBe('staff')
  })
  test('p3f: tiền lệch 409, đúng tiền đi tiếp', async () => {
    const pay = async (amount: string) => {
      let code: unknown = 200
      await runCode([q('p3f', 'oral').line], { amount, b: { deposit: 57000 }, res: { sendStatus: (n: number) => { code = n } } })
      return code
    }
    expect([await pay('1000'), await pay('57000')]).toEqual([409, 200])
  })
  test('p3g: email lạ và mật khẩu sai nhận câu trả lời y hệt', async () => {
    const { line } = q('p3g', 'oral')
    const app = quietExpress()
    app.use(express.json())
    app.post('/login', (req, res) => void (req.body.email === 'minh' && req.body.password === 'dung' ? res.json({ ok: true }) : runCode([line], { res })))
    await withServer(app, async (send) => {
      const go = (email: string, password: string) => send('/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
      const [a, b] = [await go('la', 'dung'), await go('minh', 'sai')]
      expect(a).toEqual(b)
      expect([a.status, (await go('minh', 'dung')).status]).toEqual([401, 200])
    })
  })
})
