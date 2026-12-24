import jwt from 'jsonwebtoken'
import type { NextFunction, Request, Response } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w16/16-02'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, onError, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `16-02-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}

const SECRET = 'khoa-test-du-dai-cho-hs256-0123456789'
const card = (sub: string, role: string, expiresIn = 3600) => jwt.sign({ sub, role }, SECRET, { expiresIn })
const readPass = (t: string) => {
  try {
    return jwt.verify(t, SECRET, { algorithms: ['HS256'] })
  } catch {
    return null
  }
}
const { db, pool } = await database('CREATE TABLE users (id text PRIMARY KEY, role text, active boolean DEFAULT true)')
let asked = 0
const findById = async (id: string) => {
  asked++
  return (await pool.query('SELECT id, role, active FROM users WHERE id = $1', [id])).rows[0]
}
const drop = (id: string) => pool.query('DELETE FROM users WHERE id = $1', [id])
const setRole = (id: string, role: string) => pool.query('UPDATE users SET role = $2 WHERE id = $1', [id, role])

type Call = (t: string, path?: '/look' | '/pitches', body?: object) => Promise<number>
/** Express thật, lính gác là đúng đoạn code trong đề. Sổ có Tùng (staff), Hà và Minh (customer), sếp (staff). */
async function gate<T>(code: string[], run: (call: Call) => Promise<T>) {
  await db.exec("TRUNCATE users; INSERT INTO users VALUES ('tung','staff'),('ha','customer'),('minh','customer'),('sep','staff')")
  asked = 0
  const app = quietExpress()
  const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
    const t = (req.headers.authorization ?? '').slice(7)
    await runCode(code, { req: Object.assign(req, { body: JSON.parse(String(req.headers['x-body'] ?? '{}')) }), res, next, t, readPass, findById })
  }
  app.get('/look', requireAuth, (_req, res) => void res.sendStatus(200))
  app.post('/pitches', requireAuth, (req, res) => void res.sendStatus((req as Request & { user: { role: string } }).user.role === 'staff' ? 201 : 403))
  app.use(onError)
  return withServer(app, (send) => run(async (t, path = '/look', body = {}) =>
    (await send(path, { method: path === '/look' ? 'GET' : 'POST', headers: { authorization: `Bearer ${t}`, 'x-body': JSON.stringify(body) } })).status))
}
const GUARD = q('p1a', 'trace').code!
const TRUST = q('p1b', 'trace').code!
const LAZY = q('p1d', 'trace').code!

const leave = (code: string[]) => gate(code, async (call) => {
  const t = card('tung', 'staff')
  const first = await call(t)
  await drop('tung')
  return [first, await call(t)]
})
const demote = (code: string[]) => gate(code, async (call) => {
  const t = card('tung', 'staff')
  await setRole('tung', 'customer')
  return call(t, '/pitches')
})

describe('16.2 thẻ cũ gõ cửa', () => {
  test('p1a, p1b, m1, m2, m4, s5e, p3a, p3f: có tra sổ thì 401, không tra thì 200', async () => {
    expect((await leave(GUARD)).join(', ')).toBe(q('p1a', 'trace').answer)
    expect((await leave(TRUST)).join(', ')).toBe(q('p1b', 'trace').answer)
    // Thẻ vẫn qua được verify: thứ chặn lại là cuốn sổ.
    expect(readPass(card('tung', 'staff'))).toMatchObject({ sub: 'tung' })
    expect(await leave(q('s5e', 'spot').code)).toEqual([200, 200])
    expect(await leave(q('s5e', 'spot').fixedCode)).toEqual([200, 401])
  })
  test('p1c, p1d, p1e, m5, p2a, p3c: vai trong sổ hay vai trên thẻ', async () => {
    expect(String(await demote(GUARD))).toBe(q('p1c', 'trace').answer)
    expect(String(await demote(LAZY))).toBe(q('p1d', 'trace').answer)
    expect(await demote(q('p2a', 'spot').fixedCode)).toBe(403)
    const up = (code: string[]) => gate(code, async (call) => {
      const t = card('ha', 'customer')
      await setRole('ha', 'staff')
      return call(t, '/pitches')
    })
    expect(String(await up(GUARD))).toBe(q('p1e', 'trace').answer)
    expect(await up(TRUST)).toBe(403)
  })
  test('p1f, p1g, m6, p3b, s4a: đếm câu SQL của lính gác', async () => {
    await gate(GUARD, async (call) => {
      for (let i = 0; i < 3; i++) await call(card('minh', 'customer'))
      expect(asked).toBe(3)
      asked = 0
      expect(`${await call(card('minh', 'customer', -10))}, ${asked} câu`).toBe(q('p1g', 'trace').answer)
    })
    const out: unknown[] = []
    await runCode(q('p1f', 'trace').code!, { console: { log: (x: unknown) => void out.push(x) } })
    expect(out.join()).toBe(q('p1f', 'trace').answer)
  })
  test('p1h, s6e, p3e: bản chép của người còn trong sổ vẫn qua, thẻ tự ký thì không', () => gate(GUARD, async (call) => {
    expect(String(await call(card('minh', 'customer')))).toBe(q('p1h', 'trace').answer)
    expect(await call(jwt.sign({ sub: 'sep', role: 'staff' }, 'khoa-cua-ke-gian-khong-dung-0123456789'))).toBe(401)
  }))
})

