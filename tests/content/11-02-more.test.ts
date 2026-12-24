import { describe, expect, test } from 'vitest'
import { database, question, quietExpress, runCode, withServer } from './helpers'

// Cùng cuốn sổ với đề: Minh 2 booking, Hà 1; ba đội; sân có tên chứa chữ Cỏ.
const { db, pool } = await database(`
  CREATE TABLE teams (name text, city text);
  INSERT INTO teams VALUES ('Cỏ', 'Huế'), ('Neil', 'Hà Nội'), ('Bão', 'Huế');
  CREATE TABLE pitches (id int, name text);
  INSERT INTO pitches VALUES (1, 'Sân Cỏ'), (2, 'Cỏ Mây'), (3, 'Sân Bão');
  CREATE TABLE bookings (id int, team text, customer text, customer_id text, pitch text);
  INSERT INTO bookings VALUES
    (1, 'Bóng Đêm', 'minh', 'minh', 'A1'), (2, 'Bão Táp', 'minh', 'minh', 'B2'), (3, 'FC Cỏ', 'ha', 'ha', 'A1');
`)
const EVIL = "' OR 1=1 --"
const CLASSIC = "' OR '1'='1"

type Row = Record<string, unknown>
interface Outcome { rows?: Row[]; error?: string }

/** Chạy nguyên văn code trong đề trong một transaction rồi hoàn tác. Trả kết quả câu SQL cuối cùng. */
async function outcome(code: string[], scope: Row = {}, then?: string): Promise<Outcome> {
  let last: Outcome = {}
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
  await db.exec('BEGIN')
  try {
    let threw: Error | undefined
    await runCode(code.map((l) => l.replace(/^pool\.query/, 'await pool.query')), { pool: spy, ...scope }).catch((e: Error) => { threw = e })
    // Lỗi không đến từ database là đề viết sai JavaScript, không được nuốt.
    if (threw && last.error === undefined) throw threw
    if (then && last.error === undefined) last = { rows: (await pool.query(then)).rows }
    return last
  } finally {
    await db.exec('ROLLBACK')
  }
}

const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const forge = (id: string, scope: Row, then?: string, tokens?: string[]) => {
  const q = question(id, 'forge')
  return outcome(fill(q.template, tokens ?? q.accepts[0]!), scope, then)
}
const request = (over: Row = {}) => ({ query: {}, params: {}, body: {}, user: { id: 'ha' }, ...over })
const ids = (o: Outcome) => o.rows?.map((r) => r['id'])

describe('11.2 lính mới', () => {
  test('m6 bỏ điều kiện chủ thì chỉ test "Hà mở booking của Minh" đỏ', async () => {
    const q = question('11-02-m6', 'parry')
    const without = q.code!.filter((l) => !l.includes('customer_id')).map((l) => l.replace('id = $1', 'id = $1`,').replace(', req.user.id', ''))
    const statuses = async (code: string[]) => {
      const app = quietExpress()
      app.get('/bookings/:id', async (req, res) => {
        const user = req.get('x-user')
        if (!user) return void res.sendStatus(401)
        const { rows } = await outcome(code, { req: { params: req.params, user: { id: user } } })
        res.sendStatus(rows!.length ? 200 : 404)
      })
      return withServer(app, async (send) => {
        const as = async (user: string, id: number) => (await send(`/bookings/${id}`, user ? { headers: { 'x-user': user } } : {})).status
        return [await as('ha', 1), await as('minh', 1), await as('minh', 99), await as('', 1)]
      })
    }
    expect(await statuses(q.code!)).toEqual([404, 200, 404, 401])
    expect(await statuses(without)).toEqual([200, 200, 404, 401])
  })

  test("m7 INSERT dùng $1 thì lưu được O'Neil, SELECT ghép chuỗi thì gãy", async () => {
    const save = 'await pool.query("INSERT INTO teams (name) VALUES ($1)", [name]);'
    const pasted = "await pool.query(`SELECT * FROM teams WHERE name = '${name}'`);"
    const boxed = 'await pool.query("SELECT * FROM teams WHERE name = $1", [name]);'
    const name = "O'Neil"
    expect((await outcome([save, boxed], { name })).rows).toHaveLength(1)
    expect((await outcome([save, pasted], { name })).error).toMatch(/syntax|unterminated/)
    expect((await outcome(["await pool.query(`INSERT INTO teams (name) VALUES ('${name}')`);"], { name })).error).toMatch(/syntax|unterminated/)
  })

  test('m8 dấu + cũng là dán chuỗi', async () => {
    const q = question('11-02-m8', 'spot')
    const go = (code: string[], id: string) => outcome(code, { req: request({ params: { id } }) })
    expect(ids(await go(q.code, '2'))).toEqual([2])
    expect((await go(q.code, '2 OR 1=1')).rows).toHaveLength(3)
    expect(ids(await go(q.fixedCode, '2'))).toEqual([2])
    expect((await go(q.fixedCode, '2 OR 1=1')).error).toMatch(/integer/)
  })
})

