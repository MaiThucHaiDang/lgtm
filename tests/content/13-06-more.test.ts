import jwt from 'jsonwebtoken'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w13/13-06'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, quietExpress, runCode, withServer } from './helpers'

// Cùng cuốn sổ với đề: 5 và 7 của Minh, 6 của Hà.
const { db, pool } = await database(`
  CREATE TABLE bookings (id int, team text, pitch text, customer_id text, paid boolean);
  INSERT INTO bookings VALUES
    (5, 'Bóng Đêm', 'A1', 'minh', false), (6, 'FC Cỏ', 'B2', 'ha', true), (7, 'Bão Táp', 'B2', 'minh', true);
  CREATE TABLE lockers (id int, customer_id text, item text);
  INSERT INTO lockers VALUES (5, 'minh', 'giày'), (6, 'ha', 'áo'), (7, 'minh', 'bóng');
`)

type Row = Record<string, unknown>
const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === `13-06-${id}`)
  if (q?.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

interface Outcome { status: number; body: unknown; last: Row[]; books: Row[]; lockers: Row[]; value: unknown }

/** Chạy nguyên văn code trong đề như thân một handler, rồi hoàn tác. */
async function run(code: string[], who: string, req: Row = {}, returns?: string): Promise<Outcome> {
  const out = { status: 0, body: undefined as unknown, last: [] as Row[] }
  const res = {
    json: (b: unknown) => void Object.assign(out, { status: 200, body: b }),
    sendStatus: (s: number) => void Object.assign(out, { status: s }),
  }
  const spy = {
    query: async (sql: string, params?: unknown[]) => {
      const r = await pool.query(sql, params)
      out.last = r.rows
      return r
    },
  }
  await db.exec('BEGIN')
  try {
    const lines = code.map((l) => l.replace(/^pool\.query/, 'await pool.query'))
    const value = await runCode(lines, { pool: spy, res, req: { params: {}, body: {}, query: {}, user: { id: who }, ...req } }, returns)
    const books = (await pool.query('SELECT * FROM bookings ORDER BY id')).rows
    const lockers = (await pool.query('SELECT * FROM lockers ORDER BY id')).rows
    return { ...out, books, lockers, value }
  } finally {
    await db.exec('ROLLBACK')
  }
}
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const forge = (id: string, who: string, req: Row = {}, tokens?: string[]) => {
  const q = question(id, 'forge')
  return run(fill(q.template, tokens ?? q.accepts[0]!), who, req)
}
const ids = (rows: unknown) => (rows as Row[]).map((r) => r['id']).sort()
const at = (id: number, more: Row = {}) => ({ params: { id }, ...more })

describe('13.6 lính mới', () => {
  test('m4 UPDATE không khớp chủ: không lỗi, rows rỗng, sổ nguyên', async () => {
    const code = ['await pool.query(`', ...question('m4', 'parry').code!, "`, ['X', 7, req.user.id])"]
    const ha = await run(code, 'ha')
    expect(ha.last).toEqual([])
    expect(ha.books[2]).toMatchObject({ team: 'Bão Táp', customer_id: 'minh' })
    expect((await run(code, 'minh')).last).toHaveLength(1)
  })
  test('m6 chỉ bài test của Hà với đồ thật bắt được cửa xoá quên hỏi chủ', async () => {
    const good = question('p2e', 'spot').fixedCode
    const bad = good.filter((l) => !l.includes('AND customer_id')).map((l) => l.replace(', req.user.id', ''))
    const probe = async (code: string[]) => {
      const seen = async (who: string, id: number) => { const o = await run(code, who, at(id)); return [o.status, o.books.length] }
      return [await seen('ha', 7), await seen('minh', 7), await seen('ha', 999)]
    }
    expect(await probe(good)).toEqual([[404, 3], [204, 2], [404, 3]])
    expect(await probe(bad)).toEqual([[204, 2], [204, 2], [404, 3]])
  })
  test('m7 cửa thiếu customer_id thì Hà chọn trúng booking của Minh', async () => {
    const q = question('m7', 'spot')
    const hits = async (where: string) => (await pool.query(`SELECT * FROM bookings ${where}`, where.includes('$2') ? [7, 'ha'] : [7])).rows.length
    expect([await hits(q.code[1]!), await hits(q.code[3]!), await hits(q.code[5]!)]).toEqual([0, 0, 1])
    expect(await hits(q.fixedCode[5]!)).toBe(0)
  })
})

describe('13.6 câu rèn', () => {
  test('p1a xem', async () => {
    expect((await forge('p1a', 'ha', at(7))).last).toEqual([])
    expect(ids((await forge('p1a', 'ha', at(6))).last)).toEqual([6])
    const told = await forge('p1a', 'ha', at(7, { query: { customerId: 'minh' } }), ['customer_id = $2', 'req.query.customerId'])
    expect(ids(told.last)).toEqual([7])
  })
  test('p1b sửa', async () => {
    const body = { team: 'Mới', customerId: 'minh' }
    expect((await forge('p1b', 'ha', at(7, { body }))).books[2]!['team']).toBe('Bão Táp')
    expect((await forge('p1b', 'minh', at(7, { body }))).books[2]!['team']).toBe('Mới')
    expect((await forge('p1b', 'ha', at(7, { body }), ['$3', 'req.body.customerId'])).books[2]!['team']).toBe('Mới')
    await expect(forge('p1b', 'minh', at(7, { body }), ['$2', 'req.user.id'])).rejects.toThrow()
  })
  test('p1c xoá: cả hai thứ tự', async () => {
    for (const ok of question('p1c', 'forge').accepts) {
      expect((await forge('p1c', 'ha', at(7), ok)).books).toHaveLength(3)
      expect(ids((await forge('p1c', 'minh', at(7), ok)).books)).toEqual([5, 6])
    }
  })
  test('p1d danh sách', async () => {
    expect(ids((await forge('p1d', 'ha')).last)).toEqual([6])
    expect(ids((await forge('p1d', 'minh')).last)).toEqual([5, 7])
  })
  test('p1e đặt mới', async () => {
    const body = { pitch: 'C3', team: 'Gió', customerId: 'minh' }
    const saved = (o: Outcome) => o.books.find((b) => b['pitch'] === 'C3')
    expect(saved(await forge('p1e', 'ha', { body }))).toMatchObject({ team: 'Gió', customer_id: 'ha' })
    expect(saved(await forge('p1e', 'ha', { body }, ['req.body', 'req.body.customerId']))).toMatchObject({ customer_id: 'minh' })
  })
  test('p1f 404', async () => {
    expect((await forge('p1f', 'ha', at(7))).status).toBe(404)
    expect((await forge('p1f', 'ha', at(999))).status).toBe(404)
    expect((await forge('p1f', 'minh', at(7))).body).toMatchObject({ id: 7 })
    expect((await forge('p1f', 'minh', at(7), ['rows[0]', '404'])).status).toBe(404)
  })
  test('p1g ngoặc tròn', async () => {
    expect(ids((await forge('p1g', 'ha')).last)).toEqual([6])
    expect(ids((await forge('p1g', 'minh')).last)).toEqual([5, 7])
    expect(ids((await forge('p1g', 'ha', {}, ["paid OR pitch = 'A1'", 'req.user.id'])).last)).toEqual([5, 6])
    expect((await forge('p1g', 'minh', {}, ["paid AND pitch = 'A1'", 'req.user.id'])).last).toEqual([])
  })
  test('p1h, s3c verify từ chối vòng tự viết, decode thì tin', async () => {
    const q = question('p1h', 'forge')
    const SECRET = 'mot-bi-mat-du-dai-cho-hs256-0123456789'
    const go = async (tokens: string[], token: string) => {
      const req = { body: {} } as Row
      await runCode(fill(q.template, tokens), { jwt, token, SECRET, req })
      return req['user']
    }
    const real = jwt.sign({ sub: 'ha' }, SECRET)
    const [h, , s] = real.split('.')
    const fake = [h, Buffer.from(JSON.stringify({ sub: 'minh' })).toString('base64url'), s].join('.')
    expect(await go(q.accepts[0]!, real)).toEqual({ id: 'ha' })
    await expect(go(q.accepts[0]!, fake)).rejects.toThrow(/signature/)
    expect(await go(['decode', 'payload.sub'], fake)).toEqual({ id: 'minh' })
  })
})

describe('13.6 câu soi', () => {
  const both = async (id: string, who: string, req: Row) => {
    const q = question(id, 'spot')
    return [await run(q.code, who, req), await run(q.fixedCode, who, req)] as const
  }
  test('p2a', async () => {
    const [bad, good] = await both('p2a', 'ha', at(7))
    expect(ids(bad.last)).toEqual([7])
    expect(good.last).toEqual([])
  })
  test('p2b', async () => {
    const req = at(7, { body: { team: 'Phá' } })
    const [bad, good] = await both('p2b', 'ha', req)
    expect([bad.status, bad.books.find((b) => b['id'] === 7)!['team']]).toEqual([200, 'Phá'])
    expect([good.status, good.books.find((b) => b['id'] === 7)!['team']]).toEqual([404, 'Bão Táp'])
    expect((await both('p2b', 'minh', req))[1].status).toBe(200)
  })
  test('p2c', async () => {
    const [bad, good] = await both('p2c', 'ha', at(7, { body: { customerId: 'minh' } }))
    expect([bad.status, bad.books.length]).toEqual([204, 2])
    expect([good.status, good.books.length]).toEqual([404, 3])
  })
  test('p2d', async () => {
    const [bad, good] = await both('p2d', 'ha', at(7))
    expect(ids(bad.body)).toEqual([6, 7])
    expect(good.body).toEqual([])
  })
  test('p2e', async () => {
    const [bad, good] = await both('p2e', 'ha', at(7))
    expect([bad.status, bad.books.length]).toEqual([404, 2])
    expect([good.status, good.books.length]).toEqual([404, 3])
  })
  test('p2f', async () => {
    const [bad, good] = await both('p2f', 'ha', { query: { customerId: 'minh' } })
    expect(ids(bad.body)).toEqual([5, 7])
    expect(ids(good.body)).toEqual([6])
  })
  test('p2g', async () => {
    const [bad, good] = await both('p2g', 'ha', { params: { id: 7, customerId: 'minh' } })
    expect(bad.body).toMatchObject({ id: 7 })
    expect(good.status).toBe(404)
  })
  test('p2h Express thật: res.json(undefined) ra 200 và thân rỗng', async () => {
    const q = question('p2h', 'spot')
    const app = quietExpress()
    const user = { id: 'ha' }
    for (const [path, code] of [['/bad/:id', q.code], ['/good/:id', q.fixedCode]] as const) {
      app.get(path, async (req, res) => { await runCode([...code], { pool, res, req: { params: req.params, user } }) })
    }
    await withServer(app, async (send) => {
      expect(await send('/bad/7')).toMatchObject({ status: 200, text: '' })
      expect((await send('/good/7')).status).toBe(404)
      expect((await send('/good/6')).status).toBe(200)
    })
  })
})

describe('13.6 câu đếm', () => {
  test('p3a, p3b, p3c, p3d, p3f, p3g đúng số đã ghi', async () => {
    for (const [id, returns] of [['p3a', 'opened'], ['p3b', 'opened'], ['p3c', 'rows.length'], ['p3d', 'rows.length'], ['p3f', 'rows.length'], ['p3g', 'rows.length']] as const) {
      const q = question(id, 'trace')
      expect([id, String((await run(q.code!, 'ha', {}, returns)).value)]).toEqual([id, q.answer])
    }
  })
  test('p3e', async () => {
    const q = question('p3e', 'trace')
    const req = at(7, { body: { team: 'X' } })
    expect(String((await run(q.code!, 'ha', req)).status)).toBe(q.answer)
    expect((await run(q.code!, 'minh', req)).status).toBe(200)
  })
})

describe('13.6 phần học', () => {
  test('s5c, s6a câu lắp', async () => {
    expect((await forge('s5c', 'ha', at(7))).last).toEqual([])
    expect(ids((await forge('s5c', 'ha', at(6))).last)).toEqual([6])
    const body = { item: 'mũ', owner: 'minh' }
    const item = (o: Outcome) => o.lockers.find((l) => l['id'] === 7)!['item']
    expect(item(await forge('s6a', 'ha', at(7, { body })))).toBe('bóng')
    expect(item(await forge('s6a', 'minh', at(7, { body })))).toBe('mũ')
    expect(item(await forge('s6a', 'ha', at(7, { body }), ['$3', 'req.body.owner']))).toBe('mũ')
  })
  test('s5d, s6b câu soi', async () => {
    const told = question('s5d', 'spot')
    const req = at(7, { body: { customerId: 'minh' } })
    expect(ids((await run(told.code, 'ha', req)).body)).toEqual([7])
    expect((await run(told.fixedCode, 'ha', req)).body).toEqual([])
    const wipe = question('s6b', 'spot')
    expect((await run(wipe.code, 'ha', at(7))).lockers).toHaveLength(2)
    expect((await run(wipe.fixedCode, 'ha', at(7))).lockers).toHaveLength(3)
  })
  test('s5e, s6c, s6e câu đếm; s2c số 5 của Hà không có', async () => {
    for (const [id, returns] of [['s5e', 'rows.length'], ['s6c', 'dem'], ['s6e', 'rows.length']] as const) {
      const q = question(id, 'trace')
      expect([id, String((await run(q.code!, 'ha', {}, returns)).value)]).toEqual([id, q.answer])
    }
    expect((await pool.query('SELECT * FROM lockers WHERE id = 5 AND customer_id = $1', ['ha'])).rows).toEqual([])
  })
  test('s5f rows rỗng thì 404', async () => {
    expect((await run(['const rows = [];', ...question('s5f', 'parry').code!], 'ha')).status).toBe(404)
  })
  test('s6f nghe 404 mà tủ đã mất', async () => {
    const o = await run(question('s6f', 'parry').code!, 'ha')
    expect([o.status, ids(o.lockers)]).toEqual([404, [5, 6]])
  })
  test('trang truyện: VIP của ai cũng lọt khi thiếu ngoặc', async () => {
    const count = async (rest: string) => (await pool.query(`SELECT * FROM (SELECT *, id = 5 AS vip FROM bookings) b WHERE customer_id = 'ha' AND ${rest}`)).rows.map((r) => r['id'])
    expect(await count('(paid OR vip)')).toEqual([6])
    expect((await count('paid OR vip')).sort()).toEqual([5, 6])
  })
})
