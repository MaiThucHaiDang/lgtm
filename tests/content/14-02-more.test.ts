import { beforeEach, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w14/14-02'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => all.find((x) => x.id === `14-02-${id}` && x.kind === kind) as QuestionOf<K>
const { db, pool } = await database('')

interface Booking { id: number; total: number; status: string }
const findBooking = async (id: unknown) => (await pool.query('SELECT * FROM bookings WHERE id = $1', [id])).rows[0] as unknown as Booking
const markPaid = (id: number) => pool.query("UPDATE bookings SET status = 'paid' WHERE id = $1", [id])
const signPay = (id: unknown, amount: unknown) => ({ id: Number(id), amount })
const sigOk = (query: Record<string, string>) => query.sig === 'that'

/** Bọc trong { } để đề được tự khai báo lại id, total… */
async function run(code: string[], req: { id?: string; body?: unknown; query?: Record<string, string> }, before = '') {
  const out = { status: 200, json: undefined as unknown, sent: false, log: [] as string[] }
  const res = {
    status: (s: number) => ((out.status = s), res),
    json: (v: unknown) => ((out.json = v), (out.sent = true), res),
    send: (v: unknown) => ((out.json = v), (out.sent = true), res),
    end: () => ((out.sent = true), res),
  }
  const r = { params: { id: req.id ?? '1' }, body: req.body ?? {}, query: req.query ?? {} }
  const log = (...xs: unknown[]) => void out.log.push(xs.join(' '))
  await runCode([before, '{', ...code, '}'], { req: r, res, pool, findBooking, markPaid, signPay, sigOk, id: req.id ?? '1', amount: r.query.amount, console: { log } })
  return out
}
const signed = (amount: number | string) => ({ query: { sig: 'that', amount: String(amount) } })
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const picks = (xs: string[], n: number): string[][] => (n === 0 ? [[]] : xs.flatMap((x, i) => picks([...xs.slice(0, i), ...xs.slice(i + 1)], n - 1).map((p) => [x, ...p])))

beforeEach(async () => {
  await db.exec(`DROP TABLE IF EXISTS bookings, payments;
    CREATE TABLE bookings (id INTEGER PRIMARY KEY, total INTEGER, status TEXT);
    INSERT INTO bookings VALUES (1, 190000, 'placed'), (2, 50000, 'placed'), (3, 200000, 'placed'), (4, 185005, 'placed'), (5, 1800000, 'placed');
    CREATE TABLE payments (booking_id INTEGER, amount INTEGER);`)
})

const CHEAT = { amount: 1000, total: 1000, percent: 1, ref: 2, booking: { id: 1, total: 1000 } }

describe('14.2 đầu gửi: khách ăn gian trong body', () => {
  test.each([
    ['m3', 190000], ['p1a', 190000], ['p1b', 57000], ['p1c', 190000], ['p1d', 190000], ['p1e', 190000], ['p1f', 190000], ['p1g', 190000],
    ['s5f', 190000], ['s6a', 57000],
  ])('%s: bản sai ký số của khách, bản sửa ký %i', async (id, right) => {
    const spot = q(id, 'spot')
    expect((await run(spot.fixedCode, { body: CHEAT })).json).toEqual({ id: 1, amount: right })
    expect((await run(spot.code, { body: CHEAT })).json).not.toEqual({ id: 1, amount: right })
  })
  test('p1a không gửi amount thì bản sai vẫn ký đúng, nên 44 test vẫn xanh', async () => {
    expect((await run(q('p1a', 'spot').code, {})).json).toEqual({ id: 1, amount: 190000 })
  })
  test('p1h phiếu đúng mà sổ payments sai', async () => {
    const spot = q('p1h', 'spot')
    const sum = async () => (await pool.query('SELECT amount FROM payments')).rows.map((r) => r.amount)
    expect((await run(spot.code, { body: CHEAT })).json).toEqual({ id: 1, amount: 190000 })
    expect(await sum()).toEqual([1000])
    await run(spot.fixedCode, { body: CHEAT })
    expect(await sum()).toEqual([1000, 190000])
  })
  test('p3g cọc của 1.800.000 là 540.000 dù khách gửi 1000', async () => {
    const out = await run([q('p3g', 'oral').line, 'res.json(signPay(b.id, coc));'], { id: '5', body: CHEAT }, 'const b = await findBooking(id);')
    expect(out.json).toEqual({ id: 5, amount: 540000 })
  })
})

describe('14.2 đoán kết quả', () => {
  test.each(['m4', 'm8', 'p2c', 'p2d', 'p2f', 's5e'])('%s in ra đúng như đáp án', async (id) => {
    expect((await run(q(id, 'trace').code!, {})).log.join(', ')).toBe(q(id, 'trace').answer)
  })
  test.each(['p2b', 'p2h'])('%s đọc lại sổ', async (id) => {
    expect((await run(q(id, 'trace').code!, signed(1000))).log.join(', ')).toBe(q(id, 'trace').answer)
  })
  test('s6b lệch thì dừng', async () => {
    expect((await run(q('s6b', 'trace').code!, signed(180000))).log.join(', ')).toBe(q('s6b', 'trace').answer)
  })
  test('p2a từ chối và giữ sổ; đủ tiền thì paid; dấu giả thì 400', async () => {
    const { code, answer } = q('p2a', 'trace')
    const out = await run(code!, signed(1000))
    expect(`${out.status} ${out.json}`).toBe(answer)
    expect((await run(code!, { query: { sig: 'gia', amount: '190000' } })).status).toBe(400)
    expect((await findBooking(1)).status).toBe('placed')
    expect((await run(code!, signed(190000))).status).toBe(200)
    expect((await findBooking(1)).status).toBe('paid')
  })
  test('p2g và m7: đang chờ cọc thì 60000 mới khớp', async () => {
    const { code, answer } = q('p2g', 'trace')
    expect(String((await run(code!, signed(200000))).status)).toBe(answer)
    expect((await run(code!, signed(60000))).status).toBe(200)
  })
  test.each(['p2e', 's6c'])('%s PostgreSQL cắt phần lẻ', async (id) => {
    expect(String(Object.values((await pool.query(q(id, 'trace').code!.join('\n'))).rows[0]!)[0])).toBe(q(id, 'trace').answer)
  })
  test('các con số nói trong lời giải thích', () => {
    expect(Math.round((155555 * 30) / 100)).toBe(46667)
    expect(Math.round((15 * 30) / 100)).toBe(5)
    expect(String(41000 * 0.7)).toBe('28699.999999999996')
    expect(Math.round(10.5)).toBe(11)
  })
  test('s6f thiếu Number() thì trả đủ vẫn 409', async () => {
    const code = q('s6f', 'parry').code!
    const b = 'const b = await findBooking(1);'
    expect((await run(code, signed(190000), b)).status).toBe(409)
    expect((await run(code.map((l) => l.replace('req.query.amount', 'Number(req.query.amount)')), signed(190000), b)).status).toBe(200)
  })
})

describe('14.2 lò rèn: chỉ đáp án khai báo mới chạy đúng', () => {
  const B = 'const b = await findBooking(1);'
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const paysOnlyInFull = async (code: string[]) => {
    const low = await run(code, signed(1000), B)
    const kept = (await findBooking(1)).status === 'placed'
    const full = await run(code, signed(190000), B)
    return low.status === 409 && kept && full.status === 200 && (await findBooking(1)).status === 'paid'
  }
  const checks: Record<string, (code: string[]) => Promise<boolean>> = {
    m6: paysOnlyInFull,
    p3b: paysOnlyInFull,
    p3a: async (code) => same((await run(code, { body: CHEAT })).json, { id: 1, amount: 190000 }),
    s5d: async (code) => same((await run(code, { body: CHEAT })).json, { id: 1, amount: 190000 }),
    p3c: async (code) => same((await run([...code, 'res.json([coc, con]);'], { id: '4' }, 'const b = await findBooking(id);')).json, [55502, 129503]),
    p3d: async (code) => same((await run([...code, 'res.json(amount);'], { body: CHEAT })).json, 190000),
    s6d: async (code) => {
      const fake = await run(code, { query: { sig: 'gia', amount: '190000' } }, B)
      const low = await run(code, signed(1000), B)
      return fake.status === 400 && low.status === 409 && (await run(code, signed(190000), B)).status === 200
    },
  }
  const reset = () => db.exec("UPDATE bookings SET status = 'placed'")
  test.each(Object.keys(checks))('%s', async (id) => {
    const f = q(id, 'forge')
    const slots = f.template.join('').split('▢').length - 1
    const good: string[][] = []
    for (const p of picks(f.tokens, slots)) {
      await reset()
      if (await checks[id]!(fill(f.template, p)).catch(() => false)) good.push(p)
    }
    expect(good).toEqual(f.accepts)
  })
  test('p3e bài test đỏ khi route quên so tiền, xanh khi route so đủ', async () => {
    const f = q('p3e', 'forge')
    const good = q('p2a', 'trace').code!
    const bad = [...good.slice(0, 4), ...good.slice(8)]
    const against = (route: string[], tokens: string[]) => runCode(fill(f.template, tokens), { expect, findBooking, returnWith: (n: number) => run(route, signed(n)) })
    await against(good, f.accepts[0]!)
    await expect(against(bad, f.accepts[0]!)).rejects.toThrow()
    await reset()
    await expect(against(good, ['200', "'paid'"])).rejects.toThrow()
  })
  test('p3f dòng so tiền trong câu vấn đáp', async () => {
    const code = [q('p3f', 'oral').line, 'await markPaid(b.id);']
    expect(await paysOnlyInFull(code)).toBe(true)
  })
})
