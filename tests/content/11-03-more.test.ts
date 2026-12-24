import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w11/11-03'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, runCode } from './helpers'

const { db, pool } = await database(`
  CREATE TABLE players (id int PRIMARY KEY, name text, height int);
  INSERT INTO players VALUES (1, 'Minh', 140), (2, 'Hà', 150), (3, 'Tùng', 140), (4, 'Lan', 150);
  CREATE TABLE pitches (id int PRIMARY KEY, name text, price int);
  INSERT INTO pitches VALUES (1, 'Cỏ Mây', 200), (2, 'A_1', 100), (3, 'Giảm 50%', 100), (4, 'AB1', 200);
  CREATE TABLE photos (id int PRIMARY KEY, name text);
  INSERT INTO photos VALUES (1, 'Đội Cỏ'), (2, 'Thắng 100%'), (3, 'Áo_7'), (4, 'Áo 7');
  CREATE TABLE bookings (id int PRIMARY KEY, team text, day int);
  INSERT INTO bookings VALUES (3, 'Cỏ', 5), (1, 'Cỏ', 5), (2, 'Bão', 9);
`)

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function q<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const found = all.find((x) => x.id === `11-03-${id}`)
  if (found?.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}

type Row = Record<string, unknown>
const isJs = (code: string[]) => code.some((l) => l.includes('pool.query'))

/** Chạy nguyên văn code trong đề rồi hoàn tác. `touch` là các id bị sửa trước, để đổi chỗ nằm trên đĩa. */
async function run(code: string[], scope: Row = {}, touch = ''): Promise<Row[]> {
  await db.exec('BEGIN')
  try {
    if (touch) await db.exec(touch)
    if (!isJs(code)) return (await db.exec(code.join('\n'))).at(-1)!.rows as Row[]
    let last: Row[] = []
    const spy = { query: async (sql: string, params?: unknown[]) => { const r = await pool.query(sql, params); last = r.rows; return r } }
    const body = code.filter((l) => !l.startsWith('--')).map((l) => l.replace(/^pool\.query/, 'await pool.query'))
    await runCode(body, { pool: spy, res: { json: () => {} }, ...scope })
    return last
  } finally {
    await db.exec('ROLLBACK')
  }
}
const ids = (rows: Row[]) => rows.map((r) => r['id']).join(', ')
const names = (rows: Row[]) => rows.map((r) => r['name'])
const lay = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const forge = (id: string, scope?: Row, tokens?: string[]) => run(lay(q(id, 'forge').template, tokens ?? q(id, 'forge').accepts[0]!), scope)
const rewrite = (table: string, id: number) => `UPDATE ${table} SET name = name WHERE id = ${id};`
const rewriteBooking = (id: number) => `UPDATE bookings SET team = team WHERE id = ${id};`
const twins = "UPDATE pitches SET name = 'Sinh đôi' WHERE price = 100;"

describe('11.3 thứ tự', () => {
  test('bảng không ORDER BY: dòng vừa sửa nhảy xuống cuối, đúng như thẻ học', async () => {
    const change = 'UPDATE players SET height = 160 WHERE id = 1;'
    expect(names(await run(['SELECT * FROM players'], {}, change))).toEqual(['Hà', 'Tùng', 'Lan', 'Minh'])
    expect(names(await run(['SELECT * FROM players ORDER BY id'], {}, change))).toEqual(['Minh', 'Hà', 'Tùng', 'Lan'])
    expect(ids(await run(['SELECT * FROM pitches'], {}, 'UPDATE pitches SET price = 250 WHERE id = 1;'))).toBe('2, 3, 4, 1')
  })

  test.each(['m5', 'p3a', 'p3b', 'p3f', 's3b', 's5d'])('%s ra đúng dãy id', async (id) => {
    expect(ids(await run(q(id, 'trace').code!))).toBe(q(id, 'trace').answer)
  })

  test('s6f và s2b: người đứng đầu', async () => {
    expect(names(await run(q('s6f', 'trace').code!))[0]).toBe(q('s6f', 'trace').answer)
    const rows = await run(q('s2b', 'trace').code!, {}, "DELETE FROM players; INSERT INTO players VALUES (1, 'Lan', 150), (2, 'Minh', 140), (3, 'Nam', 160);")
    expect(names(rows)).toEqual(['Minh', 'Lan', 'Nam'])
  })

  test('p3g và p1b: bằng giá thì dòng đầu tuỳ chỗ nằm trên đĩa', async () => {
    const { code } = q('p3g', 'trace')
    expect(ids(await run(code!))).toBe('2')
    expect(ids(await run(code!, {}, rewrite('pitches', 2)))).toBe('3')
    const spot = q('p1b', 'spot')
    expect(ids(await run(spot.code, {}, rewrite('pitches', 2)))).toBe('3')
    expect(ids(await run(spot.fixedCode, {}, rewrite('pitches', 2)))).toBe('2')
  })

  // Hai lần sửa sổ khác nhau làm các dòng hoà nhau nằm ngược nhau trên đĩa.
  test.each([
    ['p1c', rewriteBooking(3), rewriteBooking(1)],
    ['p1g', twins + rewrite('pitches', 2), twins + rewrite('pitches', 3)],
    ['s5f', rewrite('players', 1), rewrite('players', 3)],
    ['s6a', rewrite('players', 1), rewrite('players', 3)],
  ])('%s: bản sai ra hai thứ tự, bản đúng chỉ một', async (id, one, two) => {
    const spot = q(id, 'spot')
    expect(ids(await run(spot.code, {}, one))).not.toBe(ids(await run(spot.code, {}, two)))
    expect(ids(await run(spot.fixedCode, {}, one))).toBe(ids(await run(spot.fixedCode, {}, two)))
  })

  test('p1a: sửa giá xong danh sách đảo, bản đúng đứng yên', async () => {
    const spot = q('p1a', 'spot')
    const inner = (code: string[]) => code.slice(1, -1)
    expect(ids(await run(inner(spot.code), {}, rewrite('pitches', 1)))).toBe('2, 3, 4, 1')
    expect(ids(await run(inner(spot.fixedCode), {}, rewrite('pitches', 1)))).toBe('1, 2, 3, 4')
  })

  test('p1h: DESC chỉ áp dụng cho cột ngay trước nó', async () => {
    expect(ids(await run(q('p1h', 'spot').code))).toBe('3, 2, 4, 1')
    expect(ids(await run(q('p1h', 'spot').fixedCode))).toBe('1, 4, 2, 3')
  })

  test('các câu lắp luật xếp hàng', async () => {
    expect(ids(await forge('p2a'))).toBe('1, 3, 2, 4')
    expect(ids(await forge('p2b'))).toBe('1, 4, 2, 3')
    expect(ids(await forge('p2c'))).toBe('2, 3, 1, 4')
    expect(ids(await forge('p2f'))).toBe('2, 1')
    expect(ids(await forge('p2g'))).toBe('1, 2, 3, 4')
    expect(names(await forge('s5c')).length).toBe(4)
    expect(ids(await forge('s6c'))).toBe('2, 4, 1')
    await expect(forge('p2c', {}, ['ORDER BY', 'WHERE'])).rejects.toThrow()
  })
})

