import { describe, expect, test } from 'vitest'
import { allLevels, database, question, runCode } from './helpers'

const { db, pool } = await database(`
  CREATE TABLE teams (name text);
  INSERT INTO teams VALUES ('Neil'), ('O''Neil'), ('FC Cỏ');
  CREATE TABLE pitches (id int, name text);
  INSERT INTO pitches VALUES (1, 'Sân A1'), (2, 'Sân B2');
  CREATE TABLE bookings (id int, team text, customer text, customer_id text, pitch text);
  INSERT INTO bookings VALUES
    (1, 'Bóng Đêm', 'minh', 'minh', 'A1'), (2, 'Bão Táp', 'minh', 'minh', 'B2'), (3, 'FC Cỏ', 'ha', 'ha', 'A1');
`)

const req = { query: { q: 'Sân A1' }, params: { id: '1' }, body: { team: 'Tên Mới', customerId: 'minh' }, user: { id: 'minh' } }

/** Kết quả của câu truy vấn cuối cùng trong đoạn code, hoặc thông báo lỗi của database. */
async function outcome(code: string[], scope: Record<string, unknown> = {}): Promise<{ rows?: Record<string, unknown>[]; error?: string }> {
  let last: { rows?: Record<string, unknown>[]; error?: string } = {}
  const spy = {
    query: async (sql: string, params?: unknown[]) => {
      try {
        const r = await pool.query(sql, params)
        last = { rows: r.rows }
        return r
      } catch (e) {
        last = { error: (e as Error).message }
        throw e
      }
    },
  }
  await runCode(code.map((l) => l.replace(/^pool\.query/, 'await pool.query')), { pool: spy, req, ...scope }).catch(() => {})
  return last
}

const rollback = async <T,>(run: () => Promise<T>) => {
  await db.exec('BEGIN')
  try { return await run() } finally { await db.exec('ROLLBACK') }
}

describe('11.2 rèn câu truy vấn', () => {
  const fill = (template: string[], tokens: string[]) => {
    let i = 0
    return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
  }
  const scope = { pitch: 'A1', team: 'Đội Mới' }

  test.each([
    ['11-02-p1a', 1],
    ['11-02-p1b', 1],
    ['11-02-p1c', 1],
  ] as const)('%s bản đúng trả đúng dòng', async (id, count) => {
    const q = question(id, 'forge')
    for (const ok of q.accepts) expect((await outcome(fill(q.template, ok), scope)).rows).toHaveLength(count)
  })

  test('p1d, p1e bản đúng ghi đúng cột', async () => {
    const d = question('11-02-p1d', 'forge')
    const e = question('11-02-p1e', 'forge')
    await rollback(async () => {
      await outcome(fill(d.template, d.accepts[0]!), scope)
      expect((await pool.query("SELECT pitch, team FROM bookings WHERE team = 'Đội Mới'")).rows).toEqual([{ pitch: 'A1', team: 'Đội Mới' }])
      await outcome(fill(e.template, e.accepts[0]!), scope)
      expect((await pool.query('SELECT team FROM bookings WHERE id = 1')).rows).toEqual([{ team: 'Tên Mới' }])
    })
  })

  test("nháy quanh $1 thì lỗi thừa tham số", async () => {
    const q = question('11-02-p1c', 'forge')
    expect((await outcome(fill(q.template, ["'%$1%'", 'req.query.q']))).error).toMatch(/parameter/)
  })
})

describe('11.2 chuỗi độc', () => {
  const run = (id: string, q: string) => outcome(question(id, 'parry').code!, { q })

  test("p2a dấu nháy làm gãy câu ghép chuỗi", async () => {
    expect((await run('11-02-p2a', "'")).error).toMatch(/unterminated|syntax/)
  })
  test('p2b dấu nháy vô hại với $1', async () => {
    expect((await run('11-02-p2b', "'")).rows).toEqual([])
  })
  test('p2c OR 1=1 ra mọi đội', async () => {
    expect((await run('11-02-p2c', "' OR 1=1 --")).rows).toHaveLength(3)
  })
  test('p2d DROP TABLE chỉ là chữ', async () => {
    expect((await run('11-02-p2d', "'; DROP TABLE teams; --")).rows).toEqual([])
    expect((await pool.query('SELECT * FROM teams')).rows).toHaveLength(3)
  })
  test('p2e catch chỉ giấu triệu chứng', async () => {
    const code = question('11-02-p2e', 'parry').code!.map((l) => l.replace('…', 'SELECT * FROM teams'))
    expect((await outcome(code, { rows: [], q: "'" })).error).toBeDefined()
    expect((await outcome(code, { rows: [], q: "' OR 1=1 --" })).rows).toHaveLength(3)
  })
  test("m2 O'Neil gãy, Neil thì không; m4 số không cần nháy", async () => {
    const code = question('11-02-p2a', 'parry').code!
    expect((await outcome(code, { q: 'Neil' })).rows).toHaveLength(1)
    expect((await outcome(code, { q: "O'Neil" })).error).toBeDefined()
    expect((await pool.query('SELECT * FROM bookings WHERE id = 1 OR 1=1')).rows).toHaveLength(3)
  })
  test('m3 cùng một file, một câu an toàn một câu không', async () => {
    const q = question('11-02-m3', 'spot')
    const go = (code: string[]) => rollback(() => outcome(code, { name: "O'Hà", q: "' OR 1=1 --" }))
    expect((await go(q.code)).rows).toHaveLength(4)
    expect((await go(q.fixedCode)).rows).toEqual([])
  })
})

