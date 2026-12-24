import { createHmac, timingSafeEqual } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w14/14-04'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
/** Điền các mảnh vào chỗ trống theo thứ tự. */
const fill = (q: QuestionOf<'forge'>, tokens = q.accepts[0]!) => {
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => tokens[i++]!))
}

const KEY = 'khoa-chi-dung-trong-test'
type Data = Record<string, string | number>
/** Ký như §10: sắp tham số theo tên, nối thành chuỗi, HMAC-SHA512. */
const sign = (data: Data, key: string) =>
  createHmac('sha512', key).update(Object.keys(data).sort().map((k) => `${k}=${data[k]}`).join('&')).digest('hex')
const sigOk = (q: Record<string, string>) => {
  const { sig, ...rest } = q
  const want = Buffer.from(sign(rest, KEY))
  const got = Buffer.from(sig ?? '')
  return want.length === got.length && timingSafeEqual(want, got)
}
const paper = (more: Data = {}, key = KEY): Record<string, string> => {
  const d: Data = { ref: 1, status: 'ok', amount: 60000, txn: 'T1', ...more }
  return Object.fromEntries(Object.entries({ ...d, sig: sign(d, key) }).map(([k, v]) => [k, String(v)]))
}

/** Lượt 1 của Minh, lượt 2 của Tùng, cùng muốn ô 17h; giá 200.000đ, cọc 60.000đ. */
async function shop(owner: number | null = null) {
  const { db, pool } = await database(`
    CREATE TABLE bookings (id SERIAL PRIMARY KEY, slot TEXT DEFAULT '17h', price INT DEFAULT 200000, deposit INT, status TEXT);
    CREATE TABLE slots (id TEXT PRIMARY KEY, booking_id INT);
    CREATE TABLE payments (txn TEXT PRIMARY KEY);
    INSERT INTO bookings (deposit, status) VALUES (60000, 'pending'), (60000, 'pending');
    INSERT INTO slots VALUES ('17h', ${owner ?? 'NULL'});`)
  const lines: string[] = []
  const findBooking = async (id: unknown) => (await pool.query('SELECT * FROM bookings WHERE id = $1', [id])).rows[0]!
  // Đúng hai lệnh SQL mà chương nối dạy.
  const savePayment = async (txn: string) => (await db.query('INSERT INTO payments (txn)\n  VALUES ($1)\n  ON CONFLICT (txn) DO NOTHING', [txn])).affectedRows === 1
  const holdSlot = async (b: Record<string, unknown>) =>
    (await db.query('UPDATE slots SET booking_id = $1 WHERE id = $2 AND booking_id IS NULL', [b.id, b.slot])).affectedRows === 1
  const newBooking = async (slot: string) => (await pool.query("INSERT INTO bookings (slot, deposit, status) VALUES ($1, 60000, 'pending') RETURNING *", [slot])).rows[0]!
  const demPhieu = async () => Number((await pool.query('SELECT count(*) AS n FROM payments')).rows[0]!.n)
  const scope = {
    pool, findBooking, savePayment, holdSlot, newBooking, demPhieu, sign, sigOk, key: KEY, id: 1, slot: '17h',
    minh: await findBooking(1), console: { log: (...x: unknown[]) => void lines.push(x.join(' ')) },
    process: { env: { GATEWAY_SECRET: KEY } as Record<string, string> },
  }
  return { db, pool, lines, scope, demPhieu, owner: async () => (await pool.query('SELECT booking_id FROM slots')).rows[0]!.booking_id }
}

/** Chạy đoạn code như thân một route thật, trả về mã và chủ của ô giờ. */
async function route(code: string[], q: Record<string, string>) {
  const s = await shop()
  const app = quietExpress()
  app.get('/r', async (req, res) => {
    await runCode(code, { ...s.scope, req, res, ...(code[0]!.startsWith('const q') ? {} : { q: req.query }) })
    if (!res.headersSent) res.json({ paid: true })
  })
  const r = await withServer(app, (send) => send(`/r?${new URLSearchParams(q)}`))
  return { status: r.status, text: r.text, owner: await s.owner(), payments: await s.demPhieu() }
}

