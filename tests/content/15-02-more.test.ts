import { createHmac } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w15/15-02'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `15-02-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}

type Row = Record<string, unknown>
interface Want { pitch: number; start: number; end: number; who?: string }
const slot = (start: number, end: number, who = 'ha'): Want => ({ pitch: 1, start, end, who })
const { db, pool } = await database(`CREATE TABLE bookings (id serial PRIMARY KEY, pitch_id int, start_h int, end_h int, status text, customer_id text, total int DEFAULT 190000);
  CREATE TABLE payments (txn text UNIQUE, booking_id int);`)
const CLASH = q('p2f', 'spot').fixedCode.join('\n')

/** Sổ mới cho mỗi lần thử: các lượt có sẵn, rồi chạy, rồi xoá. */
async function book<T>(rows: [Want, string][], run: () => Promise<T>) {
  await db.exec('TRUNCATE bookings RESTART IDENTITY; TRUNCATE payments')
  for (const [w, status] of rows) await save(w, status)
  return run()
}
const save = async (w: Want, status: string) => (await pool.query('INSERT INTO bookings (pitch_id, start_h, end_h, status, customer_id) VALUES ($1,$2,$3,$4,$5) RETURNING *', [w.pitch, w.start, w.end, status, w.who ?? 'ha'])).rows[0]!
const clashBy = (sql: string) => async (w: Want) => (await pool.query(sql, [w.pitch, w.start, w.end])).rows.length > 0
const clash = clashBy(CLASH)
const count = async (sql: string) => (await pool.query(sql)).rows.length
const findBooking = async (id: number) => {
  const b = (await pool.query('SELECT * FROM bookings WHERE id = $1', [id])).rows[0]!
  return { ...b, deposit: Math.round((b.total as number) * 30 / 100) } as Row & { id: number; deposit: number; status: string }
}
const holdSlot = async (b: Row) => {
  if (await clash({ pitch: b.pitch_id as number, start: b.start_h as number, end: b.end_h as number })) return false
  await pool.query("UPDATE bookings SET status = 'held' WHERE id = $1", [b.id])
  return true
}
const savePayment = async (txn: string) => (await pool.query('INSERT INTO payments (txn) VALUES ($1) ON CONFLICT (txn) DO NOTHING RETURNING txn', [txn])).rows.length === 1
const seal = (rest: Row) => createHmac('sha512', 'khoa-test').update(JSON.stringify(rest)).digest('hex')
const sealOk = (sig: string, rest: Row) => sig === seal(rest)

/** Chạy một route, ghi mọi câu trả lời. */
async function route(code: string[], scope: Row): Promise<unknown[]> {
  const sent: unknown[] = []
  const res = {
    sendStatus: (n: number) => void sent.push(n),
    status: (n: number) => ({ json: () => void sent.push(n) }),
    json: (x: unknown) => void sent.push(x),
  }
  await runCode(code, { res, clash, save, findBooking, holdSlot, savePayment, sealOk, pool, ...scope })
  return sent
}
const create = (code: string[], w: Want) => route(code, { req: { body: w } })
/** Đoạn của phần học không có dòng lấy want. */
const createSchool = (code: string[], w: Want) => route(code, { want: w })
const finish = (code: string[], rest: Row, sig = seal(rest)) => route(code, { sig, rest })
const minhHeld: [Want, string][] = [[slot(18, 20, 'minh'), 'held']]
const RIGHT = q('p2a', 'spot').fixedCode