describe('16.2 các dòng sai', () => {
  test('p2c, p2d: thiếu !user thì 500, sai số thì 404', async () => {
    expect(await leave(q('p2c', 'spot').code)).toEqual([200, 500])
    expect(await leave(q('p2d', 'spot').code)).toEqual([200, 404])
    expect(await leave(q('p2d', 'spot').fixedCode)).toEqual([200, 401])
  })
  test('p2e, p3g, s4c: sổ nháp nhớ dai', async () => {
    const go = async (code: string[]) => {
      await db.exec("TRUNCATE users; INSERT INTO users VALUES ('tung','staff')")
      const who = (await runCode(code, { findById }, 'who')) as (id: string) => Promise<unknown>
      await who('tung')
      await drop('tung')
      return Boolean(await who('tung'))
    }
    expect(await go(q('p2e', 'spot').code)).toBe(true)
    expect(await go(q('p2e', 'spot').fixedCode)).toBe(false)
  })
  test('p2f: tự khai tên sếp', async () => {
    const claim = (code: string[]) => gate(code, (call) => call(card('ha', 'customer'), '/pitches', { userId: 'sep' }))
    expect(await claim(q('p2f', 'spot').code)).toBe(201)
    expect(await claim(q('p2f', 'spot').fixedCode)).toBe(403)
  })
  test('p2g: active = false', async () => {
    const off = (code: string[]) => gate(code, async (call) => {
      await db.exec("UPDATE users SET active = false WHERE id = 'tung'")
      return [await call(card('tung', 'staff')), await call(card('minh', 'customer')), await call(card('khong-co', 'staff'))]
    })
    expect(await off(q('p2g', 'spot').code)).toEqual([200, 200, 401])
    expect(await off(q('p2g', 'spot').fixedCode)).toEqual([401, 200, 401])
  })
  test('p2h: quên await', async () => {
    expect(await leave(q('p2h', 'spot').code)).toEqual([200, 200])
    expect(await leave(q('p2h', 'spot').fixedCode)).toEqual([200, 401])
  })
  test('m3, s5c, s6a, s6f: in ra đúng như đáp án', async () => {
    await db.exec('TRUNCATE users')
    for (const id of ['m3', 's5c', 's6a', 's6f']) {
      const out: unknown[] = []
      await runCode(q(id, 'trace').code!, { findById, console: { log: (x: unknown) => void out.push(x) } })
      expect(out.join(' rồi '), id).toBe(q(id, 'trace').answer)
    }
  })
  test('s6b: đọc role của không ai cả', async () => {
    const run = async (code: string[]) => {
      const sent: number[] = []
      await runCode(code, { p: { sub: 'x' }, req: {}, findById: async () => undefined, res: { sendStatus: (n: number) => void sent.push(n) } })
      return sent
    }
    await expect(run(q('s6b', 'spot').code)).rejects.toThrow(TypeError)
    expect(await run(q('s6b', 'spot').fixedCode)).toEqual([401])
  })
})