describe('14-04 chặng 3: phiếu quay về', () => {
  const cases: [string, Record<string, string>, number, number][] = [
    // id, phiếu, mã của bản sai, mã của bản đúng
    ['14-04-p2a', { ...paper(), txn: 'T9' }, 400, 400],
    ['14-04-p2b', paper({ amount: 1000 }), 200, 409],
    ['14-04-p2d', paper({ status: 'fail' }), 200, 200],
    ['14-04-p2e', { ...paper(), sig: 'abc' }, 200, 400],
    ['14-04-s6c', paper({ amount: 1000 }), 409, 409],
  ]
  test.each(cases)('%s: bản sai để lọt, bản đúng chặn', async (id, q, badStatus, goodStatus) => {
    const s = question(id, 'spot')
    const bad = await route(s.code, q)
    expect([bad.status, bad.owner]).toEqual([badStatus, 1])
    const good = await route(s.fixedCode, q)
    expect([good.status, good.owner, good.payments]).toEqual([goodStatus, null, 0])
    expect((await route(s.fixedCode, paper())).owner).toBe(1)
  })
  test('p2c: khách cọc đủ bị đuổi oan', async () => {
    const s = question('14-04-p2c', 'spot')
    expect(await route(s.code, paper())).toMatchObject({ status: 409, owner: null })
    expect(await route(s.fixedCode, paper())).toMatchObject({ status: 200, owner: 1 })
    expect(await route(s.fixedCode, paper({ amount: 1000 }))).toMatchObject({ status: 409, owner: null })
  })
  test('hàm check: 409, 400, và dấu sai được bắt trước', async () => {
    const run = async (id: string, q: Record<string, string>) => {
      const t = question(id, 'trace')
      const out = await runCode(t.code!, { sigOk }, 'check')
      expect(String((out as (q: unknown, b: unknown) => unknown)(q, { deposit: 60000 }))).toBe(t.answer)
    }
    await run('14-04-p3d', paper({ amount: 1000 }))
    await run('14-04-p3e', { ...paper({ status: 'fail' }), status: 'ok' })
    await run('14-04-s6a', { ...paper(), amount: '1000' })
    expect(question('14-04-m8', 'parry').answer).toBe('409')
  })
})

describe('14-04 chặng 1 và 2', () => {
  test('p2f: giữ sân ngay lúc bấm thì chưa cọc cũng mất sân', async () => {
    const s = question('14-04-p2f', 'spot')
    for (const [code, taken] of [[s.code, true], [s.fixedCode, false]] as const) {
      const w = await shop()
      await runCode([...code], { ...w.scope, res: { json: () => {} } })
      expect((await w.owner()) !== null).toBe(taken)
    }
  })
  test('p1a, s6d, p1e: ký đúng số tiền, không để lộ khoá', async () => {
    const w = await shop()
    const req = { body: { amount: 1000 } }
    const want = sign({ ref: 1, amount: 60000 }, KEY)
    expect(await runCode(fill(question('14-04-p1a', 'forge')), { ...w.scope, req }, 'sig')).toBe(want)
    expect(await runCode(fill(question('14-04-p1a', 'forge'), ['req.body.amount', 'process.env.GATEWAY_SECRET']), { ...w.scope, req }, 'sig')).toBe(sign({ ref: 1, amount: 1000 }, KEY))
    expect(await runCode(fill(question('14-04-s6d', 'forge')), { ...w.scope, b: w.scope.minh, req }, 'sig')).toBe(want)
    const url = String(await runCode(fill(question('14-04-p1e', 'forge')), { sign, key: KEY, PAY: 'http://cong/pay', data: { ref: 1, amount: 60000 } }, 'url'))
    expect(url).toBe(`http://cong/pay?ref=1&amount=60000&sig=${want}`)
    expect(url).not.toContain(KEY)
  })
  test('p1b: lượt mới là pending, cọc 60.000đ', async () => {
    const w = await shop()
    await runCode(fill(question('14-04-p1b', 'forge')), { pool: w.pool, price: 200000 })
    expect((await w.pool.query('SELECT deposit, status FROM bookings WHERE id = 3')).rows).toEqual([{ deposit: 60000, status: 'pending' }])
  })
  test('p1f: đã cọc thì 409, đang chờ thì được ký', async () => {
    for (const [status, sent] of [['held', 409], ['pending', 0]] as const) {
      let code = 0
      const res = { status: (n: number) => ((code = n), { end: () => {} }) }
      await runCode(fill(question('14-04-p1f', 'forge')), { b: { status }, res, sign, data: { ref: 1 }, key: KEY })
      expect(code).toBe(sent)
    }
  })
  test('p1g và p1h: hạn 10 phút, hai phần cộng lại đúng giá', async () => {
    const code = fill(question('14-04-p1g', 'forge'))
    const min = 60_000
    expect(await runCode(code, { lucDat: Date.now() - 9 * min }, 'conHan')).toBe(true)
    expect(await runCode(code, { lucDat: Date.now() - 11 * min }, 'conHan')).toBe(false)
    for (const price of [200000, 185555]) {
      const [d, r] = (await runCode(fill(question('14-04-p1h', 'forge')), { b: { price } }, '[deposit, rest]')) as number[]
      expect(d! + r!).toBe(price)
    }
  })
})

