import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import express from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w11/11-07'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function get<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === `11-07-${id}`)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

interface Slot { start: number; end: number }
type Clash = (a: Slot, b: Slot) => boolean
type Row = Record<string, unknown>
const s = (start: number, end: number): Slot => ({ start, end })
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const fn = async (code: string[], name = 'clash') => (await runCode(code, {}, name)) as Clash
/** Dòng cuối của đề là biểu thức: tính nó. */
const last = (code: string[], from = code.length - 1) => runCode(code.slice(0, from), {}, `(${code.slice(from).join('\n')})`)
const good: Clash = (a, b) => a.start < b.end && b.start < a.end

/** Đáp án thật: có giờ nào (chia nửa tiếng) mà cả hai cùng ở trên sân không. */
const meet: Clash = (a, b) => Array.from({ length: 48 }, (_, i) => i / 2).some((t) => a.start <= t && t < a.end && b.start <= t && t < b.end)
const slots = [16, 17, 18, 19, 20, 21].flatMap((a) => [17, 18, 19, 20, 21, 22].filter((b) => b > a).map((b) => s(a, b)))
const pairs = slots.flatMap((a) => slots.map((b) => [a, b] as const))
const agrees = (f: Clash, want: Clash = meet) => pairs.every(([a, b]) => f(a, b) === want(a, b))

const db = await PGlite.create({ extensions: { btree_gist } })
await db.exec('CREATE EXTENSION btree_gist')
const TABLE = 'CREATE TABLE bookings (id int PRIMARY KEY, pitch int, start_h int, end_h int);'
/** Chạy trên một cuốn sổ mới rồi bỏ. Mỗi lượt: [sân, vào, về], id đếm từ 1. */
async function withBook<T>(book: number[][], run: (query: (sql: string, params?: unknown[]) => Promise<{ rows: Row[] }>) => Promise<T>, table = TABLE): Promise<T> {
  await db.exec('BEGIN')
  try {
    await db.exec(table)
    for (const [i, b] of book.entries()) await db.query('INSERT INTO bookings VALUES ($1, $2, $3, $4)', [i + 1, ...b])
    return await run((sql, params) => db.query<Row>(sql, params))
  } finally {
    await db.exec('ROLLBACK')
  }
}
/** Chạy nguyên văn đoạn pool.query(...) trong đề, trả về các dòng. */
const ask = (book: number[][], code: string[], scope: Row = {}) =>
  withBook(book, async (query) => {
    const src = code.join('\n').replace(/^const \{ rows \} = await /, '').replace(/;$/, '')
    return ((await runCode([], { pool: { query }, ...scope }, `await ${src}`)) as { rows: Row[] }).rows
  })
const slotScope = (pitch: number, start: number, end: number) => ({ pitch, start, end })

