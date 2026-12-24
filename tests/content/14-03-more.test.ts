import { beforeEach, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w14/14-03'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => all.find((x) => x.id === `14-03-${id}` && x.kind === kind) as QuestionOf<K>

const { db } = await database('')
/** PGlite đếm dòng ghi bằng affectedRows; `pg` thật gọi là rowCount. */
const pool = {
  query: async (sql: string, params?: unknown[]) => {
    const r = await db.query<Record<string, unknown>>(sql, params)
    return { rows: r.rows, rowCount: r.rows.length || (r.affectedRows ?? 0) }
  },
}
const UNIQUE = 'CREATE TABLE payments (txn TEXT UNIQUE, amount INT)'
const LOOSE = 'CREATE TABLE payments (txn TEXT, amount INT)'
const reset = (sql = '') => db.exec(`DROP TABLE IF EXISTS payments, orders, wallets; ${sql}`)
const count = async () => (await pool.query('SELECT * FROM payments')).rows.length
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}

let vi = { xu: 0 }
const congXu = async (n: number) => void (vi.xu += n)
const ghiPhieu = (txn: string) => pool.query('INSERT INTO payments (txn) VALUES ($1) ON CONFLICT (txn) DO NOTHING', [txn])
const ghiMoi = async (txn: string) => (await ghiPhieu(txn)).rowCount === 1
const ghiTran = (txn: string) => pool.query('INSERT INTO payments (txn) VALUES ($1)', [txn])
const daCo = async (txn: string) => (await pool.query('SELECT * FROM payments WHERE txn = $1', [txn])).rows.length > 0
const scope = (over: Record<string, unknown> = {}) => ({ pool, congXu, ghiPhieu, txn: 'T1', randomUUID: () => crypto.randomUUID(), req: { query: { txn: 'T1', amount: 50 } }, ...over })
/** Bọc trong { } để đề được tự khai báo lại txn, amount. */
const run = (code: string[], over = {}) => runCode(['{', ...code, '}'], scope(over))
const twice = async (code: string[], over = {}) => {
  await run(code, over)
  await run(code, over)
}
const race = (code: string[]) => Promise.allSettled([run(code), run(code)])

beforeEach(async () => {
  vi = { xu: 0 }
  await reset(UNIQUE)
})

describe('14.3 đếm dòng bằng SQL thuần', () => {
  test.each(['m4', 'p1b', 'p1f', 's6a'])('%s', async (id) => {
    await reset(q(id, 'trace').code!.join('\n'))
    expect(String(await count())).toBe(q(id, 'trace').answer)
  })
  test('p1c INSERT trần gặp mã trùng thì lỗi', async () => {
    await expect(reset(q('p1c', 'trace').code!.join('\n'))).rejects.toThrow(/duplicate key/)
  })
  test('m8 SET status lặp ba lần vẫn là paid', async () => {
    await reset("CREATE TABLE orders (id int, status text); INSERT INTO orders VALUES (1, 'placed')")
    for (let i = 0; i < 3; i++) await db.exec(q('m8', 'trace').code!.join('\n'))
    expect((await pool.query('SELECT status FROM orders')).rows).toEqual([{ status: 'paid' }])
  })
  test('p1g cộng dồn hai lần', async () => {
    await reset("CREATE TABLE wallets (owner text, coins int); INSERT INTO wallets VALUES ('ha', 10)")
    for (let i = 0; i < 2; i++) await db.exec(q('p1g', 'trace').code!.join('\n'))
    expect(String((await pool.query('SELECT coins FROM wallets')).rows[0]!['coins'])).toBe(q('p1g', 'trace').answer)
  })
  test('p2g chỉ mảnh đúng là idempotent', async () => {
    const f = q('p2g', 'forge')
    const run = async (token: string, times: number) => {
      await reset("CREATE TABLE orders (id int, status text, times int, total int); INSERT INTO orders VALUES (1, 'placed', 0, 190)")
      for (let i = 0; i < times; i++) await db.exec(fill(f.template, [token]).join('\n'))
      return (await pool.query('SELECT * FROM orders')).rows
    }
    for (const t of f.tokens) {
      const same = JSON.stringify(await run(t, 1)) === JSON.stringify(await run(t, 10))
      expect(same, t).toBe(t === f.accepts[0]![0])
    }
  })
})