describe('14-04 khoá ở env', () => {
  test('m5, s5f: khoá trong code ký ra dấu mà ai đọc code cũng làm được', async () => {
    const w = await shop()
    const m5 = question('14-04-m5', 'spot')
    const { key: _k, ...scope } = w.scope
    expect(await runCode(m5.code, scope, 'sig')).toBe(sign({ ref: 1, amount: 60000 }, 'k7-khuon-dau'))
    expect(await runCode(m5.fixedCode, scope, 'sig')).toBe(sign({ ref: 1, amount: 60000 }, KEY))
    const { id: _i, ...rest } = scope
    expect(await runCode(question('14-04-s5f', 'spot').fixedCode, { ...rest, req: { params: { id: 1 } } }, 'key')).toBe(KEY)
  })
  test('p1c: thiếu khoá thì dừng', async () => {
    const code = fill(question('14-04-p1c', 'forge'))
    await expect(runCode(code, { process: { env: {} } })).rejects.toThrow('Thiếu GATEWAY_SECRET')
    await runCode(code, { process: { env: { GATEWAY_SECRET: KEY } } })
  })
  test('p2g: log lộ khoá, bản sửa thì không', async () => {
    const s = question('14-04-p2g', 'spot')
    for (const [code, leaks] of [[s.code, true], [s.fixedCode, false]] as const) {
      const out: string[] = []
      await runCode([...code], { process: { env: { GATEWAY_SECRET: KEY } }, sign, data: { ref: 1 }, console: { log: (...x: unknown[]) => void out.push(x.join(' ')) } })
      expect(out.join().includes(KEY)).toBe(leaks)
    }
  })
  test('p2h: khoá dự phòng nhận dấu giả, bản sửa thì dừng', async () => {
    const s = question('14-04-p2h', 'spot')
    const data = { ref: 1 }
    const scope = { process: { env: {} }, sign, data, q: { sig: sign(data, 'test-123') } }
    expect(await runCode(s.code, scope, 'ok')).toBe(true)
    await expect(runCode(s.fixedCode, scope, 'ok')).rejects.toThrow('Thiếu khoá')
  })
})

describe('14-04 chặng 4: ghi nhận', () => {
  test.each([['14-04-p3a', 2], ['14-04-p3c', 2], ['14-04-p3g', null], ['14-04-m4', null]] as const)('%s in đúng như đáp án', async (id, owner) => {
    const w = await shop(owner)
    const t = question(id, 'trace')
    await runCode(t.code!, w.scope)
    expect(w.lines.join(', ')).toBe(t.answer)
    expect(await w.owner()).toBe(owner)
  })
  test('s6e: phiếu T1 đã có thì chỉ in Xong', async () => {
    const w = await shop()
    const t = question('14-04-s6e', 'trace')
    await w.scope.savePayment('T1')
    await runCode(t.code!, w.scope)
    expect(w.lines.join(', ')).toBe(t.answer)
  })
  test('p3b, p3f, s6b: câu SQL trong đề', async () => {
    const b = await shop()
    await b.db.exec(question('14-04-p3b', 'trace').code!.join('\n'))
    expect(await b.owner()).toBe(1)
    const f = await shop(2)
    await f.db.exec(question('14-04-p3f', 'trace').code!.join('\n'))
    expect(await f.owner()).toBe(1)
    const s = await shop(2)
    expect((await s.db.query(question('14-04-s6b', 'trace').code!.join('\n'))).affectedRows).toBe(0)
    expect(await s.owner()).toBe(2)
  })
  test('m6: phiếu tới hai lần chỉ ghi một dòng; phiếu muộn mà ô còn trống thì vẫn giữ được', async () => {
    const w = await shop()
    const code = fill(question('14-04-m6', 'forge'))
    const scope = { ...w.scope, q: paper(), b: w.scope.minh, res: { json: () => {} } }
    await runCode(code, scope)
    await runCode(code, scope)
    expect([await w.demPhieu(), await w.owner()]).toEqual([1, 1])
  })
  test('s5d: chỉ hoàn tiền khi không giữ được', async () => {
    for (const [owner, times] of [[2, 1], [null, 0]] as const) {
      const w = await shop(owner)
      let n = 0
      await runCode(fill(question('14-04-s5d', 'forge')), { ...w.scope, b: w.scope.minh, q: paper(), refund: async () => void n++ })
      expect(n).toBe(times)
    }
  })
})
