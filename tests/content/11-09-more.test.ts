import { execFileSync } from 'node:child_process'
import { afterAll, beforeEach, describe, expect, test } from 'vitest'
import { allLevels, database, question, runCode } from './helpers'

const SCHEMA = `CREATE TABLE bookings (id int PRIMARY KEY, customer text, status text, start_at timestamptz NOT NULL, reminded_at timestamptz);`
const { db, pool } = await database(SCHEMA)
afterAll(() => db.close())

// 1 đáng nhắc; 2 còn quá xa; 3 đã huỷ; 4 đã nhắc; 5 đã đá xong.
beforeEach(async () => {
  await db.exec(`
    SET TIME ZONE 'UTC'; DROP TABLE IF EXISTS lich; DELETE FROM bookings;
    INSERT INTO bookings VALUES
      (1, 'minh', 'placed', now() + interval '20 hours', NULL),
      (2, 'tung', 'placed', now() + interval '30 hours', NULL),
      (3, 'ha', 'cancelled', now() + interval '10 hours', NULL),
      (4, 'lan', 'placed', now() + interval '12 hours', now()),
      (5, 'nam', 'placed', now() - interval '2 hours', NULL);`)
})

const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const ids = async (code: string[]) => (await pool.query(code.join('\n').replace(/;$/, '') + ' ORDER BY id')).rows.map((r) => r['id'])
/** Kết quả ô đầu tiên của câu SQL cuối, dạng chữ như database viết ra. */
const lastCell = async (code: string[]) => {
  const results = await db.exec(code.join('\n'), { rowMode: 'array', parsers: { 1114: (v: string) => v } })
  return (results.at(-1)!.rows as unknown as unknown[][])[0]![0]
}
/** Chạy trong một tiến trình Node đặt múi giờ thật bằng biến TZ. */
const node = (tz: string, code: string[]) => execFileSync(process.execPath, ['-e', code.join('\n')], { env: { ...process.env, TZ: tz }, encoding: 'utf8' }).trim()
const VN = 'Asia/Ho_Chi_Minh'

describe('11-09 đoán giờ trong JavaScript', () => {
  test.each(['11-09-p1a', '11-09-p1b', '11-09-s6a'])('%s: máy ở múi giờ nào cũng ra một kết quả', (id) => {
    const q = question(id, 'trace')
    expect(node('UTC', q.code!)).toBe(q.answer)
    expect(node(VN, q.code!)).toBe(q.answer)
  })
  test('p1h: không có đuôi thì theo múi giờ của máy', () => {
    const q = question('11-09-p1h', 'trace')
    expect(node('UTC', q.code!)).toBe(q.answer)
    expect(node(VN, q.code!)).toBe('2026-12-25T11:00:00.000Z')
  })
  test('s5e: 08:00 giờ chung là 15:00 Việt Nam', () => {
    const q = question('11-09-s5e', 'trace')
    expect(node('UTC', ["const t = new Date('2026-12-25T08:00Z')", ...q.code!])).toBe(q.answer)
  })
  test('p2d, s5c: chỉ Asia/Ho_Chi_Minh cho 18:00', () => {
    const a = question('11-09-p2d', 'forge')
    const b = question('11-09-s5c', 'forge')
    const run = (code: string[]) => node('UTC', ["const t = new Date('2026-12-25T11:00Z'); const b = { start_at: t }", ...code.slice(0, -1), `console.log(${code.at(-1)!.replace(/;$/, '')})`])
    expect(run(fill(a.template, a.accepts[0]!))).toBe('18:00')
    expect(run(fill(a.template, ["'UTC'"]))).toBe('11:00')
    for (const bad of ["'vi-VN'", "'timestamptz'"]) expect(() => new Intl.DateTimeFormat('vi-VN', { timeZone: bad.slice(1, -1) })).toThrow(RangeError)
    const one = (tok: string) => node('UTC', [`const t = new Date('2026-12-25T11:00Z'); console.log(${fill(b.template, [tok]).join(' ').replace(/;$/, '')})`])
    expect(one(b.accepts[0]![0]!)).toContain('18:00')
    expect(one("'UTC'")).toContain('11:00')
  })
  test('p2e, p3g: đuôi quyết định khoảnh khắc', async () => {
    const q = question('11-09-p2e', 'forge')
    const make = async (tok: string) => ((await runCode(fill(q.template, [tok]), { day: '2026-12-25', time: '18:00' }, 'start')) as Date).toISOString()
    expect(await make('+07:00')).toBe('2026-12-25T11:00:00.000Z')
    expect(await make('Z')).toBe('2026-12-25T18:00:00.000Z')
    expect(await make('+00:00')).toBe('2026-12-25T18:00:00.000Z')
    expect(await make('-07:00')).toBe('2026-12-26T01:00:00.000Z')
    const s = question('11-09-p3g', 'spot')
    const parse = async (code: string[]) => ((await runCode(code, {}, "parseStart('2026-12-25', '18:00')")) as Date).toISOString()
    expect(await parse(s.code)).toBe('2026-12-25T18:00:00.000Z')
    expect(await parse(s.fixedCode)).toBe('2026-12-25T11:00:00.000Z')
  })
  test('p3b, m2: thiếu timeZone thì email theo đồng hồ server', () => {
    const q = question('11-09-p3b', 'spot')
    const call = "console.log(mailText({ start_at: new Date('2026-12-25T11:00Z') }))"
    expect(node('UTC', [...q.code, call])).toContain('11:00')
    expect(node(VN, [...q.code, call])).toContain('18:00')
    expect(node('UTC', [...q.fixedCode, call])).toContain('18:00')
  })
})

