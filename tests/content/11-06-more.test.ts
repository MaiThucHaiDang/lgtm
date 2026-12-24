import { beforeEach, describe, expect, test } from 'vitest'
import { database, question, runCode } from './helpers'

const { db } = await database(`
  CREATE TABLE wallets (owner text, coins int);
  CREATE TABLE bookings (id int, team text);
  CREATE TABLE events (what text);
  CREATE TABLE pitches (id int, name text);
  CREATE TABLE teams (name text);
  INSERT INTO pitches VALUES (1, 'Sân Cỏ');
`)
beforeEach(async () => {
  await db.exec(`TRUNCATE wallets, bookings, events, teams; INSERT INTO wallets VALUES ('minh', 20), ('ha', 0)`)
})

/**
 * PGlite chỉ có một kết nối, nên mỗi client giả giữ riêng các lệnh từ sau BEGIN. Muốn chạy một lệnh trong
 * transaction thì chạy lại cả dãy trên PostgreSQL thật; chỉ COMMIT mới để lại dấu vết cho kết nối khác thấy.
 */
class Pool {
  free: number
  waiting: (() => void)[] = []
  constructor(readonly max = 10) { this.free = max }

  async connect() {
    if (this.free === 0) await new Promise<void>((r) => this.waiting.push(r))
    else this.free--
    let draft: [string, unknown[] | undefined][] | null = null
    let released = false
    return {
      query: async (sql: string, params?: unknown[]) => {
        if (released) throw new Error('client đã trả rồi')
        if (sql === 'BEGIN') { draft = []; return { rows: [] } }
        if (sql === 'ROLLBACK') { draft = null; return { rows: [] } }
        if (!draft) return db.query<Record<string, unknown>>(sql, params)
        const commit = sql === 'COMMIT'
        if (!commit) draft.push([sql, params])
        await db.exec('BEGIN')
        try {
          let last: { rows: Record<string, unknown>[] } = { rows: [] }
          let failed: unknown
          for (const [s, p] of draft) {
            try { last = await db.query<Record<string, unknown>>(s, p) } catch (e) { failed = e }
          }
          if (commit) { await db.exec('COMMIT'); draft = null; return { rows: [] } }
          if (failed) throw failed
          return last
        } finally {
          await db.exec('ROLLBACK')
        }
      },
      release: () => {
        if (released) throw new Error('trả hai lần')
        released = true
        const next = this.waiting.shift()
        if (next) next()
        else this.free++
      },
    }
  }

  async query(sql: string, params?: unknown[]) {
    const client = await this.connect()
    try { return await client.query(sql, params) } finally { client.release() }
  }
}

const SQL = {
  minus: `UPDATE wallets SET coins = coins - 5 WHERE owner = 'minh' RETURNING coins`,
  plus: `UPDATE wallets SET coins = coins + 5 WHERE owner = 'ha'`,
  broken: 'INSERT INTO no_such_table VALUES (1)',
  addBooking: `INSERT INTO bookings VALUES (1, 'FC Cỏ')`,
  addEvent: `INSERT INTO events VALUES ('đặt sân')`,
  addTeam: `INSERT INTO teams VALUES ('Bão')`,
  addPitch: 'SELECT 1',
  findPitch: 'SELECT * FROM pitches WHERE id = $1',
}
const response = () => {
  const sent: unknown[] = []
  return { sent, res: { sendStatus: (n: number) => { sent.push(n); return n }, json: (x: unknown) => { sent.push(x) } } }
}
type Scope = Record<string, unknown>

