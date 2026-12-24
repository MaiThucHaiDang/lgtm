import { describe, expect, test } from 'vitest'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import level from '../../src/content/worlds/w11/11-05'
import { database, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function get<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === `11-05-${id}`)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
/** Mọi cách điền, để biết chắc không có đáp án đúng nào khác. */
const fills = (tokens: string[]) => tokens.flatMap((a) => tokens.filter((b) => b !== a).map((b) => [a, b]))
// Một PostgreSQL cho cả file, mỗi cuốn sổ một schema: dựng PostgreSQL mới mất vài giây khi máy bận.
const { db } = await database('')
let books = 0
const book = async (names: string[]) => {
  const schema = `so_${++books}`
  await db.exec(`CREATE SCHEMA ${schema}; SET search_path TO ${schema}; CREATE TABLE bookings (id int PRIMARY KEY, name text, phone text); ${names.map((n, i) => `INSERT INTO bookings VALUES (${i + 1}, '${n}', '090${i}');`).join('')}`)
  const query = async (sql: string, params?: unknown[]) => {
    await db.exec(`SET search_path TO ${schema}`)
    return db.query<Record<string, unknown>>(sql, params)
  }
  return { pool: { query } }
}
const names = (n: number) => Array.from({ length: n }, (_, i) => `K${i}`)
const { pool } = await book(names(5))
const three = (await book(names(3))).pool
const ids = (rows: unknown) => (rows as { id: number }[]).map((r) => r.id).join(', ')
const logged = async (code: string[], scope: Record<string, unknown> = {}) => {
  const out: string[] = []
  await runCode(code, { console: { log: (...xs: unknown[]) => out.push(xs.join(' ')) }, ...scope })
  return out.join(', ')
}

/** Đọc CSV theo RFC 4180, đủ để soi cột có lệch không. Sai định dạng thì ném lỗi. */
function parse(text: string): string[][] {
  const rows: string[][] = [[]]
  let i = 0
  while (true) {
    let v = ''
    if (text[i] === '"') {
      i++
      while (text[i] !== '"' || text[i + 1] === '"') {
        if (i >= text.length) throw new Error('ô không đóng')
        v += text[i]
        i += text[i] === '"' ? 2 : 1
      }
      i++
    } else while (i < text.length && !',\n'.includes(text[i]!)) v += text[i++]
    rows.at(-1)!.push(v)
    if (i >= text.length) return rows
    if (text[i] === '\n') rows.push([])
    else if (text[i] !== ',') throw new Error('chữ thừa sau ngoặc kép')
    i++
  }
}
const bad = (text: string, want: string[][]) => {
  try {
    expect(parse(text)).not.toEqual(want)
  } catch (e) {
    if (!/ô không đóng|chữ thừa/.test(String(e))) throw e
  }
}
const cellOf = async (code: string[], name = 'cell') => (await runCode(code, {}, name)) as (v: unknown) => string

