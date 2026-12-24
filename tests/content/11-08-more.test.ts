import { PGlite } from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w11/11-08'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const KEYED = 'CREATE TABLE pitches (id int PRIMARY KEY, name text);'
const AUTO = 'CREATE TABLE pitches (id int GENERATED ALWAYS AS IDENTITY, name text);'
const BOOKED = "CREATE TABLE bookings (id int PRIMARY KEY, customer text); INSERT INTO bookings VALUES (1, 'Hà'), (2, 'Minh');"

const db = await PGlite.create()
/** Chạy lần lượt từng đoạn SQL trên một database vừa dọn trống. Trả mã lỗi của từng đoạn ('ok' nếu êm).
 *  Dùng chung một PostgreSQL vì dựng cái mới mất vài giây khi máy bận: xong lượt này mới gọi play lần nữa. */
async function play(...steps: string[]) {
  await db.exec('ROLLBACK; DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
  const codes: string[] = []
  for (const s of steps) {
    try { await db.exec(s); codes.push('ok') } catch (e) { codes.push((e as { code: string }).code) }
  }
  const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows
  return { db, codes, rows, names: async () => (await rows('SELECT name FROM pitches ORDER BY id, name')).map((r) => r.name) }
}
const fill = (q: QuestionOf<'forge'>, tokens: string[]) => {
  let i = 0
  return q.template.join('\n').replace(/▢/g, () => tokens[i++]!)
}
/** Mọi cách xếp n mảnh khác nhau vào chỗ trống. */
const picks = (xs: string[], n: number): string[][] => (n === 0 ? [[]] : xs.flatMap((x) => picks(xs.filter((y) => y !== x), n - 1).map((p) => [x, ...p])))
/** Chỉ đúng những đáp án khai báo mới qua được bài thử. */
async function onlyAccepted(id: string, works: (code: string) => Promise<boolean>) {
  const q = question(id, 'forge')
  const good: string[] = []
  for (const p of picks(q.tokens, q.accepts[0]!.length)) if (await works(fill(q, p))) good.push(p.join(' '))
  expect(good.sort()).toEqual(q.accepts.map((a) => a.join(' ')).sort())
}
const sql = (id: string, kind: 'trace' | 'spot' | 'parry') => question(id, kind).code!.join('\n')

describe('11.8 rèn seed', { timeout: 60_000 }, () => {
  test('p1a: chạy được trên database trống và chạy lại vẫn ba dòng', () => onlyAccepted('11-08-p1a', async (c) => {
    const w = await play(c, c)
    return w.codes.join() === 'ok,ok' && (await w.names()).length === 3
  }))
  test('p1b: trùng thì bỏ qua', () => onlyAccepted('11-08-p1b', async (c) => (await play(KEYED, c, c)).codes.join() === 'ok,ok,ok'))
  test('p1d và p1g: migration giữ dòng cũ', async () => {
    await onlyAccepted('11-08-p1d', async (c) => {
      const w = await play(BOOKED, c)
      return w.codes[1] === 'ok' && (await w.rows('SELECT * FROM bookings')).every((r) => 'phone' in r)
    })
    await onlyAccepted('11-08-p1g', async (c) => {
      const w = await play(BOOKED, c)
      return w.codes[1] === 'ok' && (await w.rows('SELECT paid FROM bookings')).every((r) => r.paid === false)
    })
  })
  test('p1e và s6c: gỡ bảng đang trỏ trước', async () => {
    const chain = 'CREATE TABLE pitches (id int PRIMARY KEY); CREATE TABLE bookings (id int PRIMARY KEY, p int REFERENCES pitches);'
    await onlyAccepted('11-08-p1e', async (c) => (await play(`${chain} CREATE TABLE payments (b int REFERENCES bookings);`, c)).codes[1] === 'ok')
    await onlyAccepted('11-08-s6c', async (c) => (await play(chain, c)).codes[1] === 'ok')
  })
  test('p1h: nhổ rồi gieo', () => onlyAccepted('11-08-p1h', async (c) => {
    const w = await play(KEYED, c, c)
    return w.codes.join() === 'ok,ok,ok' && (await w.names()).length === 2
  }))
  test('p1f, p3f, s6e: test phải đòi đúng ba', async () => {
    const bad = "INSERT INTO pitches (name) VALUES ('A'), ('B'), ('C');"
    const verdict = async (code: string, seedSql: string) => {
      const { db } = await play(AUTO)
      let open = true
      const pool = {
        query: (s: string) => (open ? db.query(s) : Promise.reject(new Error('Cannot use a pool after calling end'))),
        end: async () => { open = false },
      }
      try { await runCode([code], { seed: () => db.exec(seedSql), pool, assert }); return 'xanh' } catch { return 'đỏ' }
    }
    const good = `DELETE FROM pitches; ${bad}`
    await onlyAccepted('11-08-p1f', async (c) => (await verdict(c, good)) === 'xanh' && (await verdict(c, bad)) === 'đỏ')
    const q = question('11-08-p3f', 'spot')
    expect(await verdict(q.code.join('\n'), bad)).toBe('xanh')
    expect(await verdict(q.fixedCode.join('\n'), bad)).toBe('đỏ')
    expect(await verdict(q.fixedCode.join('\n'), good)).toBe('xanh')
    const e = question('11-08-s6e', 'parry')
    for (const o of e.options) {
      const run = runCode([o], { rows: [1, 2, 3, 4, 5, 6], assert, console: { log() {} } })
      if (o === e.answer) await expect(run).rejects.toThrow()
      else await run
    }
  })
})

describe('11.8 đếm sau khi gieo', { timeout: 60_000 }, () => {
  test('p2a, s6b: id tự nhảy thì mọc đôi trong im lặng', async () => {
    for (const id of ['11-08-p2a', '11-08-s6b']) {
      const w = await play(AUTO, sql(id, 'trace'), sql(id, 'trace'))
      expect(w.codes).toEqual(['ok', 'ok', 'ok'])
      expect(String((await w.names()).length)).toBe(question(id, 'trace').answer)
    }
  })
  test('p2b, s5d: dọn rồi gieo thì luôn hai', async () => {
    const b = sql('11-08-p2b', 'trace')
    const w = await play(KEYED, "INSERT INTO pitches SELECT n, 'x' FROM generate_series(1, 50) n;", b, b, b)
    expect(w.codes.every((c) => c === 'ok')).toBe(true)
    expect(await w.names()).toEqual(['A', 'B'])
    const s = sql('11-08-s5d', 'trace')
    expect((await (await play(KEYED, s, s)).names()).length).toBe(2)
  })
  test('p2c, m5: id viết cứng thì báo trùng khoá, bảng vẫn hai dòng', async () => {
    const w = await play(KEYED, sql('11-08-p2c', 'trace'), sql('11-08-p2c', 'trace'))
    expect(w.codes).toEqual(['ok', 'ok', '23505'])
    expect((await w.names()).length).toBe(2)
  })
  test('p2d, p2e, s5f: DO NOTHING bỏ qua dòng đã có', async () => {
    const d = sql('11-08-p2d', 'trace')
    const w = await play(KEYED, d, 'DELETE FROM pitches WHERE id = 2;', d)
    expect((await w.names()).join(', ')).toBe(question('11-08-p2d', 'trace').answer)
    const e = sql('11-08-p2e', 'trace')
    const z = await play(KEYED, e, "UPDATE pitches SET name = 'Z' WHERE id = 1;", e)
    expect(z.codes.every((c) => c === 'ok')).toBe(true)
    expect(await z.names()).toEqual(['Z'])
    const f = sql('11-08-s5f', 'parry')
    const again = await play(KEYED, f, f)
    expect(again.codes).toEqual(['ok', 'ok', 'ok'])
    expect(await again.names()).toEqual(['A'])
  })
  test('p2g: IF NOT EXISTS không thêm cột vào bảng đã có', async () => {
    const w = await play(KEYED, "INSERT INTO pitches VALUES (1, 'A');", sql('11-08-p2g', 'trace'))
    expect(w.codes[2]).toBe('ok')
    expect(Object.keys((await w.rows('SELECT * FROM pitches'))[0]!).join(', ')).toBe('id, name')
  })
  test('p2h, s5c: ADD COLUMN giữ dòng cũ, ô mới là null', async () => {
    const w = await play(BOOKED, sql('11-08-p2h', 'trace'))
    expect(await w.rows('SELECT customer, phone FROM bookings ORDER BY id')).toEqual([{ customer: 'Hà', phone: null }, { customer: 'Minh', phone: null }])
  })
  test('s5a: IF EXISTS không báo lỗi khi chưa có bảng', async () => {
    expect((await play('DROP TABLE IF EXISTS pitches;', 'DROP TABLE pitches;')).codes).toEqual(['ok', '42P01'])
  })
})

describe('11.8 địa chỉ database', () => {
  /** Bật server với env cho trước: trả địa chỉ đã mở, hoặc «dừng». */
  async function boot(code: string[] | string, env: Record<string, string>) {
    const opened: (string | undefined)[] = []
    const Pool = function (o: { connectionString?: string }) { opened.push(o.connectionString) }
    const scope = { process: { env }, Pool, module: {}, app: { listen() {} }, console: { log() {} } }
    try { await runCode([code].flat(), scope) } catch (e) { expect(String(e)).toContain('No URL'); return 'dừng' }
    return opened[0]
  }
  const env = { DATABASE_URL: 'postgres://right/db' }

  test('p3b, p3d, s6a: bản sai vẫn chạy khi thiếu địa chỉ, bản đúng thì dừng', async () => {
    for (const [id, wrong] of [['11-08-p3b', 'postgres://an:123@old/db'], ['11-08-p3d', undefined], ['11-08-s6a', 'postgres://old/db']] as const) {
      const q = question(id, 'spot')
      expect(await boot(q.code, {})).toBe(wrong)
      expect(await boot(q.fixedCode, {})).toBe('dừng')
      expect(await boot(q.fixedCode, env)).toBe(env.DATABASE_URL)
    }
  })
  test('p1c, s5e: chỉ một cách ghép dừng đúng lúc', async () => {
    await onlyAccepted('11-08-p1c', async (c) => {
      try { return (await boot(c, {})) === 'dừng' && (await boot(c, env)) === env.DATABASE_URL } catch { return false }
    })
    const q = question('11-08-s5e', 'forge')
    const code = fill(q, q.accepts[0]!)
    expect(await boot(code, {})).toBe('dừng')
    expect(await boot(code, env)).toBeUndefined()
  })
  test('p2f, s5b: thiếu biến thì || lấy địa chỉ cũ', async () => {
    const q = question('11-08-p2f', 'trace')
    const printed: string[] = []
    await runCode(q.code!, { process: { env: {} }, console: { log: (x: string) => printed.push(x) } })
    expect(printed).toEqual([q.answer])
    expect(await runCode(question('11-08-s5b', 'parry').code!, { process: { env } }, 'url')).toBe(env.DATABASE_URL)
  })
})

describe('11.8 tìm dòng sai', { timeout: 60_000 }, () => {
  const twice = async (code: string[]) => play(code.join('\n'), code.join('\n'))
  test('p3a: lần hai trùng khoá, bản sửa thì không', async () => {
    const q = question('11-08-p3a', 'spot')
    expect((await twice(q.code)).codes).toEqual(['ok', '23505'])
    const w = await twice(q.fixedCode)
    expect(w.codes).toEqual(['ok', 'ok'])
    expect(await w.names()).toEqual(['A', 'B'])
  })
  test('p3e: lần hai không gỡ được bảng đang bị trỏ tới', async () => {
    const q = question('11-08-p3e', 'spot')
    expect((await twice(q.code)).codes).toEqual(['ok', '2BP01'])
    expect((await twice(q.fixedCode)).codes).toEqual(['ok', 'ok'])
  })
  test('p3c, s6d: dựng lại bảng thì mất booking, ALTER thì còn', async () => {
    for (const id of ['11-08-p3c', '11-08-s6d']) {
      const q = question(id, 'spot')
      const left = async (code: string[]) => {
        const w = await play(BOOKED, code.join('\n'))
        expect(w.codes[1]).toBe('ok')
        return (await w.rows('SELECT phone FROM bookings')).length
      }
      expect(await left(q.code)).toBe(0)
      expect(await left(q.fixedCode)).toBe(2)
    }
  })
  test('p3g, m7, s6f: mảng mất khi khởi động lại, database thì còn', async () => {
    const m = question('11-08-m7', 'trace').code!
    expect(await runCode([...m, "addPitch('C');"], {}, 'count()')).toBe(3)
    expect(await runCode(m, {}, 'count()')).toBe(2)
    const s = question('11-08-s6f', 'trace')
    expect(await runCode(s.code!.slice(0, 1), {}, "pitches.join(', ')")).toBe(s.answer)

    const q = question('11-08-p3g', 'spot')
    const { db, rows } = await play('CREATE TABLE pitches (name text);')
    const pitches: string[] = []
    await runCode([...q.code, "await addPitch('C');"], { pitches })
    expect(pitches).toEqual(['C'])
    expect(await rows('SELECT name FROM pitches')).toEqual([])
    await runCode([...q.fixedCode, "await addPitch('C');"], { pool: { query: (t: string, p: unknown[]) => db.query(t, p) } })
    expect(await rows('SELECT name FROM pitches')).toEqual([{ name: 'C' }])
  })
})