describe('15.2 đặt và trùng giờ', () => {
  test('p1a, m2, m5, m8, p3a: 409 rồi 201, sổ chỉ thêm một dòng', () => book(minhHeld, async () => {
    const code = q('p1a', 'trace').code!
    const a = await create(code, slot(19, 21))
    expect(await count('SELECT * FROM bookings')).toBe(1)
    const b = await create(code, slot(20, 22))
    expect([...a, ...b].join(', ')).toBe(q('p1a', 'trace').answer)
    expect(await count('SELECT * FROM bookings')).toBe(2)
  }))
  test('s6a: 17–19 rồi 18–20 khi đã có 16–18', () => book([[slot(16, 18, 'tung'), 'held']], async () => {
    const code = q('s6a', 'trace').code!
    expect([...(await createSchool(code, slot(17, 19))), ...(await createSchool(code, slot(18, 20)))].join(', ')).toBe(q('s6a', 'trace').answer)
  }))
  test('p1b: bút chì không tính, chạm mép không tính', () => book([[slot(18, 20), 'pending'], [slot(20, 22), 'held']], async () => {
    expect(String(await count(q('p1b', 'trace').code!.join('\n')))).toBe(q('p1b', 'trace').answer)
  }))
  test('m6, p3b, s1a: lượt cũ pending thì 201, held thì 409; bỏ điều kiện held thì pending cũng chặn', async () => {
    await book([[slot(18, 20, 'minh'), 'pending']], async () => {
      expect(await create(RIGHT, slot(18, 20))).toEqual([201])
      const loose = CLASH.replace("  AND status = 'held'\n", '')
      expect(await clashBy(loose)(slot(18, 20))).toBe(true)
    })
    await book(minhHeld, async () => expect(await create(RIGHT, slot(18, 20))).toEqual([409]))
  })
  test('p2a, s5c: quên return thì báo 409 mà sổ vẫn thêm dòng', async () => {
    for (const id of ['p2a', 's5c']) {
      const run = id === 'p2a' ? create : createSchool
      await book(minhHeld, async () => {
        expect((await run(q(id, 'spot').code, slot(19, 21)))[0]).toBe(409)
        expect(await count('SELECT * FROM bookings')).toBe(2)
      })
      await book(minhHeld, async () => {
        expect(await run(q(id, 'spot').fixedCode, slot(19, 21))).toEqual([409])
        expect(await count('SELECT * FROM bookings')).toBe(1)
      })
    }
  })
  test('p2b: ghi held ngay thì chưa cọc đã chặn được người khác', async () => {
    await book([], async () => {
      await create(q('p2b', 'spot').code, slot(18, 20, 'minh'))
      expect(await create(RIGHT, slot(18, 20))).toEqual([409])
    })
    await book([], async () => {
      await create(q('p2b', 'spot').fixedCode, slot(18, 20, 'minh'))
      expect(await create(RIGHT, slot(18, 20))).toEqual([201])
    })
  })
  test('p2f: tìm pending thì để lọt người đặt chồng', () => book(minhHeld, async () => {
    expect(await clashBy(q('p2f', 'spot').code.join('\n'))(slot(19, 21))).toBe(false)
    expect(await clash(slot(19, 21))).toBe(true)
  }))
  test('p2c, p3g: tên chủ lấy từ token', async () => {
    const saved: unknown[] = []
    const scope = { req: { body: { pitchId: 1, customerId: 'minh' }, user: { sub: 'ha' } }, saveFor: async (who: string) => void saved.push(who) }
    await route(q('p2c', 'spot').code, scope)
    await route(q('p2c', 'spot').fixedCode, scope)
    expect(saved).toEqual(['minh', 'ha'])
  })
  test('p1h: Hà 404, Minh 200', () => book([[slot(18, 20, 'minh'), 'held']], async () => {
    const ask = (sub: string) => route(q('p1h', 'trace').code!, { req: { params: { id: 1 }, user: { sub } } })
    expect((await ask('ha')).map(String)).toEqual([q('p1h', 'trace').answer])
    expect((await ask('minh'))[0]).toMatchObject({ customer_id: 'minh' })
  }))
})