describe('11.3 joker trong ILIKE', () => {
  test.each([['p1d'], ['p1e'], ['s6b']])('%s: gõ %% ra hết, escape rồi thì chỉ ra tên có dấu %%', async (id) => {
    const spot = q(id, 'spot')
    const scope = { q: '%', req: { query: { q: '%' } } }
    const go = (code: string[]) => run(code, code.some((l) => l.startsWith('const q')) ? { req: scope.req } : { q: '%' })
    expect(await go(spot.code)).toHaveLength(4)
    expect(names(await go(spot.fixedCode))).toEqual([id === 's6b' ? 'Thắng 100%' : 'Giảm 50%'])
  })

  test('p1f: quên _ thì gõ _ vẫn ra hết', async () => {
    const spot = q('p1f', 'spot')
    expect(names(await run(spot.code, { q: '%' }))).toEqual(['Giảm 50%'])
    expect(await run(spot.code, { q: '_' })).toHaveLength(4)
    expect(names(await run(spot.fixedCode, { q: '_' }))).toEqual(['A_1'])
  })

  test('p3c, p3d, p3e, s6e: đoán đúng số dòng', async () => {
    expect(await run(q('p3c', 'trace').code!)).toHaveLength(Number(q('p3c', 'trace').answer))
    expect(names(await run(q('p3d', 'trace').code!))).toEqual(['Giảm 50%'])
    expect(names(await run(q('p3e', 'trace').code!))).toEqual(['A_1', 'AB1'])
    expect(names(await run(q('s6e', 'trace').code!))).toEqual(['Áo_7', 'Áo 7'])
  })

  test('p2d, p2h, s6d: lắp câu tìm kiếm', async () => {
    expect(names(await forge('p2d', { safe: '\\%' }))).toEqual(['Giảm 50%'])
    expect(await forge('p2d', { q: '%', safe: '' }, ['$1', 'q'])).toHaveLength(4)
    expect(names(await forge('p2h'))).toEqual(['A_1', 'AB1'])
    expect(names(await forge('p2h', {}, ["'A_'", 'id']))).toEqual([])
    expect(names(await forge('s6d', { safe: 'Áo\\_' }))).toEqual(['Áo_7'])
  })

  test('p2e: replace thêm \\ trước mỗi ký tự, không xoá gì', async () => {
    const f = q('p2e', 'forge')
    const make = (tokens: string[]) => runCode(lay(f.template, tokens), { q: '50%_\\' }, 'safe')
    expect(await make(f.accepts[0]!)).toBe('50\\%\\_\\\\')
    expect(await make(['replace', "''"])).toBe('50')
  })

  test("m7: ô trống ra mọi sân, dấu ' trong $1 không gây lỗi", async () => {
    const { fixedCode, code } = q('p1e', 'spot')
    for (const c of [code, fixedCode]) {
      expect(await run(c, { q: '' })).toHaveLength(4)
      expect(await run(c, { q: "'" })).toHaveLength(0)
      expect(names(await run(c, { q: 'Cỏ' }))).toEqual(['Cỏ Mây'])
    }
  })
})