describe('14.3 đoán kết quả code JavaScript', () => {
  test.each(['s1b', 's2c'])('%s', async (id) => {
    expect(String(await runCode(q(id, 'trace').code!, {}, 'xu'))).toBe(q(id, 'trace').answer)
  })
  test.each(['p1a', 'p1d', 'p1h'])('%s', async (id) => {
    expect(String(await runCode(q(id, 'trace').code!, scope({ xu: 0 }), 'xu'))).toBe(q(id, 'trace').answer)
  })
  test('s3a T1, T1, T2 ra hai dòng', async () => {
    for (const t of ['T1', 'T1', 'T2']) await ghiPhieu(t)
    expect(String(await count())).toBe(q('s3a', 'trace').answer)
  })
  test('s5c lần hai rowCount 0, p1e RETURNING rỗng', async () => {
    await ghiPhieu('T1')
    expect(String(await runCode(q('s5c', 'trace').code!, scope(), 'r.rowCount'))).toBe(q('s5c', 'trace').answer)
    expect(String(await runCode(q('p1e', 'trace').code!, scope(), 'r.rows.length'))).toBe(q('p1e', 'trace').answer)
  })
  test('s5f RETURNING: phiếu mới có dòng, tiếng vang thì rỗng', async () => {
    const sql = q('s5f', 'parry').code!.join('\n')
    expect((await pool.query(sql, ['T1'])).rows).toEqual([{ txn: 'T1' }])
    expect((await pool.query(sql, ['T1'])).rows).toEqual([])
  })
  test('s6f DO UPDATE đếm là một dòng', async () => {
    await ghiPhieu('T1')
    expect((await pool.query(q('s6f', 'parry').code!.join('\n'))).rowCount).toBe(1)
    expect(await count()).toBe(1)
  })
  test('s6d và p2h: không có UNIQUE', async () => {
    await reset(LOOSE)
    for (let i = 0; i < 2; i++) await pool.query("INSERT INTO payments (txn) VALUES ('T1') ON CONFLICT DO NOTHING")
    expect(await count()).toBe(2)
    await expect(ghiPhieu('T1')).rejects.toThrow(/no unique or exclusion constraint/)
  })
})