/** Một request chạy nguyên văn code trong đề. hang = quá lâu không xong. */
async function request(pool: Pool, code: string[], scope: Scope = {}) {
  const { sent, res } = response()
  const own = code.some((l) => l.includes('const client')) || !code.some((l) => l.includes('client.'))
  const client = own ? undefined : await pool.connect()
  const all = { pool, ...SQL, res, id: 999, notFound: () => res.sendStatus(404), ...(own ? {} : { client }), ...scope }
  const run = runCode(code, all).then(() => 'xong', (e: Error) => e.message)
  const end = await Promise.race([run, new Promise<string>((r) => setTimeout(() => r('hang'), 400))])
  return { end, sent }
}
const coins = async () => Object.fromEntries((await db.query<{ owner: string; coins: number }>('SELECT * FROM wallets')).rows.map((r) => [r.owner, r.coins]))
const count = async (table: string) => (await db.query(`SELECT * FROM ${table}`)).rows.length
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const forge = (id: string, tokens?: string[]) => {
  const q = question(id, 'forge')
  return fill(q.template, tokens ?? q.accepts[0]!)
}
const boom = { minus: SQL.broken, addTeam: SQL.broken }

describe('PostgreSQL thật', () => {
  test('một lệnh hỏng: lệnh sau bị từ chối, COMMIT thành ROLLBACK', async () => {
    await db.exec('BEGIN')
    await db.query(SQL.minus)
    await expect(db.query(SQL.broken)).rejects.toThrow()
    await expect(db.query(SQL.plus)).rejects.toThrow(/aborted/)
    await db.exec('COMMIT')
    expect(await coins()).toEqual({ minh: 20, ha: 0 })
  })
})

describe('11.6 rèn', () => {
  test.each(['11-06-p1a', '11-06-s5d'])('%s ghi cả hai, còn ROLLBACK thì không', async (id) => {
    const pool = new Pool()
    await request(pool, forge(id))
    expect(await coins()).toEqual({ minh: 15, ha: 5 })
    const tokens = question(id, 'forge').accepts[0]!.map((t) => (t === 'COMMIT' ? 'ROLLBACK' : t))
    await request(pool, forge(id, tokens))
    expect(await coins()).toEqual({ minh: 15, ha: 5 })
  })
  test.each([['11-06-p1b', ['catch', 'release']], ['11-06-s6b', ['connect', 'catch']]])('%s trả cả lúc êm lẫn lúc lỗi, catch thì không', async (id, wrong) => {
    const pool = new Pool()
    expect((await request(pool, forge(id))).end).toBe('xong')
    expect((await request(pool, forge(id), boom)).end).toMatch(/no_such_table/)
    expect(pool.free).toBe(10)
    await request(pool, forge(id, wrong))
    expect(pool.free).toBe(9)
  })
  test('p1c và m8 bản sửa: 12 lần vẫn đủ mười; bản sai của m8 treo', async () => {
    const pool = new Pool()
    for (let i = 0; i < 12; i++) expect((await request(pool, forge('11-06-p1c'))).end).toBe('xong')
    const m8 = question('11-06-m8', 'spot')
    for (let i = 0; i < 12; i++) expect((await request(pool, m8.fixedCode)).end).toBe('xong')
    expect(pool.free).toBe(10)
    for (let i = 0; i < 10; i++) expect((await request(pool, m8.code)).end).toBe('xong')
    expect((await request(pool, m8.code)).end).toBe('hang')
  })
  test('p1d êm thì ghi, hỏng thì sổ y như cũ và lỗi được báo tiếp', async () => {
    const pool = new Pool()
    expect((await request(pool, forge('11-06-p1d'), { plus: SQL.broken })).end).toMatch(/no_such_table/)
    expect(await coins()).toEqual({ minh: 20, ha: 0 })
    expect((await request(pool, forge('11-06-p1d'))).end).toBe('xong')
    expect(await coins()).toEqual({ minh: 15, ha: 5 })
  })
  test('p1e booking hỏng thì mốc lịch cũng không có, pool.query thì còn sót', async () => {
    const late = (code: string[]) => code.map((l) => l.replace('COMMIT', 'ROLLBACK'))
    await request(new Pool(), late(forge('11-06-p1e')))
    expect(await count('events')).toBe(0)
    await request(new Pool(), late(forge('11-06-p1e', ['pool.query'])))
    expect([await count('events'), await count('bookings')]).toEqual([1, 0])
    await request(new Pool(), forge('11-06-p1e'))
    expect([await count('events'), await count('bookings')]).toEqual([2, 1])
  })
  test('p1f về sớm vẫn trả, catch thì không', async () => {
    const pool = new Pool()
    const code = (t?: string[]) => ['const client = await pool.connect();', ...forge('11-06-p1f', t)]
    expect((await request(pool, code())).sent).toEqual([404])
    expect((await request(pool, code(), { id: 1 })).sent).toEqual([{ id: 1, name: 'Sân Cỏ' }])
    expect(pool.free).toBe(10)
    await request(pool, code(['try', 'return', 'catch']))
    expect(pool.free).toBe(9)
  })
  test('p1g êm 201 và có trong sổ, hỏng 500 và sổ trống', async () => {
    const pool = new Pool()
    const code = ['const client = await pool.connect();', 'try {', "  await client.query('BEGIN');", '  await client.query(addBooking);', ...forge('11-06-p1g')]
    expect((await request(pool, code, { addEvent: SQL.broken })).sent).toEqual([500])
    expect(await count('bookings')).toBe(0)
    expect((await request(pool, code)).sent).toEqual([201])
    expect([await count('bookings'), await count('events'), pool.free]).toEqual([1, 1, 10])
  })
  test('p1h thiếu xu: 400, không ai đổi gì', async () => {
    await db.exec(`UPDATE wallets SET coins = 3 WHERE owner = 'minh'`)
    expect((await request(new Pool(), forge('11-06-p1h'))).sent).toEqual([400])
    expect(await coins()).toEqual({ minh: 3, ha: 0 })
    // await thay cho return: đi tiếp và cộng xu cho Hà
    await request(new Pool(), forge('11-06-p1h', ['ROLLBACK', 'await']))
    expect((await coins())['ha']).toBe(5)
    await db.exec(`UPDATE wallets SET coins = 20 WHERE owner = 'minh'`)
    await request(new Pool(), forge('11-06-p1h'))
    expect((await coins())['minh']).toBe(15)
  })
})

