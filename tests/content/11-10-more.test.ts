import { execFileSync } from 'node:child_process'
import { afterAll, beforeEach, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w11/11-10'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const fill = (t: string[], tokens: string[]) => { let i = 0; return t.map((l) => l.replaceAll('▢', () => tokens[i++]!)) }
const forged = (id: string, tokens?: string[]) => { const q = question(id, 'forge'); return fill(q.template, tokens ?? q.accepts[0]!) }

const { db, pool } = await database(`SET TIME ZONE 'UTC';
  CREATE TABLE pitches (id int PRIMARY KEY, name text, price int);
  INSERT INTO pitches VALUES (1, 'Cỏ', 30), (2, 'Mây 50%', 10), (3, 'Bão', 20);
  CREATE TABLE bookings (id serial, team text, pitch_id int, customer_id text, status text DEFAULT 'placed',
    start_at timestamptz, end_at timestamptz, reminded_at timestamptz);
  CREATE TABLE log (what text);`)
afterAll(() => db.close())
beforeEach(() => db.exec(`TRUNCATE log, bookings RESTART IDENTITY;
  INSERT INTO bookings (team, pitch_id, customer_id, start_at, end_at) VALUES
    ('Cỏ', 1, 'minh', '2026-12-25 18:00+07', '2026-12-25 20:00+07'),
    ('O''Neil', 2, 'ha', '2026-12-26 18:00+07', '2026-12-26 20:00+07');`))

const FULL = (l: string) => l.replace("'… WHERE name", "'SELECT * FROM pitches WHERE name").replace("'… WHERE", "'SELECT * FROM bookings WHERE").replace("'… ORDER BY", "'SELECT * FROM pitches ORDER BY")
/** Chạy code trong đề; await pool.query ở dòng cuối được giữ lại thành r. Trả về mã từ chối nếu đề tự từ chối. */
async function rows(code: string[], scope: Record<string, unknown>) {
  let sent: number | undefined
  const res = { sendStatus: (n: number) => { sent = n; return n } }
  const lines = code.map(FULL).map((l) => l.replace(/^await pool\.query\(/, 'return await pool.query('))
  const got = (await runCode(lines, { pool, res, ...scope })) as { rows: Record<string, unknown>[] } | number
  return sent ?? (got as { rows: Record<string, unknown>[] }).rows
}
const count = async (code: string[], scope: Record<string, unknown>) => { const r = await rows(code, scope); return typeof r === 'number' ? `mã ${r}` : r.length }

describe('11.10 rèn vảy, chạy trên PostgreSQL thật', () => {
  test('p1a, p1e: khoảng giờ', async () => {
    expect(await count(forged('11-10-p1a'), { from: '2026-12-25T00:00+07:00', to: '2026-12-26T00:00+07:00' })).toBe(1)
    const clash = (from: string, to: string, code = forged('11-10-p1e')) => count(code, { pitch: 1, start: `2026-12-25T${from}+07:00`, end: `2026-12-25T${to}+07:00` })
    expect([await clash('19:00', '21:00'), await clash('20:00', '21:00'), await clash('16:00', '18:00')]).toEqual([1, 0, 0])
    expect(await clash('16:00', '17:00', forged('11-10-p1e', ['$2', '$3']))).toBe(0)
    expect(await clash('18:30', '19:00', forged('11-10-p1e', ['$2', '$3']))).toBe(1)
    expect(await clash('17:00', '21:00', forged('11-10-p1e', ['$2', '$3']))).toBe(0)
  })
  test('p1b: thực đơn', async () => {
    const code = [...forged('11-10-p1b'), 'await pool.query(sql);']
    expect(((await rows(code, { sort: 'gia' })) as { price: number }[]).map((r) => r.price)).toEqual([10, 20, 30])
    expect(await count(code, { sort: '(SELECT 1 FROM pg_sleep(2))' })).toBe('mã 400')
  })
  test('p1c: limit', async () => {
    const go = (limit: string) => count(forged('11-10-p1c'), { req: { query: { limit } } })
    expect([await go('2'), await go('0'), await go('51'), await go('abc'), await go('1.5')]).toEqual([2, 'mã 400', 'mã 400', 'mã 400', 'mã 400'])
  })
  test('p1d: % chỉ là dấu %', async () => {
    const escapeLike = (s: string) => s.replace(/[\\%_]/g, '\\$&')
    const go = (q: string, tokens?: string[]) => count(forged('11-10-p1d', tokens), { q, escapeLike })
    expect([await go('%'), await go('Cỏ'), await go('%', ['q', 'q', '$1', 'like'])]).toEqual([1, 1, 3])
  })
  test('p1f: huỷ đúng chủ', async () => {
    const go = async (id: number, me: string) => {
      let sent = 0
      await runCode(forged('11-10-p1f'), { pool: { query: async (s: string, p: unknown[]) => { const r = await db.query(s, p); return { rowCount: r.affectedRows } } }, id, me, res: { sendStatus: (n: number) => { sent = n } } })
      return sent
    }
    expect([await go(1, 'ha'), await go(99, 'minh'), await go(1, 'minh')]).toEqual([404, 404, 0])
    expect((await db.query(`SELECT id FROM bookings WHERE status = 'cancelled'`)).rows).toEqual([{ id: 1 }])
  })
  test('p1g: số hộp tự đúng', async () => {
    const go = (me: string, team?: string) => count(forged('11-10-p1g'), { me, team })
    expect([await go('ha'), await go('ha', "O'Neil"), await go('ha', "' OR 1=1 --")]).toEqual([1, 1, 0])
  })
  test('p1h: JOIN', async () => {
    expect(await rows(forged('11-10-p1h'), { name: 'Cỏ' })).toEqual([{ team: 'Cỏ', name: 'Cỏ' }])
    expect(await rows(forged('11-10-p1h'), { name: "' OR 1=1 --" })).toEqual([])
  })
  test('s5b, s6a: hộp kính', async () => {
    expect([await count(forged('11-10-s5b'), { team: "O'Neil" }), await count(forged('11-10-s5b'), { team: "'" })]).toEqual([1, 0])
    expect(await count(forged('11-10-s6a'), { me: 'ha', day: '2026-12-26T00:00+07:00' })).toBe(1)
    await expect(count(forged('11-10-s6a', ['$1', '$2']), { me: 'ha', day: '2026-12-26T00:00+07:00' })).rejects.toThrow()
  })
  test('m6: cột giờ, và m1: seed hai lần', async () => {
    const make = async (sql: string) => { await db.exec(`DROP TABLE IF EXISTS thu; ${sql.replace('bookings', 'thu')}`) }
    await make(forged('11-10-m6').join('\n'))
    await expect(db.query('INSERT INTO thu (start_at) VALUES (NULL)')).rejects.toThrow()
    const seed = 'INSERT INTO log VALUES (1), (2), (3);'
    const n = async (sql: string) => { await db.exec('TRUNCATE log'); await db.exec(sql); await db.exec(sql); return (await db.query('SELECT * FROM log')).rows.length }
    expect([await n(seed), await n(`DELETE FROM log; ${seed}`)]).toEqual([6, 3])
  })
})

/** Pool giả: đếm đèn. Lệnh trong nháp chỉ được ghi thật khi COMMIT; pool.query đi kết nối khác. */
class Lamps {
  free = 10
  most = 0
  tables: Record<string, number> = { bookings: 0, log: 0 }
  waiting: (() => void)[] = []
  constructor(readonly found: (sql: string) => number = () => 0) {}
  async connect() {
    if (this.free > 0) this.free--
    else { this.most = Math.max(this.most, this.waiting.length + 1); await new Promise<void>((r) => this.waiting.push(r)) }
    let draft: string[] | null = null
    return {
      query: async (sql: string) => {
        await Promise.resolve()
        if (sql === 'BEGIN') draft = []
        else if (sql === 'ROLLBACK') draft = null
        else if (sql === 'COMMIT') { for (const t of draft ?? []) this.tables[t]!++; draft = null }
        else if (sql === 'broken') throw new Error('lỗi SQL')
        else if (sql.startsWith('+')) { if (draft) draft.push(sql.slice(1)); else this.tables[sql.slice(1)]!++ }
        const rowCount = this.found(sql)
        return { rowCount, rows: Array.from({ length: rowCount }, () => ({})) }
      },
      release: () => { const next = this.waiting.shift(); if (next) next(); else this.free++ },
    }
  }
  async query(sql: string) { const c = await this.connect(); try { return await c.query(sql) } finally { c.release() } }
}
const SQL = { addBooking: '+bookings', addLog: '+log', broken: 'broken' }
const quiet = { res: { json() {}, sendStatus() {} }, miss: () => 404, console: { log() {} } }

describe('11.10 đếm đèn', () => {
  const visit = (p: Lamps, code: string[], sql: string) => runCode(code, { pool: p, sql, ...SQL, ...quiet })
  const maker = () => new Lamps((s) => (s === 'thật' ? 1 : 0))
  test('p2a, p2b, m5, s5e', async () => {
    const a = maker()
    for (const s of [...Array(7).fill('lạ'), 'thật', 'thật']) await visit(a, question('11-10-p2a', 'trace').code!, s)
    expect(String(a.free)).toBe(question('11-10-p2a', 'trace').answer)
    const b = maker()
    for (let i = 0; i < 12; i++) await visit(b, question('11-10-p2b', 'trace').code!, 'lạ')
    expect(String(b.free)).toBe(question('11-10-p2b', 'trace').answer)
    for (const id of ['11-10-m5', '11-10-s5e']) {
      const q = question(id, 'spot')
      const left = async (code: string[]) => { const p = maker(); await visit(p, code, 'lạ'); return p.free }
      expect([await left(q.code), await left(q.fixedCode)]).toEqual([9, 10])
    }
  })
  test('p2d, p2e, p2f: nháp', async () => {
    const run = async (id: string, table: string) => {
      const p = new Lamps()
      const own = { client: await p.connect() }
      await runCode(question(id, 'trace').code!, { pool: p, ...SQL, ...quiet, ...own })
      expect(p.free, id).toBe(10)
      return String(p.tables[table])
    }
    for (const [id, t] of [['11-10-p2d', 'bookings'], ['11-10-p2e', 'bookings'], ['11-10-p2f', 'log']] as const) expect(await run(id, t), id).toBe(question(id, 'trace').answer)
  })
  test('p2g: 12 câu, hai câu chờ, rồi xong hết', async () => {
    const p = new Lamps()
    const out: string[] = []
    await runCode(question('11-10-p2g', 'trace').code!, { pool: p, sql: 'x', ids: Array.from({ length: 12 }, (_, i) => i), console: { log: (x: string) => out.push(x) } })
    expect([out, p.most, p.free]).toEqual([['xong'], 2, 10])
  })
  test('p2h: người thứ 11 chờ tới khi thư gửi xong', async () => {
    const p = new Lamps()
    const events: string[] = []
    const jobs = Array.from({ length: 10 }, () => runCode(question('11-10-p2h', 'trace').code!, { pool: p, ...SQL, sendMail: () => new Promise<void>((r) => setTimeout(() => { events.push('thư'); r() }, 60)) }))
    await new Promise((r) => setTimeout(r, 10))
    await Promise.all([...jobs, p.query('x').then(() => events.push('người 11'))])
    expect(events.indexOf('người 11')).toBeGreaterThan(0)
    expect(events).toHaveLength(11)
  })
  test.each(['11-10-m2', '11-10-p2c', '11-10-s5d', '11-10-s6b', '11-10-s6e', '11-10-s6f'])('%s in đúng', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => out.push(String(x)) }, work: async () => { throw new Error('ngã') } })
    expect(out.join(', ')).toBe(q.answer)
  })
})