describe('11.7 hàm so giờ', () => {
  test('công thức hai vế khớp với việc đếm từng nửa tiếng, trên mọi cặp lượt', async () => {
    expect(agrees(good)).toBe(true)
    // Luôn có ít nhất một vế đúng, nên nối bằng OR là báo trùng tất cả.
    expect(pairs.every(([a, b]) => a.start < b.end || b.start < a.end)).toBe(true)
  })
  test('forge: đáp án đúng khớp, mọi cách lắp khác đều hỏng', async () => {
    const names: [string, string, Clash][] = [['p2a', 'clash', meet], ['p2d', 'clash', meet], ['p2e', 'ok', (a, b) => !meet(a, b)], ['s5c', 'clash', meet]]
    for (const [id, name, want] of names) {
      const q = get(id, 'forge')
      for (const t of q.tokens) for (const u of q.tokens) {
        const right = q.accepts.some((a) => a[0] === t && a[1] === u)
        const f = await fn(fill(q.template, [t, u]), name).catch(() => null)
        let ok = false
        try { ok = f !== null && agrees((a, b) => Boolean(f(a, b)), want) } catch { /* mảnh lắp sai cú pháp */ }
        expect(ok, `${id}: ${t} ${u}`).toBe(right)
      }
    }
  })
  test('spot: bản hỏng sai đúng như đề kể, bản sửa thì đúng', async () => {
    const m6 = get('m6', 'spot')
    expect((await fn(m6.code))(s(18, 19), s(20, 21))).toBe(true)
    expect(agrees(await fn(m6.fixedCode))).toBe(true)
    const s6d = get('s6d', 'spot')
    const bad = await fn(s6d.code)
    expect(pairs.every(([a, b]) => bad(a, b))).toBe(true)
    expect(agrees(await fn(s6d.fixedCode))).toBe(true)
  })
  test('trace: chạy ra đúng đáp án', async () => {
    for (const [id, want] of [['m4', true], ['p1c', true], ['p1d', true], ['p1e', 1], ['s5b', true], ['s6a', 1], ['s6b', false], ['s3b', false]] as const) {
      const q = get(id, 'trace')
      expect(await last(q.code!), id).toBe(want)
      const shown: Record<string, unknown> = { true: true, false: false, Sai: false, '1': 1 }
      expect(shown[q.answer.split(':')[0]!], id).toBe(want)
    }
    const p1f = get('p1f', 'trace')
    expect(await last(p1f.code!, 2)).toBe(false)
    expect(p1f.answer.startsWith('false')).toBe(true)
    expect(['12:00', '09:00'].toSorted()).toEqual(['09:00', '12:00'])
    expect(good(s(9, 11), s(10, 12))).toBe(true)
  })
  test('m1, m7, m8 và phần học: đúng phương án, và chỉ phương án đó', async () => {
    expect(good(s(18, 19), s(19, 20))).toBe(false)
    expect(good(s(16, 17), s(17, 18))).toBe(false)
    const read = (o: string) => { const [a, b] = o.match(/\d+/g)!.map(Number); return s(a!, b!) }
    const old = s(18, 20)
    const rule = async (id: string) => (await runCode([], {}, `(a, b) => ${get(id, 'parry').code!.join('\n')}`)) as Clash
    const m7 = await rule('m7')
    const q7 = get('m7', 'parry')
    for (const o of q7.options) {
      expect(good(old, read(o)), o).toBe(o.endsWith('409'))
      expect(m7(old, read(o)) !== good(old, read(o)), o).toBe(o === q7.answer)
    }
    const m8 = await rule('m8')
    const q8 = get('m8', 'parry')
    for (const o of q8.options) {
      expect(good(old, read(o)), o).toBe(true)
      expect(!m8(old, read(o)), o).toBe(o === q8.answer)
    }
    expect(m8(old, s(18, 20))).toBe(true)
  })
})

