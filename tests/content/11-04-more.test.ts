import { describe, expect, test } from 'vitest'
import { allQuestions, database, question, quietExpress, runCode, withServer } from './helpers'
import level from '../../src/content/worlds/w11/11-04'

const { pool } = await database(`
  CREATE TABLE pitches (id int, name text, price int, staff_note text);
  INSERT INTO pitches VALUES (1, 'Cỏ', 30, 'c'), (2, 'Mây', 10, 'a'), (3, 'Bão', 20, 'b');
  CREATE TABLE teams (id int, name text, city text, price int);
  INSERT INTO teams VALUES (1, 'Cỏ', 'Huế', 3), (2, 'Bão', 'Hà Nội', 2), (3, 'Neil', 'Huế', 1);
  CREATE TABLE dishes (name text, price int);
  INSERT INTO dishes VALUES ('phở', 30), ('bánh', 20), ('chè', 10);
`)
// Ngủ ngắn hơn trong đề để test chạy nhanh, câu lệnh thì y hệt.
const NAP = 0.3
const SLEEP = `(SELECT 1 FROM pg_sleep(${NAP}))`
const SORTS = ['name', 'price']
const COLS = ['name', 'city']

interface Got { status: number; body: unknown; asked: number; ms: number; names: unknown[]; error?: string }

/** Chạy nguyên văn code trong đề như thân của một handler, đếm số lần database bị hỏi. */
async function hit(code: string[], query: Record<string, string>, scope: Record<string, unknown> = {}): Promise<Got> {
  const got: Got = { status: 0, body: undefined, asked: 0, ms: 0, names: [] }
  const answer = (status: number, body?: unknown) => { if (!got.status) { got.status = status; got.body = body } }
  const res = { sendStatus: (s: number) => answer(s), json: (b: unknown) => answer(200, b) }
  const spy = {
    query: async (sql: string, params?: unknown[]) => {
      got.asked++
      const r = await pool.query(sql, params)
      got.names = r.rows.map((x) => x['name'])
      return r
    },
  }
  const src = code.map((l) => l.replace(/^pool\.query/, 'await pool.query'))
  const joined = src.join('\n')
  const has = (name: string) => new RegExp(`const ${name}\\b`).test(joined)
  const all: Record<string, unknown> = { pool: spy, res, req: { query }, SORTS, COLS, sort: query['sort'], ...scope }
  const free = Object.fromEntries(Object.entries(all).filter(([k]) => !has(k)))
  const from = performance.now()
  await runCode(src, free).catch((e: Error) => { got.error = e.message })
  got.ms = performance.now() - from
  return got
}
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const forged = (id: string, tokens?: string[]) => {
  const q = question(id, 'forge')
  return fill(q.template, tokens ?? q.accepts[0]!)
}
const LIST = ['await pool.query(', '  `SELECT * FROM pitches ORDER BY ${sort}, id`);']
const slept = (g: Got) => g.ms >= NAP * 1000 * 0.9

describe('11.4 lính mới', () => {
  test('m1, p2e: tên cột trong $1 không báo lỗi và không xếp', async () => {
    const m1 = await hit(question('11-04-m1', 'trace').code!, {})
    expect(m1.error).toBeUndefined()
    expect(m1.names).toEqual(['Cỏ', 'Mây', 'Bão'])
    const q = question('11-04-p2e', 'spot')
    expect((await hit(q.code, {})).names).toEqual(['Cỏ', 'Mây', 'Bão'])
    expect((await hit(q.fixedCode, {})).names).toEqual(['Mây', 'Bão', 'Cỏ'])
  })
  test('m3, m6: dán thẳng sort thì pg_sleep chạy, bản sửa thì chặn', async () => {
    const q = question('11-04-m3', 'spot')
    const bad = await hit(q.code, { sort: SLEEP })
    expect([bad.status, bad.asked, slept(bad)]).toEqual([200, 1, true])
    expect(bad.names).toEqual(['Cỏ', 'Mây', 'Bão'])
    const good = await hit(q.fixedCode, { sort: SLEEP })
    expect([good.status, good.asked, slept(good)]).toEqual([400, 0, false])
    const m6 = await hit(question('11-04-m6', 'trace').code!, { sort: SLEEP })
    expect(slept(m6)).toBe(true)
    expect(m6.names).toHaveLength(3)
  })
  test('m5: giá trị qua $1 thì được, chiều xếp qua $1 thì sai cú pháp', async () => {
    expect((await pool.query('SELECT * FROM pitches WHERE price <= $1', ['20'])).rows).toHaveLength(2)
    await expect(pool.query('SELECT * FROM pitches ORDER BY price $1', ['DESC'])).rejects.toThrow('syntax error at or near "$1"')
  })
  test('m8: chỉ phép chọn giữa hai chữ viết sẵn mới giữ dir sạch', async () => {
    const q = question('11-04-m8', 'parry')
    const evil = `, ${SLEEP}`
    for (const o of q.options) {
      const dir = await runCode([o], { req: { query: { order: evil } } }, 'dir')
      expect(['ASC', 'DESC'].includes(dir as string)).toBe(o === q.answer)
      const g = await hit([o, 'await pool.query(`SELECT * FROM pitches ORDER BY price ${dir}`);'], { order: evil })
      expect(slept(g)).toBe(o !== q.answer)
    }
  })
})

