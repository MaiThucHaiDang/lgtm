import express from 'express'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w05/05-01'
import type { Question } from '../../src/content/schema'
import { finder } from './react-that'
import { runCode } from './helpers'

const { question, fill } = finder(level)
const NAMES = ['Sân 1', 'Sân 2', 'Sân 3']
let base = ''
let close = () => {}
beforeAll(async () => {
  const app = express()
  app.get(['/api/pitches', '/pitches'], (_q, r) => void r.json(NAMES))
  app.get('/menu', (_q, r) => void r.json(['mì', 'phở']))
  const s = app.listen(0, '127.0.0.1')
  await new Promise((r) => s.once('listening', r))
  base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
  close = () => { s.closeAllConnections(); s.close() }
})
afterAll(() => close())

const real = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms) })
/** Mọi thứ đề coi là đã có sẵn. Đồng hồ chạy nhanh gấp `speed` lần. */
function scope(speed = 10) {
  const printed: string[] = []
  const box = { textContent: '' }
  const bookings: string[] = []
  // Đồng hồ của câu chuyện, cộng theo số ms ghi trong code: máy chậm tới đâu thì vẫn ra đúng số giây.
  const clock = { now: 0 }
  const wait = async (ms: number) => {
    const due = clock.now + ms
    await real(ms / speed)
    clock.now = Math.max(clock.now, due)
  }
  const slow = <T,>(ms: number, x: T) => wait(ms).then(() => x)
  const vars: Record<string, unknown> = {
    console: { log: (x: unknown) => void printed.push(String(x)) },
    sleep: wait, box, title: box, status: box,
    fetch: (p: string) => fetch(base + p),
    ids: [1, 2],
    getPrice: (id: number) => slow(500, id === 1 ? 20 : 30),
    getBooking: (id: number) => slow(300, { price: id * 10 }),
    getItem: (id: number) => slow(300, `món ${id}`),
    getPitch: (id: number) => slow(1000, { id, name: `Sân ${id}` }),
    getPitches: () => slow(300, NAMES), getPrices: () => slow(300, [20, 30]),
    countPitches: async () => 3, countBowls: async () => 3,
    saveBooking: async (b: string) => { await wait(600); bookings.push(b) },
    getBookings: async () => { await wait(100); return [...bookings] },
    show: (x: unknown) => { box.textContent = String((x as unknown[]).length) },
  }
  return { printed, box, vars, clock }
}
async function go(code: string[], more: Record<string, unknown> = {}, returns?: string, speed = 10) {
  const w = scope(speed)
  const own = new Set(code.flatMap((l) => l.match(/^(?:async )?(?:function|const|let) (\w+)/)?.[1] ?? []))
  const vars = Object.fromEntries(Object.entries({ ...w.vars, ...more }).filter(([k]) => !own.has(k)))
  const got = await runCode(code, vars, returns)
  const seconds = Math.round(w.clock.now / 1000)
  await real(120)
  return { ...w, got, seconds }
}

describe('5.1 in ra gì', () => {
  test.each(['05-01-m2', '05-01-m8', '05-01-p1a', '05-01-p1b', '05-01-p1c', '05-01-p1d', '05-01-p1e', '05-01-p1g', '05-01-p1h', '05-01-s5b', '05-01-s5f', '05-01-s6a'])('%s', async (id) => {
    const q = question(id, 'trace')
    expect((await go(q.code!)).printed.join(', ')).toBe(q.answer)
  })
  test('p1f mất mạng', async () => {
    const q = question('05-01-p1f', 'trace')
    expect((await go(q.code!, { getPitches: async () => { throw new Error('mất mạng') } })).printed.join(', ')).toBe(q.answer)
  })
})

describe('5.1 đếm giây', () => {
  test.each([['05-01-p3a', 8], ['05-01-p3b', 3], ['05-01-p3e', 1], ['05-01-s6b', 3]] as const)('%s', async (id, seconds) => {
    const q = question(id, 'trace')
    const w = await go(q.code!, { ids: [1, 2, 3, 4, 5, 6, 7, 8] })
    expect(w.seconds).toBe(seconds)
    expect(q.answer).toContain(`${seconds} giây`)
  })
  test('m3 bốn vòng là 4 giây, cùng lúc là 1 giây', async () => {
    const ids = [1, 2, 3, 4]
    expect((await go(['for (const id of ids) await getPitch(id);'], { ids })).seconds).toBe(4)
    expect((await go(['await Promise.all(ids.map(getPitch));'], { ids })).seconds).toBe(1)
  })
})