describe('11.7 tờ lệnh SQL', () => {
  test('trace p1a, p1g', async () => {
    expect(await ask([[1, 17, 18], [1, 18, 20], [1, 20, 22]], get('p1a', 'trace').code!)).toHaveLength(Number(get('p1a', 'trace').answer))
    expect(await ask([[1, 18, 20], [2, 18, 20]], get('p1g', 'trace').code!)).toHaveLength(2)
  })
  test('forge p2b, s6c: đáp án khớp mọi cặp giờ, tráo hộp thì sai', async () => {
    for (const id of ['p2b', 's6c']) {
      const q = get(id, 'forge')
      const code = (t: string[]) => fill(q.template, t)
      for (const [a, b] of [[s(18, 20), s(19, 21)], [s(18, 20), s(17, 22)], [s(17, 22), s(19, 20)], [s(18, 19), s(19, 20)], [s(18, 19), s(16, 17)]] as const) {
        const rows = await ask([[1, a.start, a.end], [2, 16, 22]], code(q.accepts[0]!), slotScope(1, b.start, b.end))
        expect(rows.length === 1, `${id} ${a.start}–${a.end} / ${b.start}–${b.end}`).toBe(meet(a, b))
      }
      // Tráo hai hộp: lượt 18–20 với lượt xin 19–21 bị bỏ sót.
      expect(await ask([[1, 18, 20]], code(q.accepts[0]!.toReversed()), slotScope(1, 19, 21))).toHaveLength(0)
    }
    await expect(ask([], fill(get('p2b', 'forge').template, ['end', '$2']), slotScope(1, 19, 21))).rejects.toThrow()
  })
  test('p2f bỏ qua chính lượt đang dời, nhưng vẫn thấy lượt khác', async () => {
    const q = get('p2f', 'forge')
    const run = (tokens: string[]) => ask([[1, 21, 22], [1, 18, 20], [1, 20, 21]], fill(q.template, tokens), { ...slotScope(1, 19, 21), req: { params: { id: '2' } } })
    expect((await run(q.accepts[0]!)).map((r) => r['id'])).toEqual([3])
    await expect(run(['$1', 'req.params.id'])).rejects.toThrow()
    expect((await run(['$4', 'pitch'])).map((r) => r['id'])).toEqual([2, 3])
  })
  test('spot p3a, p3b, p3e, p3g', async () => {
    const both = async (id: string, book: number[][], scope: Row) => {
      const q = get(id, 'spot')
      return [await ask(book, q.code, scope), await ask(book, q.fixedCode, scope)].map((r) => r.length)
    }
    expect(await both('p3a', [[1, 18, 19]], slotScope(1, 19, 20))).toEqual([1, 0])
    expect(await both('p3e', [[1, 18, 20]], slotScope(1, 19, 21))).toEqual([0, 1])
    expect(await both('p3e', [[1, 18, 20]], slotScope(1, 17, 19))).toEqual([1, 1])
    expect(await both('p3g', [[1, 18, 20]], slotScope(2, 18, 20))).toEqual([1, 0])
    expect(await both('p3g', [[1, 18, 20]], slotScope(1, 19, 20))).toEqual([1, 1])
    const b = get('p3b', 'spot')
    const run = (code: string[], v: number[]) => withBook([[1, 18, 19]], async (query) => (await query(code.join('\n').replaceAll('`', ''), v)).rows.length)
    expect([await run(b.code, [1, 21, 22]), await run(b.fixedCode, [1, 21, 22])]).toEqual([1, 0])
    expect(await run(b.fixedCode, [1, 18, 20])).toBe(1)
  })
  test('s5d: mỗi dòng đúng là câu hỏi như phương án nói', async () => {
    const [select, where, old, fresh] = get('s5d', 'parry').code!
    const sql = [select, where, old, fresh].join('\n').replaceAll('`', '').replace(/,\s*$/, '')
    expect(await withBook([[1, 18, 20]], async (q) => (await q(sql, [1, 19, 21])).rows)).toHaveLength(1)
  })
})

describe('11.7 luật trong database', () => {
  const code = async (table: string, second: number[], first = [1, 18, 20]) => {
    let err: string | undefined
    await withBook([first], (query) => query('INSERT INTO bookings VALUES (9, $1, $2, $3)', second), table).catch((e: { code: string }) => { err = e.code })
    return err
  }
  test('p2g: chỉ cặp (=, &&) chặn đúng cùng sân và chung giờ', async () => {
    const q = get('p2g', 'forge')
    const table = (t: string[]) => `${TABLE}\n${fill(q.template, t).join('\n')}`
    const right = table(q.accepts[0]!)
    expect(await code(right, [1, 19, 21])).toBe('23P01')
    expect(await code(right, [1, 17, 22])).toBe('23P01')
    expect(await code(right, [1, 20, 21])).toBeUndefined()
    expect(await code(right, [2, 18, 20])).toBeUndefined()
    // Dùng = cho giờ thì chỉ chặn lượt y hệt.
    expect(await code(table(['=', '=']), [1, 19, 21])).toBeUndefined()
    expect(await code(table(['=', '=']), [1, 18, 20])).toBe('23P01')
    for (const t of q.tokens) if (t !== '=') await expect(withBook([], async () => 0, table([t, '&&'])), t).rejects.toThrow()
  })
  test('p3f, s6e: UNIQUE để lọt lượt vào lệch giờ, EXCLUDE thì không', async () => {
    const q = get('p3f', 'spot')
    expect(await code(q.code.join('\n'), [1, 19, 21])).toBeUndefined()
    expect(await code(q.code.join('\n'), [1, 18, 19])).toBe('23505')
    expect(await code(q.fixedCode.join('\n'), [1, 19, 21])).toBe('23P01')
    const e = get('s6e', 'parry')
    const leaks: string[] = []
    for (const o of e.options) {
      const [a, b] = o.split('–').map(Number)
      if (good(s(16, 18), s(a!, b!)) && !(await code(q.code.join('\n'), [1, a!, b!], [1, 16, 18]))) leaks.push(o)
    }
    expect(leaks).toEqual([e.answer])
  })
})

