import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w16/16-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `16-01-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}

const { db, pool } = await database('CREATE TABLE bookings (id int PRIMARY KEY, status text, customer_id text)')
const put = async (id: number, status: string, who = 'minh') => {
  await db.exec('TRUNCATE bookings')
  await pool.query('INSERT INTO bookings VALUES ($1, $2, $3)', [id, status, who])
}
const statusOf = async (id: number) => (await pool.query('SELECT status FROM bookings WHERE id = $1', [id])).rows[0]?.status
const findBooking = async (id: number) => (await pool.query('SELECT * FROM bookings WHERE id = $1', [id])).rows[0]

/** Chạy một route, trả về con số nó gửi. */
async function route(code: string[], id: number, extra: Record<string, unknown> = {}) {
  const sent: number[] = []
  const res = { sendStatus: (n: number) => void sent.push(n), json: () => void sent.push(200) }
  await runCode(code, { res, pool, findBooking, id, ...extra })
  expect(sent).toHaveLength(1)
  return sent[0]
}
const press = async (code: string[], from: string, id = 7) => {
  await put(7, from)
  return [await route(code, id), await statusOf(7)]
}
const ROUTE = q('p1a', 'parry').code!
const HUY = q('p1e', 'parry').code!
const HOLD = q('p1d', 'parry').code!.join('\n')
const CANCEL = "UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND status = 'held' RETURNING id"

describe('16.1 nút Vào sân', () => {
  test('p1a, m3, p1c, m4, p1b, p3a, p3b, p3d: đúng bước 200, sai bước 409, không có 404', async () => {
    expect(await press(ROUTE, 'held')).toEqual([200, 'played'])
    expect(await press(ROUTE, 'pending')).toEqual([409, 'pending'])
    expect(await press(ROUTE, 'cancelled')).toEqual([409, 'cancelled'])
    expect(await press(ROUTE, 'played')).toEqual([409, 'played'])
    expect(await press(ROUTE, 'held', 500)).toEqual([404, 'held'])
  })
  test('p1g, p3c: hai người bấm cùng lúc, đúng một người thắng', async () => {
    await put(7, 'held')
    const got = await Promise.all([route(ROUTE, 7), route(ROUTE, 7)])
    expect(got.sort()).toEqual([200, 409])
  })
  test('m2, m5, s5c, s6b: đếm dòng đổi', async () => {
    await put(7, 'pending')
    expect(String((await pool.query(q('m2', 'trace').code!.join('\n'), [7])).rows.length)).toBe(q('m2', 'trace').answer)
    const run = async (code: string[], scope: Record<string, unknown>) => {
      const out: string[] = []
      await runCode(code, { pool, console: { log: (...x: unknown[]) => void out.push(x.join(' ')) }, ...scope })
      return out
    }
    await put(7, 'held')
    expect(await run(q('m5', 'trace').code!, { PLAY: q('m2', 'trace').code!.join('\n') })).toEqual([q('m5', 'trace').answer])
    await put(3, 'pending')
    expect(String((await pool.query(q('s5c', 'trace').code!.join('\n'), [3])).rows.length)).toBe(q('s5c', 'trace').answer)
    await put(3, 'pending')
    expect((await run(q('s6b', 'trace').code!, { HOLD })).join(' rồi ')).toBe(q('s6b', 'trace').answer)
  })
})

describe('16.1 nút Huỷ và bước cọc', () => {
  test('m7, p1e, p1f, p3e, s6a: chỉ pending và held huỷ được', async () => {
    expect(await press(HUY, 'pending')).toEqual([200, 'cancelled'])
    expect(await press(HUY, 'held')).toEqual([200, 'cancelled'])
    expect(await press(HUY, 'played')).toEqual([409, 'played'])
    expect(await press(HUY, 'cancelled')).toEqual([409, 'cancelled'])
  })
  test('p1h: Hà huỷ của Minh thì 404, Minh huỷ thì 200', async () => {
    const as = async (sub: string) => {
      await put(7, 'held')
      const findMine = async (id: number) => (await pool.query('SELECT * FROM bookings WHERE id = $1 AND customer_id = $2', [id, sub])).rows[0]
      return [await route(q('p1h', 'parry').code!, 7, { req: { user: { sub } }, findMine }), await statusOf(7)]
    }
    expect(await as('ha')).toEqual([404, 'held'])
    expect(await as('minh')).toEqual([200, 'cancelled'])
  })
  test('p1d, p2h, s6d: cọc tới trễ', async () => {
    const late = async (sql: string, from: string) => {
      await put(7, from)
      await pool.query(sql, [7])
      return statusOf(7)
    }
    expect(await late(HOLD, 'cancelled')).toBe('cancelled')
    expect(await late(q('p2h', 'spot').code.join('\n'), 'cancelled')).toBe('held')
    expect(await late(q('p2h', 'spot').fixedCode.join('\n'), 'cancelled')).toBe('cancelled')
    expect(await late(q('p2h', 'spot').fixedCode.join('\n'), 'pending')).toBe('held')
  })
  test('p2f, p3g, s6f: hoàn tiền mấy lần', async () => {
    const twice = async (code: string[]) => {
      let back = 0
      await put(7, 'held')
      const refund = async () => void back++
      return [await route(code, 7, { CANCEL, refund }), await route(code, 7, { CANCEL, refund }), back]
    }
    expect(await twice(q('p2f', 'spot').code)).toEqual([200, 409, 2])
    expect(await twice(q('p2f', 'spot').fixedCode)).toEqual([200, 409, 1])
    let back = 0
    await put(7, 'held')
    for (let i = 0; i < 2; i++) await runCode(q('s6f', 'parry').code!, { pool, CANCEL, id: 7, refund: async () => void back++ })
    expect(back).toBe(1)
  })
})

describe('16.1 các dòng sai', () => {
  test('p2a, p3c: huỷ chen giữa lúc nhìn và lúc ghi', async () => {
    const chen = async (code: string[]) => {
      await put(7, 'held')
      // Khách huỷ ngay trước lệnh ghi đầu tiên của route.
      const slow = {
        query: async (sql: string, params?: unknown[]) => {
          if (/^\s*UPDATE/.test(sql)) await pool.query(CANCEL, [7])
          return pool.query(sql, params)
        },
      }
      return [await route(code, 7, { pool: slow }), await statusOf(7)]
    }
    expect(await chen(q('p2a', 'spot').code)).toEqual([200, 'played'])
    expect(await chen(q('p2a', 'spot').fixedCode)).toEqual([409, 'cancelled'])
  })
  test('p2b: đòi pending thì chưa cọc vào được, đã cọc bị 409', async () => {
    expect(await press(q('p2b', 'spot').code, 'pending')).toEqual([200, 'played'])
    expect(await press(q('p2b', 'spot').code, 'held')).toEqual([409, 'held'])
  })
  test('p2c, m8, s6c: rows rỗng vẫn là có', async () => {
    expect(await press(q('p2c', 'spot').code, 'pending')).toEqual([200, 'pending'])
    const go = async (code: string[]) => {
      await put(7, 'played')
      return route(code, 7, { HOLD })
    }
    expect(await go(q('s6c', 'spot').code)).toBe(200)
    expect(await go(q('s6c', 'spot').fixedCode)).toBe(409)
  })
  test('p2d: tráo 404 với 409', async () => {
    expect(await press(q('p2d', 'spot').code, 'cancelled')).toEqual([404, 'cancelled'])
    expect(await press(q('p2d', 'spot').code, 'held', 999)).toEqual([409, 'held'])
  })
  test('p2e: đá xong vẫn huỷ được', async () => {
    expect(await press(q('p2e', 'spot').code, 'played')).toEqual([200, 'cancelled'])
    expect(await press(q('p2e', 'spot').fixedCode, 'played')).toEqual([409, 'played'])
    expect(await press(q('p2e', 'spot').fixedCode, 'held')).toEqual([200, 'cancelled'])
  })
  test('p2g, p3f: khách tự viết trạng thái', async () => {
    const vip = async (code: string[]) => {
      await put(7, 'held')
      // Trong đề, id lấy ra từ req nên không đưa sẵn.
      const sent: number[] = []
      await runCode(code, { pool, req: { params: { id: 7 }, body: { status: 'vip' } }, res: { sendStatus: (n: number) => void sent.push(n) } })
      return [sent[0], await statusOf(7)]
    }
    expect(await vip(q('p2g', 'spot').code)).toEqual([200, 'vip'])
    expect(await vip(q('p2g', 'spot').fixedCode)).toEqual([200, 'cancelled'])
  })
  test('s5f, m1: thiếu trạng thái thì pending nhảy thẳng tới played', async () => {
    const go = async (code: string[]) => {
      await put(7, 'pending')
      return (await pool.query(code.join('\n'), [7])).rows.length
    }
    expect(await go(q('s5f', 'spot').code)).toBe(1)
    expect(await go(q('s5f', 'spot').fixedCode)).toBe(0)
  })
})