describe('11.5 lật trang', () => {
  test('SQL chạy trên PostgreSQL ra đúng các dòng', async () => {
    const a = get('p1a', 'trace')
    expect(ids((await pool.query(a.code!.join('\n'))).rows)).toBe(a.answer)
    const s = get('s6a', 'trace')
    expect(ids((await three.query(s.code!.join('\n'))).rows)).toBe(s.answer)
    for (const [id, scope] of [['p1b', { page: 3, limit: 2 }], ['p1d', { page: 1, limit: 2 }]] as const) {
      const q = get(id, 'trace')
      expect(ids(await runCode(q.code!, { pool, ...scope }, 'rows'))).toBe(q.answer)
    }
    const c = get('s5c', 'forge')
    expect((await pool.query(fill(c.template, c.accepts[0]!).join('\n'))).rows).toHaveLength(5)
  })

  test('OFFSET của trang 3, và ghép mọi trang thì không trùng không sót', async () => {
    const q = get('p2a', 'forge')
    const offset = (t: string[], page: number, limit: number) => runCode(fill(q.template, t), { page, limit }, 'offset')
    const right = []
    for (const t of fills(q.tokens)) {
      const got = await Promise.all([[1, 10], [2, 10], [3, 10]].map(([p, l]) => offset(t, p!, l!).catch(() => null)))
      if (got.join() === '0,10,20') right.push(t)
    }
    expect(right).toEqual(q.accepts)
    const seen: number[] = []
    for (let page = 1; page <= Math.ceil(5 / 2); page++) {
      const { rows } = (await runCode([], { pool, limit: 2, offset: await offset(['-', 'limit'], page, 2) }, `await ${fill(get('p2b', 'forge').template, ['$1', '$2']).join('\n').replace(/;$/, '')}`)) as { rows: { id: number }[] }
      seen.push(...rows.map((r) => r.id))
    }
    expect(seen).toEqual([1, 2, 3, 4, 5])
    expect(await logged(get('s5d', 'trace').code!, { page: 2, limit: 10 })).toBe('10')
  })

  test('trang quá cuối là 200 với [], còn OFFSET âm thì database báo lỗi', async () => {
    const app = quietExpress()
    app.get('/', async (req, res) => void (await runCode(get('p1c', 'trace').code!, { pool, res, page: Number(req.query.page) })))
    await withServer(app, async (send) => {
      const r = await send('/?page=4')
      expect([r.status, r.text]).toEqual([200, '{"items":[],"total":5}'])
    })
    await expect(runCode(get('p1g', 'trace').code!, { pool, page: 0 })).rejects.toThrow('OFFSET must not be negative')
    expect(await logged(get('s6b', 'trace').code!, { pool: three })).toBe('0')
  })
})

describe('11.5 hợp đồng của một trang', () => {
  const status = async (code: string[], scope: Record<string, unknown>) => {
    let got = 200
    const res = { status: (s: number) => ((got = s), res), end: () => res, json: () => res }
    await runCode(code, { res, ...scope })
    return got
  }
  test('khoảng cho phép: số trên vạch được nhận', async () => {
    const e = get('p1e', 'trace')
    const got = await Promise.all(['50', '51'].map((limit) => status(e.code!, { req: { query: { limit } } })))
    expect(got.join(', ')).toBe(e.answer)
    for (const limit of ['0', '1000000', 'abc', '1.5']) expect(await status(e.code!, { req: { query: { limit } } })).toBe(400)

    const check = async (id: string, key: string, table: [unknown, number][]) => {
      const q = get(id, 'forge')
      const right = []
      for (const t of fills(q.tokens)) {
        const s = await Promise.all(table.map(([v]) => status(fill(q.template, t), { [key]: v }).catch(() => null)))
        if (s.join() === table.map((x) => x[1]).join()) right.push(t)
      }
      expect(right).toEqual(q.accepts)
    }
    await check('p2c', 'limit', [[0, 400], [1, 200], [50, 200], [51, 400]])
    await check('p2h', 'page', [[NaN, 400], [1.5, 400], [0, 400], [1, 200], [51, 200]])
    await check('s6c', 'limit', [[4, 400], [5, 200], [30, 200], [31, 400]])
  })

  test('limit mặc định và số trang', async () => {
    const e = get('p2e', 'forge')
    const limit = (t: string[], v?: string) => runCode(fill(e.template, t), { req: { query: { limit: v } } }, 'limit')
    expect([await limit(['Number', '??']), await limit(['Number', '??'], '30')]).toEqual([20, 30])
    expect(await limit(['Number', '&&'], '30')).toBe(20)
    const g = get('p2g', 'forge')
    const pages = (t: string[]) => runCode(fill(g.template, t), { total: 45, limit: 20, page: 1 }, 'pages')
    expect([await pages(['ceil', 'limit']), await pages(['floor', 'limit'])]).toEqual([3, 2])
    expect(await logged(get('p1h', 'trace').code!)).toBe('2')
  })

  test('tổng số đếm dòng khớp, không đếm một trang', async () => {
    const { pool: minh } = await book(['Minh', 'Hà', 'Minh', 'Tùng', 'Minh'])
    const f = get('p1f', 'trace')
    expect(await logged(f.code!, { pool: minh })).toBe(f.answer)
    const d = get('p2d', 'forge')
    expect(Number(await runCode(fill(d.template, d.accepts[0]!), { pool: minh, name: 'Minh' }, 'total'))).toBe(3)

    const { pool: many } = await book(names(32))
    const totals: number[] = []
    const res = { json: (b: { total: number }) => totals.push(b.total) }
    const s = get('s6d', 'spot')
    await runCode(s.code, { pool: many, res })
    await runCode(s.fixedCode, { pool: many, res })
    expect(totals).toEqual([10, 32])

    let sent: unknown
    const reply = { status: (code: number) => ({ json: (b: object) => (sent = { code, ...b }) }) }
    const p = get('p2f', 'forge')
    await runCode(fill(p.template, p.accepts[0]!), { res: reply, rows: [], total: 5 })
    expect(sent).toEqual({ code: 200, items: [], total: 5 })
  })
})