describe('11.2 đếm dòng', () => {
  test.each(['11-02-p3a', '11-02-p3b', '11-02-p3c', '11-02-p3e'])('%s', async (id) => {
    const q = question(id, 'trace')
    // p3a và p3e mới dựng câu sql, chưa gọi pool: gọi nốt giúp đề.
    const code = q.code!.some((l) => l.includes('pool.query')) ? q.code! : [...q.code!, 'await pool.query(sql)']
    expect(String((await outcome(code)).rows?.length)).toBe(q.answer)
  })
  test('p3e chỉ lôi ra booking của Minh', async () => {
    const { rows } = await outcome([...question('11-02-p3e', 'trace').code!, 'await pool.query(sql)'])
    expect(rows!.map((r) => r['customer'])).toEqual(['minh', 'minh'])
  })
  test("p3d '$1' trong nháy là lỗi thừa tham số", async () => {
    expect((await outcome(question('11-02-p3d', 'trace').code!)).error).toMatch(/supplies 1 parameters.*requires 0/)
  })
})

test('thẻ hướng dẫn 11.2 nói đúng kết quả thật', async () => {
  const cards = allLevels.find((l) => l.id === '11-02')!.briefing.flatMap((b) => (b.demo.type === 'sql' ? [b.demo] : []))
  const seen = await Promise.all(cards.map((d) => Promise.all(d.inputs.map(async (input) => {
    const sql = d.template.join(' ').replace('{q}', input.value)
    try {
      return (await pool.query(sql, d.safe ? [input.value, 'ha'] : undefined)).rows.length
    } catch {
      return 'lỗi'
    }
  }))))
  expect(seen).toEqual([[1, 'lỗi', 3], [1, 0, 0]])
})

describe('11.2 phần học', async () => {
  // Cuốn sổ trong truyện: đúng ba đội Cỏ, Neil, Bão.
  const story = await database("CREATE TABLE teams (name text); INSERT INTO teams VALUES ('Cỏ'), ('Neil'), ('Bão')")
  const rows = async (sql: string, params?: unknown[]) => (await story.pool.query(sql, params)).rows
  const EVIL = "' OR 1=1 --"

  test('s1c và s3c đếm đúng số đội', async () => {
    for (const id of ['11-02-s1c', '11-02-s3c']) {
      const q = question(id, 'trace')
      expect({ id, count: String((await rows(q.code!.join('\n'))).length) }).toEqual({ id, count: q.answer })
    }
  })
  test("s2b Neil thì được, O'Neil thì gãy câu lệnh", async () => {
    expect(await rows("SELECT * FROM teams WHERE name = 'Neil'")).toHaveLength(1)
    await expect(rows("SELECT * FROM teams WHERE name = 'O'Neil'")).rejects.toThrow(/syntax|unterminated/)
  })
  test('s3a 1=1 khớp mọi dòng', async () => {
    expect(await rows('SELECT * FROM teams WHERE 1=1')).toHaveLength(3)
  })
  test("s4a, s4b chữ trong $1 chỉ là chữ", async () => {
    expect(await rows('SELECT * FROM teams WHERE name = $1', [EVIL])).toEqual([])
    expect((await pool.query('SELECT * FROM teams WHERE name = $1', ["O'Neil"])).rows).toEqual([{ name: "O'Neil" }])
  })
  test('s4c, s5b, s5c chạy nguyên văn code trong đề', async () => {
    const go = async (code: string[], ten: string) => {
      let count = -1
      const spy = { query: async (sql: string, params?: unknown[]) => { count = (await rows(sql, params)).length } }
      const lines = code.map((l) => l.replace(/^pool\.query/, 'await pool.query'))
      await runCode(lines, { pool: spy, req: { query: { q: ten } }, ...(code.some((l) => l.startsWith('const ten')) ? {} : { ten }) })
      return count
    }
    const forge = question('11-02-s4c', 'forge')
    let i = 0
    const filled = forge.template.map((l) => l.replaceAll('▢', () => forge.accepts[0]![i++]!))
    expect([await go(filled, 'Cỏ'), await go(filled, EVIL)]).toEqual([1, 0])
    const spot = question('11-02-s5b', 'spot')
    expect([await go(spot.code, EVIL), await go(spot.fixedCode, EVIL), await go(spot.fixedCode, 'Cỏ')]).toEqual([3, 0, 1])
    const trace = question('11-02-s5c', 'trace')
    expect(String(await go(trace.code!, ''))).toBe(trace.answer)
  })
})