describe('5.1 tìm dòng sai', () => {
  const cases: Array<[string, string, unknown, unknown]> = [
    ['05-01-m4', 'await show()', 'Có [object Promise] sân', 'Có 3 sân'],
    ['05-01-p2a', 'await showRevenue(ids)', '0 đ', '30 đ'],
    ['05-01-p2c', 'await showCount()', 'undefined sân', '3 sân'],
    ['05-01-p2g', "await book('19:00')", '0', '1'],
    ['05-01-s5c', 'await show()', '[object Promise] tô', '3 tô'],
    ['05-01-s6c', 'await showMenu()', 'undefined món', '2 món'],
    ['05-01-s6d', 'await showCart(ids)', 0, 2],
  ]
  test.each(cases)('%s', async (id, call, bad, good) => {
    const q = question(id, 'spot')
    const see = async (code: string[]) => (await go(code, {}, `(${call}, box.textContent)`)).got
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([bad, good])
  })
  test('p2b, p2e: is not a function', async () => {
    const b = question('05-01-p2b', 'spot')
    await expect(go(b.code, {}, 'await getPitches()')).rejects.toThrow('res.json is not a function')
    expect((await go(b.fixedCode, {}, 'await getPitches()')).got).toEqual(NAMES)
    const e = question('05-01-p2e', 'spot')
    await expect(go(e.code, {}, 'await names(ids)')).rejects.toThrow('all.map is not a function')
    expect((await go(e.fixedCode, {}, 'await names(ids)')).got).toEqual(['Sân 1', 'Sân 2'])
  })
  test('p2d chậm gấp tám', async () => {
    const q = question('05-01-p2d', 'spot')
    const ids = [1, 2, 3, 4, 5, 6, 7, 8]
    const [slow, fast] = [await go(q.code, { ids }, 'await loadAll(ids)'), await go(q.fixedCode, { ids }, 'await loadAll(ids)')]
    expect([slow.seconds, fast.seconds]).toEqual([8, 1])
    expect(slow.got).toEqual(fast.got)
  })
  test('p2f, m7: await ngoài hàm async', async () => {
    const q = question('05-01-p2f', 'spot')
    await expect(go(q.code)).rejects.toThrow('await is only valid in async functions')
    expect((await go(q.fixedCode, {}, '(await show(), title.textContent)')).got).toBe(3)
    const m7 = question('05-01-m7', 'parry').code!
    await expect(go(m7)).rejects.toThrow('await is only valid in async functions')
    expect((await go([`async ${m7[0]}`, ...m7.slice(1)], {}, '(await load(), box.textContent)')).got).toBe('3')
  })
  test('p2h không await thì catch không hứng', async () => {
    const q = question('05-01-p2h', 'spot')
    const lost: unknown[] = []
    // Giữ lại lời hẹn để lỗi không làm hỏng máy chạy test.
    const loadPitches = () => { const p = real(5).then(() => { throw new Error('mất mạng') }); p.catch((e) => lost.push(e)); return p }
    const keep = process.listeners('unhandledRejection')
    process.removeAllListeners('unhandledRejection')
    process.on('unhandledRejection', () => {})
    const see = async (code: string[]) => (await go(code, { loadPitches }, '(await start(), status.textContent)')).got
    expect([await see(q.code), await see(q.fixedCode)]).toEqual(['', 'Mất mạng'])
    process.removeAllListeners('unhandledRejection')
    for (const l of keep) process.on('unhandledRejection', l)
    expect(lost).toHaveLength(2)
  })
})

describe('5.1 rèn và chọn', () => {
  test('m6, p3c, p3f, s5d, s6e', async () => {
    expect((await go(fill('05-01-m6'), {}, '[pitches, prices]')).got).toEqual([NAMES, [20, 30]])
    expect((await go(fill('05-01-p3c'), {}, 'box.textContent')).got).toBe('2')
    await expect(go(fill('05-01-p3c', ['await', 'forEach']))).rejects.toThrow('undefined is not iterable')
    expect((await go(fill('05-01-p3f'))).printed).toEqual(['50'])
    expect((await go(fill('05-01-s5d'), { cook: async (x: string) => x }, 'bowls')).got).toEqual(['Gà', 'Bò'])
    expect((await go(fill('05-01-s6e'), {}, 'items')).got).toEqual(['món 1', 'món 2'])
  })
  test('p3g một việc hỏng là cả nhóm hỏng', async () => {
    const seen: string[] = []
    const getPitch = async (id: number) => { if (id === 2) throw new Error('500'); return id }
    await go(question('05-01-p3g', 'parry').code!, { getPitch, show: () => seen.push('vẽ'), showError: () => seen.push('lỗi') })
    expect(seen).toEqual(['lỗi'])
  })
  test('m1, m5: chờ thì code ngoài vẫn chạy; forEach ra 0, for … of ra 50', async () => {
    const w = await go(['let ticks = 0;', 'const t = setInterval(() => { ticks += 1; }, 5);', 'await sleep(1000);', 'clearInterval(t);'], {}, 'ticks')
    expect(w.got).toBeGreaterThan(3)
    const sum = (loop: string[]) => go(['let total = 0;', ...loop], {}, 'total')
    expect((await sum(['ids.forEach(async (id) => { total += await getPrice(id); });'])).got).toBe(0)
    expect((await sum(['for (const id of ids) total += await getPrice(id);'])).got).toBe(50)
  })
  test('p3d không await thì b.id là undefined', async () => {
    expect((await go(['const b = createBooking();'], { createBooking: async () => ({ id: 7 }) }, 'b.id')).got).toBeUndefined()
  })
  test('dòng code nào cũng vừa màn điện thoại', () => {
    const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
    for (const q of all) if ('code' in q && q.code) for (const l of q.code) expect(l.length, `${q.id}: ${l}`).toBeLessThanOrEqual(38)
  })
})