describe('11.4 pha rèn', () => {
  test('p1a, p1b, p1e: tên lạ 400 và không hỏi, tên đúng thì xếp', async () => {
    for (const id of ['11-04-p1a', '11-04-p1b', '11-04-p1e']) {
      const code = forged(id)
      const full = code.join().includes('pool.query') ? code : [...code, ...LIST]
      const bad = await hit(full, { sort: 'nope' })
      expect([id, bad.status, bad.asked]).toEqual([id, 400, 0])
      expect((await hit(full, { sort: 'price' })).names).toEqual(['Mây', 'Bão', 'Cỏ'])
    }
    expect((await hit([...forged('11-04-p1e'), ...LIST], {})).names).toEqual(['Bão', 'Cỏ', 'Mây'])
    expect((await hit(forged('11-04-p1b', ['SORTS.includes(sort)', 'sort']), { sort: 'price' })).status).toBe(400)
  })
  test('p1c: max qua $1, cột qua ${sort}', async () => {
    const g = await hit(forged('11-04-p1c'), { sort: 'price', max: '20' })
    expect(g.names).toEqual(['Mây', 'Bão'])
    expect((await hit(forged('11-04-p1c', ['$2', '${sort}']), { sort: 'price', max: '20' })).error).toBeDefined()
  })
  test('p1d, s6b, p3d: hai chiều xếp, chữ lạ thành ASC', async () => {
    const run = [...forged('11-04-p1d'), 'await pool.query(sql);']
    expect((await hit(run, { order: 'desc' })).names).toEqual(['Cỏ', 'Bão', 'Mây'])
    expect((await hit(run, { order: SLEEP })).names).toEqual(['Mây', 'Bão', 'Cỏ'])
    expect(await runCode(forged('11-04-s6b'), { req: { query: { order: 'desc' } } }, 'dir')).toBe('DESC')
    const p3d = question('11-04-p3d', 'trace')
    expect(await runCode(p3d.code!, { req: { query: { order: 'pg_sleep' } } }, 'dir')).toBe(p3d.answer)
  })
  test('p1g: cột để lọc qua danh sách, chữ tìm qua $1', async () => {
    const code = forged('11-04-p1g')
    expect((await hit(code, {}, { col: 'city', q: 'Huế' })).names).toEqual(['Cỏ', 'Neil'])
    const bad = await hit(code, {}, { col: '1=1 OR name', q: 'x' })
    expect([bad.status, bad.asked]).toEqual([400, 0])
  })
  test('p1h: cả hai cách viết đều chặn staff_note', async () => {
    for (const ok of question('11-04-p1h', 'forge').accepts) {
      const g = await hit([...forged('11-04-p1h', ok), ...LIST], { sort: 'staff_note' })
      expect([g.status, g.asked]).toEqual([400, 0])
      expect((await hit([...forged('11-04-p1h', ok), ...LIST], { sort: 'name' })).names).toHaveLength(3)
    }
  })
  test('p1f, p2h, s6f: bài test trong đề chạy với server thật', async () => {
    let asked = 0
    const serve = (checkFirst: boolean) => {
      const app = quietExpress()
      app.get('/', async (req, res) => {
        const sort = String(req.query['sort'])
        if (checkFirst && !SORTS.includes(sort)) return res.sendStatus(400)
        asked++
        try {
          res.json((await pool.query(`SELECT * FROM pitches ORDER BY ${sort}`)).rows)
        } catch (e) {
          res.sendStatus((e as { code?: string }).code === '42703' ? 400 : 500)
        }
      })
      return app
    }
    const run = (code: string[], checkFirst: boolean) => {
      asked = 0
      // asked được đọc sau khi gửi, nên đưa vào dưới dạng một lần gọi.
      const src = code.map((l) => l.replace('expect(asked)', 'expect(asked())'))
      return withServer(serve(checkFirst), (send) => runCode(src, { expect, asked: () => asked, send: (p: string) => send(`/${p}`) }))
    }
    await run(forged('11-04-p1f'), true)
    await expect(run(forged('11-04-p1f'), false)).rejects.toThrow()
    // Chỉ đòi 400 thì code hỏi trước vẫn lọt.
    await run(forged('11-04-p1f').slice(0, 2), false)
    await run(forged('11-04-s6f'), true)
    const q = question('11-04-p2h', 'spot')
    await expect(run(q.code, true)).rejects.toThrow()
    await run(q.fixedCode, true)
  })
})