describe('11.6 đoán kết quả', () => {
  test.each(['11-06-p2a', '11-06-p2b', '11-06-p2f', '11-06-p2g'])('%s', async (id) => {
    const q = question(id, 'trace')
    await request(new Pool(), q.code!)
    const c = await coins()
    expect([`${c['minh']} xu`, `Minh ${c['minh']}, Hà ${c['ha']}`]).toContain(q.answer)
  })
  test.each([['11-06-p2c', 3], ['11-06-p2d', 4], ['11-06-s6d', 2]] as const)('%s: %d request 404', async (id, n) => {
    const pool = new Pool()
    const q = question(id, 'trace')
    for (let i = 0; i < n; i++) expect((await request(pool, q.code!)).sent).toEqual([404])
    expect(String(pool.free)).toBe(q.answer)
  })
  test('p2e, m3, m5, m7: mười lần 404 là treo, lần thứ mười một chờ mãi; pool to hơn cũng cạn', async () => {
    const leak = question('11-06-p2c', 'trace').code!
    for (const max of [10, 100]) {
      const pool = new Pool(max)
      for (let i = 0; i < max; i++) expect((await request(pool, leak)).sent).toEqual([404])
      expect(await request(pool, question('11-06-p2e', 'trace').code!)).toEqual({ end: 'hang', sent: [] })
      expect(pool.waiting).toHaveLength(1)
    }
    // 12 mã có thật thì không lộ ra lỗi
    const fine = new Pool()
    for (let i = 0; i < 12; i++) expect((await request(fine, leak, { id: 1 })).end).toBe('xong')
  })
  test.each(['11-06-p2h', '11-06-s5e'])('%s in ra', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (s: string) => out.push(s) } })
    expect(out).toEqual(q.reveal)
    expect(out.join(', ')).toBe(q.answer)
  })
  test('s6c chỉ còn mốc lịch', async () => {
    await request(new Pool(), question('11-06-s6c', 'trace').code!)
    expect([await count('bookings'), await count('events')]).toEqual([0, 1])
  })
})