describe('11.7 server', () => {
  /** Một cuốn sổ trong bộ nhớ, có hoặc không có luật chặn đè giờ. */
  const store = (rule = false, book: number[][] = []) => {
    const hits = (p: number, a: number, b: number) => book.filter((x) => x[0] === p && x[1]! < b && a < x[2]!)
    const arr = (x: unknown[]) => (typeof x[0] === 'object' ? [(x[0] as Row)['pitch'], (x[0] as Row)['start'], (x[0] as Row)['end']] : x) as [number, number, number]
    return {
      book,
      timTrung: async (...x: unknown[]) => hits(...arr(x)),
      coTrung: async (...x: unknown[]) => hits(...arr(x)).length > 0,
      luuBooking: async (...x: unknown[]) => {
        if (rule && hits(...arr(x)).length) throw Object.assign(new Error('đè giờ'), { code: '23P01' })
        book.push(arr(x))
      },
    }
  }
  const post = (code: string[], st: ReturnType<typeof store>, body: Row = {}) => {
    const app = quietExpress()
    app.use(express.json())
    const { book: _, ...fns } = st
    app.post('/bookings', async (req, res) => { await runCode(code, { ...fns, req, res }) })
    return withServer(app, async (send) => (await send('/bookings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).status)
  }
  test('p1b: kẹp khít hai bên vẫn 201', async () => {
    expect(await post(get('p1b', 'trace').code!, store(false, [[1, 16, 18], [1, 20, 22]]))).toBe(201)
  })
  test('p1h, m5: tra xong cả hai rồi mới ghi thì có hai lượt', async () => {
    const q = get('p1h', 'trace')
    const st = store()
    await runCode(q.code!, { timTrung: st.timTrung, luu: () => st.luuBooking(1, 19, 21) })
    expect(st.book).toHaveLength(Number(q.answer))
  })
  test('hai request thật cùng lúc: sổ không luật giữ 2 lượt, sổ có luật cho 201 và 409', async () => {
    const q = get('p2h', 'forge')
    const st = store(true)
    const code = [...fill(q.template, q.accepts[0]!), 'res.sendStatus(201);']
    const body = { pitch: 1, start: 19, end: 21 }
    expect((await Promise.all([post(code, st, body), post(code, st, body)])).sort()).toEqual([201, 409])
    expect(st.book).toHaveLength(1)
  })
  test('p2c: có dòng trùng thì 409, không có thì chạy tiếp', async () => {
    const q = get('p2c', 'forge')
    const run = (rows: Row[], t = q.accepts[0]!) => {
      const app = quietExpress()
      app.post('/bookings', async (_req, res) => { await runCode([...fill(q.template, t), 'res.sendStatus(201);'], { rows, res }) })
      return withServer(app, async (send) => (await send('/bookings', { method: 'POST' })).status)
    }
    expect([await run([{ id: 1 }]), await run([])]).toEqual([409, 201])
    expect(await run([], ['===', '409'])).toBe(409)
  })
  test('p3c: thiếu return thì khách nhận 409 mà sổ vẫn có lượt trùng', async () => {
    const q = get('p3c', 'spot')
    const body = { pitch: 1, start: 19, end: 21 }
    const [bad, fixed] = [store(false, [[1, 18, 20]]), store(false, [[1, 18, 20]])]
    expect([await post(q.code, bad, body), bad.book.length]).toEqual([409, 2])
    expect([await post(q.fixedCode, fixed, body), fixed.book.length]).toEqual([409, 1])
  })
  test('p3d: tin trung trong body thì đặt được giờ đã có người', async () => {
    const q = get('p3d', 'spot')
    const body = { pitch: 1, start: 19, end: 21, trung: false }
    expect(await post(q.code, store(false, [[1, 18, 20]]), body)).toBe(201)
    expect(await post(q.fixedCode, store(false, [[1, 18, 20]]), body)).toBe(409)
  })
  test('s5e, s5f', async () => {
    const q = get('s5e', 'spot')
    expect(await post(q.code, store(false, [[1, 18, 20]]))).toBe(201)
    expect(await post(q.fixedCode, store(false, [[1, 18, 20]]))).toBe(409)
    const st = store(false, [[1, 18, 20]])
    expect(await post(['const cu = await timTrung(1, 19, 21);', ...get('s5f', 'parry').code!], st)).toBe(409)
    expect(st.book).toHaveLength(1)
  })
})