describe('11-09 giờ trong PostgreSQL', () => {
  test('m5: hai con số, một khoảnh khắc', async () => {
    expect(await lastCell(question('11-09-m5', 'trace').code!)).toBe(true)
  })
  test.each(['11-09-p1c', '11-09-s6b'])('%s: timestamp lặng lẽ bỏ đuôi', async (id) => {
    const q = question(id, 'trace')
    for (const tz of ['UTC', VN]) {
      await db.exec(`DROP TABLE IF EXISTS lich; SET TIME ZONE '${tz}'`)
      expect(await lastCell(q.code!)).toBe(q.answer)
    }
  })
  test('p1d, p1e: đổi ngày, và đoán sai bảy tiếng', async () => {
    expect(await lastCell(question('11-09-p1d', 'trace').code!)).toBe('2026-12-26 03:00:00')
    const e = question('11-09-p1e', 'trace').code!
    expect(await lastCell(e)).toBe('2026-12-26 01:00:00')
    expect(await lastCell([`SET TIME ZONE '${VN}';`, ...e.slice(1)])).toBe('2026-12-25 18:00:00')
  })
  test('m8: so chữ thì 9:00 đứng sau 18:00', async () => {
    expect(await lastCell(["SELECT '9:00'::text > '18:00'::text"])).toBe(true)
    expect(await lastCell(["SELECT time '9:00' < time '18:00'"])).toBe(true)
  })
  test('p2a, p3a, s6d, m1, s2: timestamptz đúng ở mọi múi giờ, timestamp thì lệch', async () => {
    const p2a = question('11-09-p2a', 'forge')
    /** Ghi khi database đặt giờ Việt Nam, đọc lại khi đặt UTC. */
    const roundTrip = async (code: string[], table: string, column: string, insert: string) => {
      const ddl = code.join('\n').replace(table, `${table}_thu`)
      await db.exec(`SET TIME ZONE '${VN}'; ${ddl}; ${insert.replace(table, `${table}_thu`)}; SET TIME ZONE 'UTC'`)
      const at = await lastCell([`SELECT (${column}::timestamptz = timestamptz '2026-12-25 11:00+00') FROM ${table}_thu`])
      await db.exec(`DROP TABLE ${table}_thu`)
      return at
    }
    const ins = "INSERT INTO bookings (id, start_at) VALUES (1, '2026-12-25 18:00+07')"
    expect(await roundTrip(fill(p2a.template, ['timestamptz']), 'bookings', 'start_at', ins)).toBe(true)
    expect(await roundTrip(fill(p2a.template, ['timestamp']), 'bookings', 'start_at', ins)).toBe(false)
    const p3a = question('11-09-p3a', 'spot')
    const ins3 = "INSERT INTO bookings (id, customer, start_at) VALUES (1, 'minh', '2026-12-25 18:00+07')"
    expect(await roundTrip(p3a.code, 'bookings', 'start_at', ins3)).toBe(false)
    expect(await roundTrip(p3a.fixedCode, 'bookings', 'start_at', ins3)).toBe(true)
    const s6d = question('11-09-s6d', 'spot')
    const ins6 = "INSERT INTO matches (id, kickoff) VALUES (1, '2026-12-25 18:00+07')"
    expect(await roundTrip(s6d.code, 'matches', 'kickoff', ins6)).toBe(false)
    expect(await roundTrip(s6d.fixedCode, 'matches', 'kickoff', ins6)).toBe(true)
  })
  test('p2h: đọc start_at theo đồng hồ Việt Nam', async () => {
    const q = question('11-09-p2h', 'forge')
    await db.exec("DELETE FROM bookings; INSERT INTO bookings VALUES (1, 'minh', 'placed', '2026-12-25 18:00+07', NULL)")
    expect(await lastCell(fill(q.template, q.accepts[0]!))).toBe('2026-12-25 18:00:00')
    expect(await lastCell(fill(q.template, ['AT TIME ZONE', "'UTC'"]))).toBe('2026-12-25 11:00:00')
  })
})

