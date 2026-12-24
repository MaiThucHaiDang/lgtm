import { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w11/11-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function get<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === `11-01-${id}`)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

type Row = Record<string, unknown>
const PITCHES = 'CREATE TABLE pitches (id SERIAL PRIMARY KEY, name TEXT NOT NULL, price INT)'
const BOOKINGS = 'CREATE TABLE bookings (id SERIAL PRIMARY KEY, pitch_id INT REFERENCES pitches(id), team TEXT NOT NULL)'
const TEAMS = 'CREATE TABLE teams (id SERIAL PRIMARY KEY, name TEXT)'
const ONE = `${PITCHES}; INSERT INTO pitches (name) VALUES ('Cỏ')`

const db = await PGlite.create()
beforeEach(async () => void (await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public')))

/** Chạy từng lệnh riêng; lệnh nào hỏng thì ghi mã lỗi của PostgreSQL thay cho các dòng. */
async function run(sql: string): Promise<(Row[] | string)[]> {
  const out: (Row[] | string)[] = []
  for (const one of sql.replace(/^--.*$/gm, '').split(';').filter((s) => s.trim())) {
    try { out.push((await db.query<Row>(one)).rows) } catch (e) { out.push((e as { code: string }).code) }
  }
  return out
}
const last = async (sql: string) => (await run(sql)).at(-1)!
const count = async (table: string) => (await db.query(`SELECT * FROM ${table}`)).rows.length
/** Ghi thử một dòng: 'ok' hoặc mã lỗi. */
const put = async (table: string, cols: string, values: string) => {
  const r = await last(`INSERT INTO ${table} (${cols}) VALUES (${values})`)
  return typeof r === 'string' ? r : 'ok'
}
const [NOT_NULL, FOREIGN, UNIQUE, CHECK] = ['23502', '23503', '23505', '23514']

/** Dựng sổ sân và sổ đặt từ hai dòng ghi chú trong đề. */
async function seed(code: string[]) {
  await run(`${PITCHES};${BOOKINGS}`)
  for (const [i, line] of code.entries()) {
    const head = line.match(/^-- (\w+)\((.+)\)$/)
    if (!head) continue
    for (const row of code[i + 1]!.replace(/^--\s+/, '').split(' | ')) {
      const values = row.split(' ').map((v) => (/^\d+$/.test(v) ? v : `'${v}'`))
      expect(await put(head[1]!, head[2]!, values.join(', '))).toBe('ok')
    }
  }
}
const seeded = async (code: string[]) => { await seed(code); return last(code.join('\n')) }
const names = (r: Row[] | string) => (Array.isArray(r) ? r.map((x) => x.name).join(', ') : r)

const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const picks = (tokens: string[], n: number): string[][] => (n === 0 ? [[]] : tokens.flatMap((t) => picks(tokens.filter((x) => x !== t), n - 1).map((r) => [t, ...r])))
/** Trong mọi cách lắp, đúng những cách đã khai trong accepts là làm được việc đề đòi. */
async function onlyAccepted(id: string, works: (code: string[]) => Promise<boolean>) {
  const q = get(id, 'forge')
  const slots = q.template.join('').split('▢').length - 1
  const good: string[][] = []
  for (const p of picks(q.tokens, slots)) {
    await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
    if (await works(fill(q.template, p)).catch(() => false)) good.push(p)
  }
  expect(good.map(String).sort()).toEqual(q.accepts.map(String).sort())
}
const js = (code: string[], scope: Row, returns: string) => runCode(code, { pool: { query: (s: string, p?: unknown[]) => db.query(s, p) }, ...scope }, returns)
const reply = () => {
  const sent: { status?: number; body?: unknown } = {}
  const res = { status: (s: number) => { sent.status = s; return res }, json: (b: unknown) => { sent.body = b } }
  return { sent, res }
}

describe('11.1 rèn bảng', () => {
  test('p1a khoá chính và NOT NULL', () => onlyAccepted('p1a', async (c) => {
    if (typeof (await last(c.join('\n'))) === 'string') return false
    return (await put('pitches', 'id, name', "1, 'Cỏ'")) === 'ok' && (await put('pitches', 'id, name', "1, 'Cát'")) === UNIQUE
      && (await put('pitches', 'id, name', '5, NULL')) === NOT_NULL && (await put('pitches', 'id, name', "6, 'Cỏ'")) === 'ok'
  }))
  test('p1b khoá ngoại', () => onlyAccepted('p1b', async (c) => {
    await run(`${PITCHES}; INSERT INTO pitches (name) VALUES ('Cỏ'), ('Cát')`)
    if (typeof (await last(c.join('\n'))) === 'string') return false
    const seen = [await put('bookings', 'pitch_id, team', "2, 'Gà'"), await put('bookings', 'pitch_id, team', "2, 'Vịt'"), await put('bookings', 'pitch_id, team', "99, 'Bò'")]
    return String(seen) === String(['ok', 'ok', FOREIGN])
  }))
  test('p1c UNIQUE và CHECK', () => onlyAccepted('p1c', async (c) => {
    if (typeof (await last(c.join('\n'))) === 'string') return false
    const seen = [await put('pitches', 'name, price', "'Cỏ', 300"), await put('pitches', 'name, price', "'Cỏ', 200"), await put('pitches', 'name, price', "'Đá', 0"), await put('pitches', 'name, price', "'Cát', 300")]
    return String(seen) === String(['ok', UNIQUE, CHECK, 'ok'])
  }))
  test('p1f và s5c: NOT NULL cùng UNIQUE, thứ tự nào cũng được', async () => {
    for (const [id, table, col] of [['p1f', 'players', 'phone'], ['s5c', 'pitches', 'name']] as const) {
      await onlyAccepted(id, async (c) => {
        if (typeof (await last(c.join('\n'))) === 'string') return false
        const seen = [await put(table, col, "'x'"), await put(table, col, "'x'"), await put(table, col, 'NULL')]
        return String(seen) === String(['ok', UNIQUE, NOT_NULL])
      })
    }
  })
  test('UNIQUE một mình vẫn cho nhiều ô trống', async () => {
    await run('CREATE TABLE players (phone TEXT UNIQUE)')
    expect([await put('players', 'phone', 'NULL'), await put('players', 'phone', 'NULL')]).toEqual(['ok', 'ok'])
  })
})

describe('11.1 rèn lệnh ghi và lệnh nối', () => {
  test('p1d trả về đúng { id }', () => onlyAccepted('p1d', async (c) => {
    await run(`${PITCHES};${BOOKINGS}; INSERT INTO pitches (name) VALUES ('Cỏ')`)
    const { sent, res } = reply()
    await js(c, { pitchId: 1, team: 'Gà', res }, 'undefined')
    return JSON.stringify(sent) === JSON.stringify({ status: 201, body: { id: 1 } })
  }))
  test('p1g dùng số mới làm khoá ngoại', () => onlyAccepted('p1g', async (c) => {
    await run(`${PITCHES};${BOOKINGS}; INSERT INTO pitches (name) VALUES ('Cỏ')`)
    await js(c, { name: 'Cát', team: 'Gà' }, 'undefined')
    const { rows } = await db.query('SELECT pitch_id, team FROM bookings')
    return JSON.stringify(rows) === JSON.stringify([{ pitch_id: 2, team: 'Gà' }])
  }))
  const BOOK = ['-- pitches(id, name)', '--  1 Cỏ | 2 Cát', '-- bookings(id, pitch_id, team)', '--  1 2 Gà | 2 2 Vịt | 3 1 Bò']
  test('p1e nối đúng tên sân', () => onlyAccepted('p1e', async (c) => {
    const r = await seeded([...BOOK, ...c])
    return Array.isArray(r) && r.map((x) => `${x.team}-${x.name}`).sort().join() === 'Bò-Cỏ,Gà-Cát,Vịt-Cát'
  }))
  test('p1h lọc theo tên sân', () => onlyAccepted('p1h', async (c) => {
    const r = await seeded([...BOOK, ...c])
    return Array.isArray(r) && r.map((x) => x.team).join() === 'Bò'
  }))
  test('s6c bóng về đúng giỏ', () => onlyAccepted('s6c', async (c) => {
    await run(`CREATE TABLE baskets (id INT PRIMARY KEY, name TEXT); CREATE TABLE balls (id INT PRIMARY KEY, color TEXT, basket_id INT);
      INSERT INTO baskets VALUES (1, 'A'), (2, 'B'); INSERT INTO balls VALUES (1, 'đỏ', 2), (2, 'xanh', 2)`)
    return JSON.stringify(await last(c.join('\n'))) === JSON.stringify([{ color: 'đỏ', name: 'B' }, { color: 'xanh', name: 'B' }])
  }))
})

describe('11.1 đoán kết quả', () => {
  test('p2a, p2b, p2c, s6a: kết quả JOIN', async () => {
    const a = get('p2a', 'trace')
    expect(String((await seeded(a.code!)).length)).toBe(a.answer)
    for (const id of ['p2b', 'p2c', 's6a']) {
      await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
      const q = get(id, 'trace')
      expect(names(await seeded(q.code!)), id).toBe(q.answer)
    }
  })
  test('p2d, p2e: khoá ngoại canh cả lúc ghi lẫn lúc xoá', async () => {
    expect(await seeded(get('p2d', 'trace').code!)).toBe(FOREIGN)
    expect([await count('bookings'), await count('pitches')]).toEqual([0, 2])
    await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
    expect(await seeded(get('p2e', 'trace').code!)).toBe(FOREIGN)
    expect([await count('bookings'), await count('pitches')]).toEqual([1, 2])
  })
  test('p2f: CHECK cho NULL qua, s6b: NOT NULL thì không', async () => {
    await run(get('p2f', 'trace').code!.join('\n'))
    expect((await db.query('SELECT * FROM pitches')).rows).toEqual([{ id: 1, name: 'Cỏ', price: null }])
    expect(await last(get('s6b', 'trace').code!.join('\n'))).toBe(NOT_NULL)
  })
  test('p2g: SERIAL không dùng lại số cũ', async () => {
    expect(await last(get('p2g', 'trace').code!.join('\n'))).toEqual([{ id: Number(get('p2g', 'trace').answer) }])
  })
  test('p2h: UNIQUE phân biệt hoa thường', async () => {
    const q = get('p2h', 'trace')
    expect((await run(q.code!.join('\n'))).map((r) => (typeof r === 'string' ? r : 'ok'))).toEqual(['ok', 'ok', 'ok', UNIQUE])
    expect(String(await count('teams'))).toBe(q.answer)
  })
  test('m6: INSERT không RETURNING thì rows rỗng, mà vẫn ghi', async () => {
    await run(TEAMS)
    const seen: unknown[] = []
    await js(get('m6', 'trace').code!, { console: { log: (x: unknown) => seen.push(x) } }, 'undefined')
    expect(seen.map(String)).toEqual([get('m6', 'trace').answer])
    expect(await count('teams')).toBe(1)
  })
})

describe('11.1 dòng sai và bản sửa', () => {
  /** Thử cùng một việc trên bản sai rồi bản sửa. */
  async function both(id: string, before: string, act: () => Promise<unknown>) {
    const q = get(id, 'spot')
    const out: unknown[] = []
    for (const code of [q.code, q.fixedCode]) {
      await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
      await run(`${before};${code.join('\n')}`)
      out.push(await act())
    }
    return out
  }
  test('luật của bảng', async () => {
    expect(await both('m4', ONE, () => put('bookings', 'pitch_id', '1'))).toEqual(['ok', NOT_NULL])
    expect(await both('p3a', ONE, () => put('bookings', 'pitch_id, team', "99, 'Gà'"))).toEqual(['ok', FOREIGN])
    expect(await both('p3e', '', () => put('pitches', 'name, price', "'Cỏ', 0"))).toEqual(['ok', CHECK])
    const twice = (t: string, c: string, v: string) => async () => { await put(t, c, v); return put(t, c, v) }
    expect(await both('p3d', ONE, twice('bookings', 'pitch_id, team', "1, 'Gà'"))).toEqual([UNIQUE, 'ok'])
    expect(await both('p3g', '', twice('players', 'name, phone', "'Minh', '09'"))).toEqual([UNIQUE, 'ok'])
    expect(await both('s6d', '', twice('balls', 'name', "'Tròn'"))).toEqual(['ok', UNIQUE])
  })
  test('p3b, p3f: ghép sai cặp', async () => {
    const book = (rows: string) => ['-- pitches(id, name)', '--  1 Cỏ | 2 Cát', '-- bookings(id, pitch_id, team)', `--  ${rows}`]
    const out: unknown[] = []
    for (const code of [get('p3b', 'spot').code, get('p3b', 'spot').fixedCode, get('p3f', 'spot').code, get('p3f', 'spot').fixedCode, get('s5e', 'spot').code]) {
      await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
      const r = await seeded([...book('1 2 Gà | 2 2 Vịt | 3 1 Bò'), ...code])
      out.push(r.length === 1 ? names(r) : r.length)
    }
    expect(out).toEqual(['Cỏ', 'Cát', 6, 3, 3])
  })
  test('p3c: thiếu RETURNING thì khách không nhận được id', async () => {
    const q = get('p3c', 'spot')
    await run(`${ONE};${BOOKINGS}`)
    const bodies: unknown[] = []
    for (const code of [q.code, q.fixedCode]) {
      const { sent, res } = reply()
      await js(code, { pitchId: 1, team: 'Gà', res }, 'undefined')
      bodies.push(sent.body)
    }
    expect(bodies).toEqual([undefined, { id: 2 }])
  })
})

describe('11.1 câu chọn đáp án', () => {
  test('m2, m3: lời báo của UNIQUE, và chỉ CHECK chặn giờ ngược', async () => {
    await run('CREATE TABLE p (name TEXT UNIQUE)')
    await put('p', 'name', "'Cỏ'")
    await expect(db.query("INSERT INTO p VALUES ('Cỏ')")).rejects.toThrow('duplicate key value violates unique constraint')
    const q = get('m3', 'parry')
    const stops: string[] = []
    for (const [i, rule] of q.options.entries()) {
      const cols = rule.startsWith('end_h') ? `start_h INT, ${rule}` : `start_h INT, end_h INT, ${rule}`
      await run(`CREATE TABLE t${i} (${cols})`)
      if ((await put(`t${i}`, 'start_h, end_h', '20, 18')) !== 'ok') stops.push(rule)
      expect(await put(`t${i}`, 'start_h, end_h', '18, 20')).toBe('ok')
    }
    expect(stops).toEqual([q.answer])
  })
  test('m7: đổi tên một chỗ, lịch hiện tên mới', async () => {
    const r = await seeded(['-- pitches(id, name)', '--  1 Cỏ', '-- bookings(id, pitch_id, team)', '--  1 1 Gà', ...get('m7', 'parry').code!, 'SELECT p.name FROM bookings b JOIN pitches p ON p.id = b.pitch_id'])
    expect(get('m7', 'parry').answer.startsWith(`${names(r)},`)).toBe(true)
  })
  test('m8: max(id) lấy nhầm số của người ghi sau', async () => {
    await run(`${ONE};${BOOKINGS}`)
    const mine = (await db.query<Row>("INSERT INTO bookings (pitch_id, team) VALUES (1, 'Gà') RETURNING id")).rows[0]!.id
    await put('bookings', 'pitch_id, team', "1, 'Vịt'")
    expect(await last(get('m8', 'parry').code!.join('\n'))).not.toEqual([{ max: mine }])
  })
  test('s6f: chỉ sân số 7 bị khoá ngoại chặn; s6e: rows[0].id', async () => {
    const q = get('s6f', 'parry')
    await run(`${PITCHES}; INSERT INTO pitches (name) VALUES ('Cỏ'), ('Cát');${q.code!.join('\n')}`)
    const blocked: string[] = []
    for (const o of q.options) if ((await last(`INSERT INTO bookings (pitch_id, team) ${o}`)) === FOREIGN) blocked.push(o)
    expect(blocked).toEqual([q.answer])
    const rows = [{ id: 8 }]
    expect(await runCode([], { rows }, get('s6e', 'parry').answer)).toBe(8)
  })
})