describe('11.2 câu rèn mới', () => {
  test('p1f lọc thêm đội mà không mất điều kiện chủ', async () => {
    const at = (team: string, tokens?: string[]) => forge('11-02-p1f', { req: request({ query: { team } }) }, undefined, tokens)
    expect(ids(await at('FC Cỏ'))).toEqual([3])
    expect((await at('Bóng Đêm')).rows).toEqual([])
    expect((await at(EVIL)).rows).toEqual([])
    expect((await at('FC Cỏ', ['$1', 'req.query.team'])).error).toMatch(/supplies 2 parameters.*requires 1/)
    const q = question('11-02-p1f', 'forge')
    const pasted = fill(q.template, ["'${req.query.team}'", '']).map((l) => l.replace(', ]', ']'))
    expect((await outcome(pasted, { req: request({ query: { team: EVIL } }) })).rows).toHaveLength(3)
  })

  test('p1g một hộp dùng hai lần', async () => {
    const at = (q: string, tokens?: string[]) => forge('11-02-p1g', { req: request({ query: { q } }) }, undefined, tokens)
    expect(ids(await at('A1'))).toEqual([1, 3])
    expect(ids(await at('Bão Táp'))).toEqual([2])
    expect((await at('A1', ['$2', 'req.query.q'])).error).toMatch(/parameter/)
    expect((await at('A1', ["'$1'", 'req.query.q'])).rows).toEqual([])
  })

  test('p1h chủ booking lấy từ token, không lấy từ body', async () => {
    const req = request({ body: { team: 'Mới', customerId: 'minh' } })
    const saved = "SELECT customer_id FROM bookings WHERE team = 'Mới'"
    expect((await forge('11-02-p1h', { req }, saved)).rows).toEqual([{ customer_id: 'ha' }])
    expect((await forge('11-02-p1h', { req }, saved, ['$2', 'req.body.customerId'])).rows).toEqual([{ customer_id: 'minh' }])
    expect((await forge('11-02-p1h', { req }, saved, ['$1', 'req.user.id'])).error).toMatch(/supplies 2 parameters.*requires 1/)
  })
})

describe('11.2 chuỗi độc mới', () => {
  test("p2g ' OR '1'='1 vô hại trong $1, nguy hiểm khi bị dán", async () => {
    expect((await outcome(question('11-02-p2g', 'parry').code!, { q: CLASSIC })).rows).toEqual([])
    expect((await outcome(question('11-02-p2a', 'parry').code!, { q: CLASSIC })).rows).toHaveLength(3)
    // Không ký tự nào bị xoá trên đường đi.
    expect((await pool.query('SELECT $1::text AS q', [CLASSIC])).rows).toEqual([{ q: CLASSIC }])
  })

  test('p2h % khớp mọi sân, nhưng không chạy thêm được lệnh nào', async () => {
    const { code } = question('11-02-p2h', 'parry')
    expect((await outcome(code!, { q: '%' })).rows).toHaveLength(3)
    expect((await outcome(code!, { q: EVIL })).rows).toEqual([])
    expect((await outcome(code!, { q: '\\%' })).rows).toEqual([])
  })
})

describe('11.2 đếm dòng mới', () => {
  test('p3f thiếu -- thì AND vẫn giữ được chủ, thêm -- là mất', async () => {
    const q = question('11-02-p3f', 'trace')
    const { rows } = await outcome([...q.code!, 'await pool.query(sql);'])
    expect(rows!.map((r) => r['customer'])).toEqual(['ha'])
    expect(String(rows!.length)).toBe(q.answer)
    const commented = q.code!.map((l) => l.replace(`"${CLASSIC}"`, `"${EVIL}"`))
    expect((await outcome([...commented, 'await pool.query(sql);'])).rows).toHaveLength(3)
  })

  test('p3g cột số từ chối chuỗi không phải số', async () => {
    expect((await outcome(question('11-02-p3g', 'trace').code!)).error).toMatch(/invalid input syntax for type integer/)
  })
})