describe('11-09 lệnh nhắc', () => {
  test('p1f: ba booking trong ghi chú, chỉ 1 được chọn', async () => {
    const q = question('11-09-p1f', 'trace')
    await db.exec('DELETE FROM bookings WHERE id > 3')
    expect((await ids(q.code!)).join(', ')).toBe(q.answer)
  })
  test('p2b, p2c, s6c: điền đúng thì đúng người, điền sai thì sai người', async () => {
    const b = question('11-09-p2b', 'forge')
    expect(await ids(fill(b.template, b.accepts[0]!))).toEqual([1, 4])
    expect(await ids(fill(b.template, ["'cancelled'", "interval '24 hours'"]))).toEqual([3])
    expect(await ids(fill(b.template, ["'placed'", "interval '7 hours'"]))).toEqual([])
    const s = question('11-09-s6c', 'forge')
    expect(await ids(fill(s.template, s.accepts[0]!))).toEqual([1, 2, 5])
    expect(await ids(fill(s.template, ["'placed'", '= NULL']))).toEqual([])
    const c = question('11-09-p2c', 'forge')
    const [find, mark] = fill(c.template, c.accepts[0]!).join('\n').split('-- gửi email xong rồi:\n') as [string, string]
    expect(await ids([find.trim()])).toEqual([1, 2, 3, 5])
    await pool.query(mark, [1])
    expect(await ids([find.trim()])).toEqual([2, 3, 5])
  })
  test('p3c, p3d, s6e: bản sai lộ đúng triệu chứng, bản sửa thì chỉ còn 1', async () => {
    const c = question('11-09-p3c', 'spot')
    expect(await ids(c.code)).toEqual([1, 3])
    expect(await ids(c.fixedCode)).toEqual([1])
    const d = question('11-09-p3d', 'spot')
    expect(await ids(d.code)).toEqual([])
    expect(await ids(d.fixedCode)).toEqual([1])
    const e = question('11-09-s6e', 'spot')
    expect(await ids(e.code)).toEqual([3])
    expect(await ids(e.fixedCode)).toEqual([1, 2])
  })
  test('m3, s5b: thiếu reminded_at IS NULL thì nhắc lại người đã nhắc', async () => {
    expect(await ids(["SELECT id FROM bookings WHERE status = 'placed' AND start_at > now()"])).toEqual([1, 2, 4])
    expect(await ids(question('11-09-s5b', 'parry').code!)).toEqual([1, 2, 5])
  })
  test('p1g: chạy hai lần, tổng cộng 2 email', async () => {
    const q = question('11-09-p1g', 'trace')
    await db.exec('DELETE FROM bookings WHERE id > 2')
    const sent: unknown[] = []
    await runCode([...q.code!, 'await remind(); await remind();'], { pool, sendMail: async (b: { id: number }) => void sent.push(b.id) })
    expect(String(sent.length)).toBe(q.answer)
  })
  test('p3f, s5f: thiếu WHERE thì tích cả sổ', async () => {
    const q = question('11-09-p3f', 'spot')
    const left = "SELECT id FROM bookings WHERE reminded_at IS NULL"
    const scope = { pool, rows: [{ id: 1 }], sendMail: async () => {} }
    await runCode(q.fixedCode, scope)
    expect(await ids([left])).toEqual([2, 3, 5])
    await runCode(q.code, scope)
    expect(await ids([left])).toEqual([])
  })
  test('p2f, s6f: gửi hỏng thì chỉ thứ tự gửi trước, tích sau còn nhắc lại được', async () => {
    const q = question('11-09-p2f', 'forge')
    const marked = async (order: string[]) => {
      const done: number[] = []
      const scope = { rows: [{ id: 1 }], sendMail: async () => { throw new Error('SMTP hỏng') }, markReminded: async (id: number) => void done.push(id) }
      await expect(runCode(fill(q.template, order), scope)).rejects.toThrow('SMTP hỏng')
      return done
    }
    expect(await marked(q.accepts[0]!)).toEqual([])
    expect(await marked(q.accepts[0]!.toReversed())).toEqual([1])
  })
})

test('11-09: đủ câu cho mỗi pha', () => {
  const level = allLevels.find((l) => l.id === '11-09')!
  expect(level.minions).toHaveLength(8)
  expect(level.phases.map((p) => p.pool.length)).toEqual([8, 8, 7])
})