describe('11.10 sai giờ', () => {
  const node = (tz: string, code: string[]) => execFileSync(process.execPath, ['-e', code.join('\n')], { env: { ...process.env, TZ: tz }, encoding: 'utf8' }).trim()
  const VN = 'Asia/Ho_Chi_Minh'
  test('p3a: >= đuổi đội chạm mép', async () => {
    const q = question('11-10-p3a', 'spot')
    const n = async (code: string[]) => (await db.query(code.slice(0, 4).join('\n'), [1, '2026-12-25 20:00+07', '2026-12-25 21:00+07'])).rows.length
    expect([await n(q.code), await n(q.fixedCode)]).toEqual([1, 0])
  })
  test('p3b, s6c: đồng hồ của máy', () => {
    const q = question('11-10-p3b', 'spot')
    expect([node('UTC', q.code), node(VN, q.code), node('UTC', q.fixedCode), node(VN, q.fixedCode)]).toEqual(['true', 'false', 'false', 'false'])
    const s = question('11-10-s6c', 'spot')
    const at = (tz: string, code: string[]) => node(tz, [...code.slice(0, 3), 'console.log(start.toISOString())'])
    expect(at('UTC', s.code)).not.toBe(at(VN, s.code))
    expect([at('UTC', s.fixedCode), at(VN, s.fixedCode)]).toEqual(Array(2).fill('2026-12-25T11:00:00.000Z'))
  })
  test('p3c: nhắc nhầm trận đã qua', async () => {
    await db.exec(`TRUNCATE bookings; INSERT INTO bookings (team, start_at) VALUES ('qua', now() - interval '1 day'), ('mai', now() + interval '20 hours'), ('xa', now() + interval '3 days')`)
    const q = question('11-10-p3c', 'spot')
    const who = async (code: string[]) => (await db.query<{ team: string }>(code.join('\n'))).rows.map((r) => r.team)
    expect([await who(q.code), await who(q.fixedCode)]).toEqual([['qua'], ['mai']])
  })
  test('p3d: trừ bảy hai lần', async () => {
    const q = question('11-10-p3d', 'spot')
    const saved = async (code: string[]) => { let t: Date | undefined; await runCode(code, { save: async (x: Date) => { t = x } }); return new Intl.DateTimeFormat('vi-VN', { timeZone: VN, hour: '2-digit', minute: '2-digit' }).format(t) }
    expect([await saved(q.code), await saved(q.fixedCode)]).toEqual(['11:00', '18:00'])
  })
  test('p3e: text xếp như chữ', async () => {
    const q = question('11-10-p3e', 'spot')
    const order = async (code: string[], v: string[]) => {
      await db.exec(`DROP TABLE IF EXISTS lich; ${code.slice(0, 4).join('\n')}`)
      for (const x of v) await db.query(`INSERT INTO lich (gio) VALUES ($1)`, [x])
      return (await db.query<{ id: number }>(code[4]!)).rows.map((r) => r.id)
    }
    expect(await order(q.code, ['9:00', '18:00'])).toEqual([2, 1])
    expect(await order(q.fixedCode, ['2026-12-25 9:00+07', '2026-12-25 18:00+07'])).toEqual([1, 2])
  })
  test('p3f: seed thiếu đuôi', async () => {
    const q = question('11-10-p3f', 'spot')
    const seen = async (code: string[]) => { await db.exec(code.join('\n')); return (await db.query<{ g: string }>(`SELECT to_char(start_at AT TIME ZONE '${VN}', 'DD HH24:MI') g FROM bookings`)).rows[0]!.g }
    expect([await seen(q.code), await seen(q.fixedCode)]).toEqual(['26 01:00', '25 18:00'])
  })
  test('p3g: tích trước khi gửi', async () => {
    const q = question('11-10-p3g', 'spot')
    const marked = async (code: string[]) => { let n = 0; await runCode(code, { due: [{ id: 1 }], markDone: '', pool: { query: async () => { n++ } }, sendMail: async () => { throw new Error('hỏng') } }).catch(() => {}); return n }
    expect([await marked(q.code), await marked(q.fixedCode)]).toEqual([1, 0])
  })
})