describe('11.4 pha soi', () => {
  test('mọi bản sai đều để pg_sleep tới database, bản sửa thì 400 và hỏi 0 lần', async () => {
    const attacks: Record<string, Record<string, string>> = {
      '11-04-p2a': { sort: SLEEP },
      '11-04-p2b': { sort: SLEEP },
      '11-04-p2d': { sort: `${SLEEP}, price` },
      '11-04-p2f': { sort: SLEEP },
      '11-04-p2g': { sort: SLEEP },
      '11-04-s6a': { sort: SLEEP },
    }
    for (const [id, query] of Object.entries(attacks)) {
      const q = question(id, 'spot')
      const bad = await hit(q.code, query)
      expect([id, bad.asked, slept(bad)]).toEqual([id, 1, true])
      const good = await hit(q.fixedCode, query)
      expect([id, good.status, good.asked]).toEqual([id, 400, 0])
      expect((await hit(q.fixedCode, { sort: 'price' })).names[0]).toBe(id === '11-04-s6a' ? 'Neil' : 'Mây')
    }
    expect((await hit(question('11-04-p2b', 'spot').code, { sort: SLEEP })).status).toBe(400)
  })
  test('p2c: order chưa kiểm thì lệnh lạ chui theo', async () => {
    const q = question('11-04-p2c', 'spot')
    const evil = { sort: 'price', order: `, ${SLEEP}` }
    expect(slept(await hit(q.code, evil))).toBe(true)
    const good = await hit(q.fixedCode, evil)
    expect([slept(good), good.names]).toEqual([false, ['Mây', 'Bão', 'Cỏ']])
  })
})

describe('11.4 pha đoán và phần học', () => {
  test('p3a, p3g: chặn trước, hỏi 0 lần', async () => {
    for (const [id, sort] of [['11-04-p3a', 'nope'], ['11-04-p3g', `price, ${SLEEP}`]] as const) {
      const g = await hit(question(id, 'trace').code!, { sort })
      expect([id, g.status, g.asked]).toEqual([id, 400, 0])
    }
  })
  test('p3b, m4, s6e: 42703 cũng ra 400, nhưng đã hỏi 1 lần', async () => {
    const g = await hit(question('11-04-p3b', 'trace').code!, { sort: 'nope' })
    expect([g.status, g.asked]).toEqual([400, 1])
    const evil = await hit(question('11-04-p3b', 'trace').code!, { sort: SLEEP })
    expect([evil.error, slept(evil)]).toEqual([undefined, true])
  })
  test('p3c, p3f: thứ tự đúng như đáp án', async () => {
    const c = question('11-04-p3c', 'trace')
    expect((await hit(c.code!, { sort: 'price' })).names.join(', ')).toBe(c.answer)
    const f = question('11-04-p3f', 'trace')
    expect((await hit(f.code!, {})).names.join(', ')).toBe(f.answer)
  })
  test('p3e: DESC trong $1 là sai cú pháp', async () => {
    const q = question('11-04-p3e', 'trace')
    const g = await hit(q.code!, {})
    expect(g.error).toContain(q.reveal[0])
  })
  test('phần học: s1, s5, s6', async () => {
    expect((await pool.query('SELECT name FROM dishes ORDER BY price')).rows.map((r) => r['name'])).toEqual(['chè', 'bánh', 'phở'])
    expect((await pool.query('SELECT name FROM dishes ORDER BY name')).rows.map((r) => r['name'])).toEqual(['bánh', 'chè', 'phở'])
    const c = await hit(question('11-04-s5c', 'spot').code, { sort: SLEEP })
    expect([c.status, c.asked]).toEqual([400, 0])
    expect((await hit(forged('11-04-s5d'), {})).names).toEqual(['Mây', 'Bão'])
    const e = question('11-04-s5e', 'trace')
    expect((await pool.query(e.code!.join('\n'))).rows.map((r) => r['name']).join(', ')).toBe(e.answer)
    const s6c = question('11-04-s6c', 'trace')
    expect(await runCode(s6c.code!, { req: { query: {} } }, 'sort')).toBe(s6c.answer)
    const s6d = question('11-04-s6d', 'trace').code!
    expect(await runCode(s6d.slice(0, 2), {}, s6d[2])).toBe(false)
  })
  test('màn có đủ câu', () => {
    expect(level.minions).toHaveLength(8)
    expect(level.phases.map((p) => p.pool.length)).toEqual([8, 8, 7])
    expect(allQuestions.filter((q) => q.id.startsWith('11-04-'))).toHaveLength(8 + 23 + 12 + 12)
  })
})