describe('11.6 tìm dòng', () => {
  const req = { user: { role: 'customer' }, body: {} }
  /** Số client bị mất sau một request. */
  const lost = async (code: string[], scope: Scope = {}) => {
    const pool = new Pool()
    const r = await request(pool, code, scope)
    return { lost: 10 - pool.free, ...r }
  }
  test.each([
    ['11-06-m4', boom], ['11-06-p3a', { req }], ['11-06-p3b', {}], ['11-06-s6a', { req }],
  ] as [string, Scope][])('%s mất một client, bản sửa thì không', async (id, scope) => {
    const q = question(id, 'spot')
    expect((await lost(q.code, scope)).lost).toBe(1)
    expect((await lost(q.fixedCode, scope)).lost).toBe(0)
    expect((await lost(q.fixedCode, { req: { user: { role: 'staff' }, body: { team: 'x' } } })).lost).toBe(0)
  })
  test('p3c mốc lịch sót lại khi hỏng, bản sửa thì sạch', async () => {
    const q = question('11-06-p3c', 'spot')
    await request(new Pool(), q.code, { minus: SQL.broken })
    expect([await count('bookings'), await count('events')]).toEqual([0, 1])
    await db.exec('TRUNCATE events')
    await request(new Pool(), q.fixedCode, { minus: SQL.broken })
    expect(await count('events')).toBe(0)
  })
  test('p3d chốt sau khi trả thì không được ghi', async () => {
    const q = question('11-06-p3d', 'spot')
    expect((await lost(q.code)).end).toMatch(/đã trả/)
    expect(await coins()).toEqual({ minh: 20, ha: 0 })
    expect((await lost(q.fixedCode)).end).toBe('xong')
    expect(await coins()).toEqual({ minh: 15, ha: 5 })
  })
  test('p3e client is not defined, bản sửa thì trả đủ', async () => {
    const q = question('11-06-p3e', 'spot')
    expect(await lost(q.code)).toMatchObject({ lost: 1, end: 'client is not defined' })
    expect(await lost(q.fixedCode)).toMatchObject({ lost: 0, end: 'xong' })
  })
  test('p3f và s6f chốt nửa việc khi gửi mail hỏng', async () => {
    const mail = { ha: 'ha', sendMail: async () => { throw new Error('mail') } }
    const f = question('11-06-p3f', 'spot')
    await request(new Pool(), f.fixedCode, mail)
    expect(await coins()).toEqual({ minh: 20, ha: 0 })
    await request(new Pool(), f.code, mail)
    expect(await coins()).toEqual({ minh: 15, ha: 0 })
    const s = question('11-06-s6f', 'spot')
    await request(new Pool(), s.fixedCode, mail)
    expect(await count('bookings')).toBe(0)
    await request(new Pool(), s.code, mail)
    expect(await count('bookings')).toBe(1)
  })
  test('p3g 9 đội êm, 12 đội treo, bản sửa thì 12 đội cũng êm', async () => {
    const q = question('11-06-p3g', 'spot')
    const teams = (n: number) => ({ teams: Array.from({ length: n }, (_, i) => `Đội ${i}`), addTeam: 'INSERT INTO teams VALUES ($1)' })
    expect((await lost(q.code, teams(9))).sent).toEqual([201])
    expect(await lost(q.code, teams(12))).toMatchObject({ end: 'hang', sent: [] })
    expect(await lost(q.fixedCode, teams(12))).toMatchObject({ lost: 0, sent: [201] })
  })
})