describe('14.3 hai request cùng lúc', () => {
  test('p3b, s6e nhìn trước rồi mới ghi thì cộng đôi; chạy lần lượt thì không', async () => {
    for (const id of ['p3b', 's6e']) {
      const t = q(id, 'trace')
      await reset(LOOSE)
      expect(String(await runCode(t.code!, { daCo, ghiSo: ghiTran, xu: 0 }, 'xu'))).toBe(t.answer)
      await reset(LOOSE)
      const oneByOne = t.code!.join('\n').replace(/await Promise\.all\(\s*\[(nap\('\w+'\)),\s*(nap\('\w+'\))\]\);?/, 'await $1; await $2;')
      expect(await runCode([oneByOne], { daCo, ghiSo: ghiTran, xu: 0 }, 'xu')).toBe(Number(t.answer) / 2)
    }
  })
  test('p3c, s4b, s4c ghi thẳng vào cột UNIQUE thì chỉ cộng một lần', async () => {
    const xu = String(await runCode(q('p3c', 'trace').code!, { ghiMoi, xu: 0 }, 'xu'))
    expect(xu).toBe(q('p3c', 'trace').answer)
    expect(xu).toBe(q('s4c', 'trace').answer)
    expect(await count()).toBe(1)
  })
  test('p3a bản sai cộng đôi, bản sửa cộng một lần', async () => {
    const s = q('p3a', 'spot')
    await reset(LOOSE)
    await race(s.code)
    expect(vi.xu).toBe(100)
    vi.xu = 0
    await reset(UNIQUE)
    await race(s.fixedCode)
    expect(vi.xu).toBe(50)
  })
  test('p3d cùng code đó trên cột UNIQUE: một được, một lỗi trùng khoá', async () => {
    const r = await race(q('p3a', 'spot').code)
    expect(r.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(String((r.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason)).toMatch(/duplicate key/)
    expect(vi.xu).toBe(50)
  })
})

describe('14.3 tìm dòng sai: cùng thông báo tới hai lần', () => {
  const guiThu = async () => {}
  test.each([['m3', 100], ['p3e', 100], ['p3f', 100], ['s6b', 100]] as const)('%s bản sai cộng đôi, bản sửa thì không', async (id, bad) => {
    const s = q(id, 'spot')
    await twice(s.code, { guiThu })
    expect(vi.xu).toBe(bad)
    vi.xu = 0
    await reset(UNIQUE)
    await twice(s.fixedCode, { guiThu })
    expect(vi.xu).toBe(50)
    expect(await count()).toBe(1)
  })
  test('s5e bản sai bỏ quên phiếu mới, cộng cho tiếng vang', async () => {
    const s = q('s5e', 'spot')
    await run(s.code)
    expect(vi.xu).toBe(0)
    await run(s.code)
    expect(vi.xu).toBe(50)
    vi.xu = 0
    await reset(UNIQUE)
    await run(s.fixedCode)
    expect(vi.xu).toBe(50)
  })
  test('m7 mã tự bịa thì ba dòng', async () => {
    const s = q('m7', 'spot')
    for (let i = 0; i < 3; i++) await run(s.code)
    expect(await count()).toBe(3)
    await reset(UNIQUE)
    for (let i = 0; i < 3; i++) await run(s.fixedCode)
    expect(await count()).toBe(1)
  })
})

describe('14.3 lắp code', () => {
  test('p2a, s5d, p2b lệnh SQL ghép xong chạy được và bỏ qua mã trùng', async () => {
    const a = q('p2a', 'forge')
    const [create, insert] = fill(a.template, a.accepts[0]!).join('\n').split(/(?<=\);)\n/)
    await reset(create!)
    for (let i = 0; i < 2; i++) await pool.query(insert!, ['T1', 50])
    expect(await count()).toBe(1)
    for (const wrong of [['UNIQUE', 'amount'], ['NOT NULL', 'txn']]) {
      const [c, ins] = fill(a.template, wrong).join('\n').split(/(?<=\);)\n/)
      await reset(c!)
      await expect(pool.query(ins!, ['T1', 50])).rejects.toThrow()
    }
    await reset(UNIQUE)
    const d = q('s5d', 'forge')
    for (let i = 0; i < 2; i++) await pool.query(fill(d.template, d.accepts[0]!).join('\n'), ['T1'])
    expect(await count()).toBe(1)
    const b = q('p2b', 'forge')
    const sql = fill(b.template, b.accepts[0]!).join('\n')
    expect((await pool.query(sql, ['T9'])).rows).toEqual([{ txn: 'T9' }])
    expect((await pool.query(sql, ['T9'])).rows).toEqual([])
  })
  test('p2c chỉ mã của cổng mới nhận ra tiếng vang', async () => {
    const f = q('p2c', 'forge')
    await twice(fill(f.template, f.accepts[0]!), { amount: 50 })
    expect(await count()).toBe(1)
    await reset(UNIQUE)
    await twice(fill(f.template, ['randomUUID()', 'amount']), { amount: 50 })
    expect(await count()).toBe(2)
  })
  test('m5, s6c, p2d, p2f cộng đúng một lần, trả lời lần nào cũng như nhau', async () => {
    const replies: unknown[] = []
    const res = { json: (x: unknown) => void replies.push(x) }
    for (const id of ['m5', 's6c', 'p2d', 'p2f']) {
      const f = q(id, 'forge')
      vi.xu = 0
      await reset(UNIQUE)
      const code = fill(f.template, f.accepts[0]!)
      await twice(id === 'p2f' ? ['const r = await ghiPhieu(txn);', ...code] : code, { ghiSo: ghiMoi, res })
      expect(vi.xu, id).toBe(50)
    }
    // p2d trả lời cả hai lần; p2f trong đề chỉ có nhánh tiếng vang trả lời.
    expect(replies).toEqual(Array.from({ length: 3 }, () => ({ status: 'paid' })))
  })
  test('p2e test gửi hai lần: app đúng qua, app cộng đôi rớt', async () => {
    const f = q('p2e', 'forge')
    const code = fill(f.template, f.accepts[0]!)
    const good = async (t: string) => { if (await ghiMoi(t)) await congXu(50) }
    const bad = async (t: string) => { await ghiPhieu(t); await congXu(50) }
    await runCode(code, { guiThongBao: good, demDong: count, vi, expect })
    vi.xu = 0
    await reset(UNIQUE)
    await expect(runCode(code, { guiThongBao: bad, demDong: count, vi, expect })).rejects.toThrow()
  })
})