describe('15.2 cọc và giữ giờ', () => {
  const pending: [Want, string][] = [[slot(18, 20, 'minh'), 'pending']]
  const state = async () => [(await findBooking(1)).status, await count('SELECT * FROM payments')]
  const paid = { ref: 1, amount: 57000, txn: 'T1' }
  test('p1c, p1d, p3d, s6d: sửa chữ 400, dấu thật tiền lệch 409, thư thật 200', () => book(pending, async () => {
    const code = q('p1c', 'trace').code!
    expect(await finish(code, { ...paid, amount: 1000 }, seal(paid))).toEqual([400])
    expect(await state()).toEqual(['pending', 0])
    expect(await finish(code, { ...paid, amount: 1000 })).toEqual([409])
    expect(await state()).toEqual(['pending', 0])
    expect(await finish(code, paid)).toEqual([200])
    expect(await state()).toEqual(['held', 1])
  }))
  test('p1e, p3e: cùng một mã hai lần', () => book(pending, async () => {
    const once = async () => route(q('p1e', 'trace').code!, { txn: 'T1', b: await findBooking(1) })
    expect([...(await once()), ...(await once())]).toEqual([200, 200])
    expect(await state()).toEqual(['held', 1])
    await expect(pool.query("INSERT INTO payments (txn) VALUES ('T1')")).rejects.toThrow(/unique/)
  }))
  test('p1f, p3f: người cọc sau được hoàn tiền', () => book([...pending, [slot(18, 20, 'ha'), 'pending']], async () => {
    const back: string[] = []
    const pay = async (id: number, txn: string) => route(q('p1f', 'trace').code!, { b: await findBooking(id), txn, refund: async (t: string) => void back.push(t) })
    expect(await pay(2, 'T-ha')).toEqual([200])
    expect(await pay(1, 'T-minh')).toEqual([409])
    expect([back, (await findBooking(1)).status, (await findBooking(2)).status]).toEqual([['T-minh'], 'pending', 'held'])
  }))
  test('p1g, s5d: cọc là 30% giá trong sổ', () => book(pending, async () => {
    const printed: string[] = []
    const console = { log: (...x: unknown[]) => void printed.push(x.join(' ')) }
    await route(q('p1g', 'trace').code!, { req: { body: { deposit: 1000 } }, id: 1, console })
    expect(printed.join(', rồi ')).toBe(q('p1g', 'trace').answer)
    await runCode(q('s5d', 'trace').code!, { console })
    expect(printed.at(-1)).toBe(q('s5d', 'trace').answer)
  }))
  test('p2d, p3c, s6f: ký theo giá trong sổ dù khách gửi 1000', () => book(pending, async () => {
    const signed = async (code: string[]) => (await route(code, { id: 1, req: { body: { deposit: 1000 } }, signPay: (_: number, coc: number) => coc }))[0]
    expect(await signed(q('p2d', 'spot').code)).toBe(1000)
    expect(await signed(q('p2d', 'spot').fixedCode)).toBe(57000)
  }))
  test('p2e, s6b: ghi trước khi kiểm thì từ chối rồi mà sổ vẫn đổi', async () => {
    const bad = { ...paid, amount: 1000 }
    await book(pending, async () => {
      expect(await finish(q('p2e', 'spot').code, paid, 'dau-gia')).toEqual([400])
      expect((await state())[0]).toBe('held')
    })
    await book(pending, async () => {
      expect(await finish(q('p2e', 'spot').fixedCode, paid, 'dau-gia')).toEqual([400])
      expect((await state())[0]).toBe('pending')
    })
    await book(pending, async () => {
      const go = async (code: string[]) => route(code, { rest: bad, b: await findBooking(1) })
      expect(await go(q('s6b', 'spot').fixedCode)).toEqual([409])
      expect((await state())[1]).toBe(0)
      expect(await go(q('s6b', 'spot').code)).toEqual([409])
      expect((await state())[1]).toBe(1)
    })
  })
  test('s6e: phiếu cũ chỉ in 200', async () => {
    const printed: string[] = []
    await runCode(q('s6e', 'trace').code!, { savePayment: async () => false, console: { log: (x: string) => void printed.push(x) } })
    expect(printed.join(', ')).toBe(q('s6e', 'trace').answer)
  })
})

describe('15.2 trang web và các cửa', () => {
  test('p2g: 409 thì ở lại trang', async () => {
    const go = async (code: string[], ok: boolean) => {
      const seen: string[] = []
      await runCode(code, { want: {}, book: async () => ({ ok }), navigate: (p: string) => void seen.push(p), showError: () => void seen.push('lỗi') })
      return seen
    }
    expect(await go(q('p2g', 'spot').code, false)).toEqual(['/pay', 'lỗi'])
    expect(await go(q('p2g', 'spot').fixedCode, false)).toEqual(['lỗi'])
    expect(await go(q('p2g', 'spot').fixedCode, true)).toEqual(['/pay'])
  })
  test('p2h: chỉ cửa tạo thư trả cọc bị hở', async () => {
    const codes = async (code: string[]) => {
      const app = quietExpress()
      const ok = (_req: unknown, res: { sendStatus: (n: number) => void }) => res.sendStatus(200)
      const requireAuth = (req: { headers: Row }, res: { sendStatus: (n: number) => void }, next: () => void) => (req.headers.authorization ? next() : res.sendStatus(401))
      await runCode(code, { router: app, requireAuth, createBooking: ok, createPayment: ok, finishPayment: ok })
      return withServer(app, async (send) => [(await send('/bookings', { method: 'POST' })).status, (await send('/bookings/7/payment', { method: 'POST' })).status, (await send('/payments/return')).status])
    }
    expect(await codes(q('p2h', 'spot').code)).toEqual([401, 200, 200])
    expect(await codes(q('p2h', 'spot').fixedCode)).toEqual([401, 401, 200])
  })
})