describe('11.5 xuất CSV', () => {
  test('ngoặc kép: tên có dấu phẩy, có ngoặc kép', async () => {
    expect(parse(get('m6', 'parry').code!.join('\n')).map((r) => r.length)).toEqual([2, 3])
    for (const id of ['p3a', 'p3g', 's5f']) {
      const q = get(id, 'spot')
      const [wrong, right] = [await cellOf(q.code), await cellOf(q.fixedCode)]
      const v = 'Minh "Còi", hay "Cọ"'
      bad(`${wrong(v)},x`, [[v, 'x']])
      expect(parse(`${right(v)},x`)).toEqual([[v, 'x']])
    }
    const right = await cellOf(get('p3a', 'spot').fixedCode)
    expect(right('Tí "Còi"')).toBe(get('s6f', 'parry').answer)
  })

  test('ô bắt đầu bằng = + - @ được thêm nháy đơn', async () => {
    const c = get('p3c', 'spot')
    const [wrong, right] = [await cellOf(c.code, 'safe'), await cellOf(c.fixedCode, 'safe')]
    expect([wrong('=1+1'), wrong('+1+1')]).toEqual(["'=1+1", '+1+1'])
    for (const v of ['=1+1', '+1+1', '-1', '@a']) expect(right(v)).toBe(`'${v}`)
    expect([right('Minh'), right('')]).toEqual(['Minh', ''])
    const e = get('p3e', 'spot')
    expect((await cellOf(e.code))('=1+1')).toBe('"=1+1"')
    expect((await cellOf(e.fixedCode))('=1+1')).toBe('"\'=1+1"')
  })

  test('gói từng ô rồi mới dán', async () => {
    const cell = await cellOf(get('p3a', 'spot').fixedCode)
    const rows = [{ name: 'Hà, Minh', phone: '0901' }]
    const f = get('p3f', 'spot')
    expect(parse((await runCode(f.code, { rows, cell }, 'text')) as string)[0]).toHaveLength(3)
    expect(parse((await runCode(f.fixedCode, { rows, cell }, 'text')) as string)).toEqual([['Hà, Minh', '0901']])
    const s = get('s6e', 'spot')
    expect(parse(await logged(s.code, { rows }))[0]).toHaveLength(3)
    expect(parse(await logged(s.fixedCode, { rows, cell }))).toEqual([['Hà, Minh', '0901']])
  })

  test('BOM là ba byte đầu tiên, và xuất file thì lấy đủ dòng', async () => {
    const q = get('p3b', 'spot')
    const app = quietExpress()
    app.get('/old', async (_req, res) => void (await runCode(q.code, { res, lines: ['Đặng,1'] })))
    app.get('/new', async (_req, res) => void (await runCode(q.fixedCode, { res, lines: ['Đặng,1'] })))
    const server = app.listen(0, '127.0.0.1')
    await new Promise((r) => server.once('listening', r))
    const { port } = server.address() as { port: number }
    const head = async (path: string) => {
      const res = await fetch(`http://127.0.0.1:${port}${path}`)
      expect(res.headers.get('content-type')).toBe('text/csv; charset=utf-8')
      return Buffer.from(await res.arrayBuffer()).subarray(0, 3).toString('hex')
    }
    try {
      expect([await head('/old'), await head('/new')]).toEqual([Buffer.from('nam').toString('hex'), 'efbbbf'])
    } finally {
      server.close()
    }
    const { pool: many } = await book(names(45))
    const d = get('p3d', 'spot')
    expect(await runCode(d.code, { pool: many }, 'rows.length')).toBe(20)
    expect(await runCode(d.fixedCode, { pool: many }, 'rows.length')).toBe(45)
  })
})