describe('11.2 chương nối 1', () => {
  test('s6b ${id} mở cửa, $1 thì không', async () => {
    const id = '7 OR 1=1'
    expect((await outcome(['await pool.query(`SELECT * FROM bookings WHERE id = ${id}`);'], { id })).rows).toHaveLength(3)
    expect((await outcome(['await pool.query(`SELECT * FROM bookings WHERE id = $1`, [id]);'], { id })).rows).toBeUndefined()
  })

  test('s6d bản sai lộ cả sổ, bản đúng thì không', async () => {
    const q = question('11-02-s6d', 'spot')
    const go = (code: string[], id: string) => outcome(code, { req: request({ params: { id } }), res: { json: () => {} } })
    expect((await go(q.code, '2 OR 1=1')).rows).toHaveLength(3)
    expect((await go(q.fixedCode, '2 OR 1=1')).error).toMatch(/integer/)
    expect(ids(await go(q.fixedCode, '2'))).toEqual([2])
  })

  test('s6e hai hộp đúng thứ tự', async () => {
    expect(ids(await forge('11-02-s6e', { team: 'FC Cỏ', pitch: 'A1' }))).toEqual([3])
  })

  test('s6f rows là các dòng khớp', async () => {
    const rows = await runCode(question('11-02-s6f', 'trace').code!, { pool }, 'rows')
    expect((rows as Row[]).map((r) => r['name'])).toEqual(['Neil'])
  })

  test('truyện: UPDATE và INSERT dùng chung mảng [name, city]', async () => {
    const run = (sql: string) => outcome([`await pool.query(\`${sql}\`, ['Cỏ', 'Đà Nẵng']);`], {}, "SELECT city FROM teams WHERE name = 'Cỏ' ORDER BY city")
    expect((await run('INSERT INTO teams (name, city) VALUES ($1, $2)')).rows).toEqual([{ city: 'Huế' }, { city: 'Đà Nẵng' }].sort((a, b) => (a.city < b.city ? -1 : 1)))
    expect((await run('UPDATE teams SET city = $2 WHERE name = $1')).rows).toEqual([{ city: 'Đà Nẵng' }])
  })
})

describe('11.2 chương nối 2', () => {
  test('s7a mảng xếp theo số hộp', async () => {
    const then = "SELECT name, city FROM teams WHERE name = 'Mây'"
    const scope = { name: 'Mây', city: 'Vinh' }
    expect((await forge('11-02-s7a', scope, then)).rows).toEqual([scope])
    expect((await forge('11-02-s7a', scope, then, ['name', 'city'])).rows).toEqual([])
  })

  test('s7b % hai bên', async () => {
    const q = question('11-02-s7b', 'trace')
    expect(String((await outcome(q.code!)).rows!.length)).toBe(q.answer)
    expect((await pool.query("SELECT * FROM pitches WHERE name = 'Cỏ'")).rows).toEqual([])
  })

  test('s7c phần sau -- không được chạy', async () => {
    const { code } = question('11-02-s7c', 'parry')
    expect((await pool.query(code!.join('\n'))).rows).toHaveLength(3)
    expect((await pool.query("SELECT * FROM teams WHERE name = '' OR 1=1 AND city = 'Huế'")).rows).toHaveLength(2)
  })

  test('s7d bản sai lộ booking của Minh, bản đúng thì không', async () => {
    const q = question('11-02-s7d', 'spot')
    const go = (code: string[], team: string) => outcome(code, { req: request({ query: { team } }) })
    expect((await go(q.code, EVIL)).rows).toHaveLength(3)
    expect((await go(q.fixedCode, EVIL)).rows).toEqual([])
    expect(ids(await go(q.fixedCode, 'FC Cỏ'))).toEqual([3])
  })

  test("s7e tìm O'Neil không có trong sổ: 200 và []", async () => {
    const { code } = question('11-02-s7e', 'parry')
    const app = quietExpress()
    app.get('/teams', async (req, res) => { await runCode(code!, { pool, res, q: req.query['q'] }) })
    await withServer(app, async (send) => {
      expect(await send(`/teams?q=${encodeURIComponent("O'Neil")}`)).toMatchObject({ status: 200, text: '[]' })
    })
  })

  test('s7f catch và xoá nháy đều còn lỗ hổng, $1 thì không', async () => {
    const caught = ['let rows;', 'try {', "  rows = (await pool.query(`SELECT * FROM teams WHERE name = '${q}'`)).rows;", '} catch { rows = []; }']
    expect((await outcome(caught, { q: EVIL })).rows).toHaveLength(3)
    const stripped = ["const id = q.replaceAll(\"'\", '');", 'await pool.query(`SELECT * FROM bookings WHERE id = ${id}`);']
    expect((await outcome(stripped, { q: '2 OR 1=1' })).rows).toHaveLength(3)
    expect((await outcome(['await pool.query("SELECT * FROM teams WHERE name = $1", [q]);'], { q: EVIL })).rows).toEqual([])
  })

  test('truyện: %20, LIKE và ILIKE, $1 trong nháy, ô số nhận chữ', async () => {
    expect(decodeURIComponent('5%20OR%201=1')).toBe('5 OR 1=1')
    const count = async (where: string, params?: unknown[]) => (await pool.query(`SELECT * FROM teams WHERE ${where}`, params)).rows.length
    expect([await count("name LIKE '%neil%'"), await count("name ILIKE '%neil%'")]).toEqual([0, 1])
    await expect(count("name ILIKE '%$1%'", ['Neil'])).rejects.toThrow(/supplies 1 parameters.*requires 0/)
    await expect(count("name = '$1'", ['Neil'])).rejects.toThrow(/supplies 1 parameters.*requires 0/)
    await expect(pool.query('SELECT * FROM bookings WHERE id = $1', ['abc'])).rejects.toThrow(/integer/)
  })
})
