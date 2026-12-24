import { execSync, exec as execCb } from 'node:child_process'
import * as crypto from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'
import express, { type RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w09/09-07'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const dir = mkdtempSync(join(tmpdir(), 'lgtm-0907-'))
for (const f of ['m.txt', 'r.txt', 's.txt']) writeFileSync(join(dir, f), `nội dung ${f}`)

/** Một giây trong đề là 100 mili giây trong test, để chạy nhanh. */
const SEC = 100
const faster = (code: string[]) => code.map((l) => l.replace(/\b(\d)000\b(?=\)?;|\))/g, (_, n: string) => String(Number(n) * SEC)).replace('3e9', '3e7'))
const hold = (ms: number) => { const end = Date.now() + ms; while (Date.now() < end); }
const BUSY = 3 * SEC
const work = async (ms: number) => { await sleep(ms) }

/** Hàm …Sync giữ luồng BUSY mili giây, bản không Sync chờ đúng chừng đó mà nhả luồng. Kết quả là của hàm thật. */
function world() {
  const saved: unknown[][] = []
  const app = quietExpress()
  app.use(express.json())
  const scope: Record<string, unknown> = {
    app: { get: app.get.bind(app), post: app.post.bind(app), listen: () => undefined },
    sleep, saved, pin: '1234', salt: Buffer.from('muối'), email: 'ha@x.vn',
    readFileSync: (f: string) => { hold(BUSY); return readFileSync(join(dir, f), 'utf8') },
    readFile: async (f: string) => { await work(BUSY); return readFile(join(dir, f), 'utf8') },
    scryptSync: (p: string, s: Buffer, n: number) => { hold(BUSY); return crypto.scryptSync(p, s, n) },
    scrypt: async (p: string, s: Buffer, n: number) => { await work(BUSY); return crypto.scryptSync(p, s, n) },
    execSync: () => execSync(`sleep ${BUSY / 1000}`),
    exec: () => promisify(execCb)(`sleep ${BUSY / 1000}`),
    randomBytes: crypto.randomBytes, randomUUID: crypto.randomUUID,
    hash: (x: string) => crypto.createHash('sha256').update(x).digest('hex'),
    hashSync: () => { hold(SEC); return 'x' },
    findOrders: async () => [1, 2],
    save: async (...a: unknown[]) => void saved.push(a),
    find: ((_q, r) => void r.json([])) as RequestHandler,
    menu: ((_q, r) => void r.json('trà đá')) as RequestHandler,
  }
  return { app, saved, scope }
}

type Call = [method: string, path: string]
/**
 * Gọi `slow` n lần, `gap` mili giây sau thì gọi `light`. Trả về việc nhẹ phải đợi mấy «giây».
 * Test và server chung một luồng nên tính giờ từ lúc việc nặng bắt đầu, không từ lúc gửi.
 */
async function lightWait(code: string[], slow: Call, opts: { light?: string; gap?: number; n?: number } = {}) {
  const { light = '/ping', gap = 0, n = 1 } = opts
  const w = world()
  // Ghi lại lúc việc nặng bắt đầu, và lúc việc nhẹ được đáp.
  let began = 0
  let done = 0
  w.app.use((req, res, next) => {
    if (req.path === slow[1]) began ||= performance.now()
    if (req.path === light) res.on('finish', () => { done = performance.now() })
    next()
  })
  w.app.get('/ping', (_q, r) => void r.json('ok'))
  await runCode(faster(code), w.scope)
  return withServer(w.app, async (send) => {
    const running = Array.from({ length: n }, () => send(slow[1], slow[0] === 'GET' ? {} : { method: slow[0], headers: { 'Content-Type': 'application/json' }, body: '{}' }))
    const later = sleep(gap).then(() => send(light))
    await Promise.all([...running, later])
    if (!began || !done) throw new Error('chưa đo được lần nào')
    return (done - began - gap) / SEC
  })
}
const printed = async (code: string[], ms = 0) => {
  const out: string[] = []
  const { scope } = world()
  await runCode(faster(code), { ...scope, console: { log: (x: string) => void out.push(x) } })
  await sleep(ms)
  return out.join(', ')
}

const fill = (q: QuestionOf<'forge'>, tokens: string[]) => {
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => tokens[i++]!))
}
const route = (path: string, fn: string) => `app.post('${path}', ${fn});`

describe('9.7 một luồng: đoán kết quả', () => {
  test.each(['p1c', 'p1e', 'p1f', 'p1g', 'm3', 's5e', 's6a', 's6b'])('%s in đúng thứ tự', async (id) => {
    const q = question(`09-07-${id}`, 'trace')
    expect(await printed(q.code!, 650)).toBe(q.answer)
  })

  test.each([
    ['p1a', ['GET', '/bill'], { light: '/menu', gap: SEC }, 2],
    ['p1b', ['GET', '/tea'], { light: '/tea' }, 1],
    ['p1d', ['POST', '/orders'], { light: '/products', n: 5 }, 5],
    ['p1h', ['GET', '/zip'], { light: '/menu' }, 3],
  ] as [string, Call, object, number][])('%s đợi đúng chừng ấy giây', async (id, slow, opts, secs) => {
    const q = question(`09-07-${id}`, 'trace')
    expect(q.answer).toBe(`Khoảng ${secs} giây`)
    const got = await lightWait(q.code!, slow, opts)
    expect(got).toBeGreaterThan(secs - 0.3)
    expect(got).toBeLessThan(secs + 0.9)
  })
})

describe('9.7 một luồng: code sai làm người khác đợi, code sửa thì không', () => {
  test.each([
    ['p2a', ['GET', '/menu'], []],
    ['p2b', ['GET', '/menu'], []],
    ['p2e', ['GET', '/tea'], []],
    ['p2g', ['POST', '/x'], [route('/x', 'signUp')]],
    ['p2h', ['POST', '/x'], [route('/x', 'report')]],
    ['s5c', ['GET', '/soup'], []],
  ] as [string, Call, string[]][])('%s', async (id, slow, more) => {
    const q = question(`09-07-${id}`, 'spot')
    expect(await lightWait([...q.code, ...more], slow)).toBeGreaterThan(2.7)
    expect(await lightWait([...q.fixedCode, ...more], slow)).toBeLessThan(1)
  })

  test('p2b: dòng 1 chỉ chạy lúc bật máy, /rules không giữ luồng', async () => {
    expect(await lightWait(question('09-07-p2b', 'spot').code, ['GET', '/rules'])).toBeLessThan(1)
  })

  test('m8: thêm async không cứu được scryptSync', async () => {
    expect(await lightWait([...question('09-07-m8', 'parry').code!, route('/x', 'signUp')], ['POST', '/x'])).toBeGreaterThan(2.7)
  })

  test.each(['p3a', 's5d', 'p3d'])('rèn %s', async (id) => {
    const q = question(`09-07-${id}`, 'forge')
    const wrap = (code: string[]) => (id === 's5d' ? ["app.get('/s', async (req, res) => {", ...code, 'res.send(soup); });'] : code)
    const path = { p3a: '/menu', s5d: '/s', p3d: '/tea' }[id]!
    expect(await lightWait(wrap(fill(q, q.accepts[0]!)), ['GET', path])).toBeLessThan(1)
    if (id !== 'p3d') {
      const frozen = q.accepts[0]!.map((t) => (t === 'readFile' ? 'readFileSync' : t))
      expect(await lightWait(wrap(fill(q, frozen)), ['GET', path])).toBeGreaterThan(2.7)
    }
  })

  test('hàm thật của Node: scryptSync giữ chuông, scrypt thì không', async () => {
    const opts = { N: 2 ** 16, maxmem: 2 ** 27 }
    const late = async (run: () => unknown) => {
      const t = performance.now()
      let rang = 0
      const bell = sleep(5).then(() => { rang = performance.now() - t })
      await run()
      const took = performance.now() - t
      await bell
      return rang / took
    }
    expect(await late(() => crypto.scryptSync('1234', 'muối', 64, opts))).toBeGreaterThan(0.95)
    const scrypt = promisify(crypto.scrypt) as (p: string, s: string, n: number, o: object) => Promise<Buffer>
    expect(await late(() => scrypt('1234', 'muối', 64, opts))).toBeLessThan(0.7)
  })

  test('p3e: đọc sẵn một lần; quên await thì chỉ có lời hứa', async () => {
    const q = question('09-07-p3e', 'forge')
    const get = async (tokens: string[]) => {
      const w = world()
      await runCode(fill(q, tokens), w.scope)
      return withServer(w.app, async (send) => (await send('/rules')).text)
    }
    expect(await get(q.accepts[0]!)).toBe('nội dung r.txt')
    expect(await get(['readFile', 'rules'])).toBe('{}')
    expect(await lightWait(fill(q, q.accepts[0]!), ['GET', '/rules'])).toBeLessThan(1)
    expect(await lightWait(fill(q, ['readFileSync', "readFileSync('r.txt')"]), ['GET', '/rules'])).toBeGreaterThan(2.7)
  })

  test('p3f: test xanh với server tốt, đỏ với server bị giữ luồng; mốc 5000 thì bỏ lọt', async () => {
    const q = question('09-07-p3f', 'forge')
    const run = async (tokens: string[], slow: RequestHandler) => {
      const app = quietExpress()
      app.post('/orders', slow)
      app.get('/menu', (_q, r) => void r.json('ok'))
      return withServer(app, async (send) => {
        await send('/menu')
        const scope = { order: () => send('/orders', { method: 'POST' }), get: send, expect }
        return runCode(fill(q, tokens), scope).then(() => 'xanh', () => 'đỏ')
      })
    }
    const good: RequestHandler = async (_q, r) => { await sleep(600); r.json('x') }
    const frozen: RequestHandler = (_q, r) => { hold(600); r.json('x') }
    expect(await run(q.accepts[0]!, good)).toBe('xanh')
    expect(await run(q.accepts[0]!, frozen)).toBe('đỏ')
    expect(await run(['await', '5000'], frozen)).toBe('xanh')
  })
})

describe('9.7 mã khó đoán', () => {
  /** Gọi POST /buy hai lần, trả về hai lá thư. */
  const buy = async (code: string[]) => {
    const w = world()
    await runCode(code, w.scope)
    return withServer(w.app, async (send) => {
      const one = async () => JSON.parse((await send('/buy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"drink":"trà"}' })).text) as Record<string, string>
      return [await one(), await one()]
    })
  }

  test('p2d và m4: link đếm lên, bản sửa thì không', async () => {
    const q = question('09-07-p2d', 'spot')
    expect(await buy(q.code)).toEqual([{ link: '/orders/1' }, { link: '/orders/2' }])
    for (const r of await buy(q.fixedCode)) expect(r.link).toMatch(/^\/orders\/[0-9a-f-]{36}$/)
  })

  test('p2c: bản sửa cho 32 ký tự hex, hai lần khác nhau', async () => {
    const q = question('09-07-p2c', 'spot')
    expect((await buy(q.code))[0]!.code).toMatch(/^0\./)
    const [a, b] = await buy(q.fixedCode)
    expect(a!.code).toMatch(/^[0-9a-f]{32}$/)
    expect(a).not.toEqual(b)
  })

  test.each(['p2f', 's6c'])('%s: kẻ lạ biết nguyên liệu thì làm lại được mã', async (id) => {
    const q = question(`09-07-${id}`, 'spot')
    const make = (code: string[]) => runCode(code, world().scope, "makeCode({ email: 'ha@x.vn', createdAt: '2026-12-24' })")
    expect(await make(q.code)).toBe(await make(q.code))
    expect(await make(q.fixedCode)).not.toBe(await make(q.fixedCode))
  })

  test('p3b, s6d, p3c, p3g', async () => {
    const run = (id: string, returns: string) => {
      const q = question(`09-07-${id}`, 'forge')
      const w = world()
      delete w.scope[id === 'p3g' ? 'salt' : '']
      return runCode(fill(q, q.accepts[0]!), { ...w.scope, req: { body: { drink: 'trà' } } }, returns).then((x) => ({ x, saved: w.saved }))
    }
    expect((await run('p3b', 'code')).x).toMatch(/^[0-9a-f]{32}$/)
    expect((await run('s6d', 'code')).x).toMatch(/^[0-9a-f]{64}$/)
    const c = await run('p3c', 'link')
    expect(c.x).toBe(`/orders/${String(c.saved[0]![0])}`)
    expect((await run('p3g', 'h.length')).x).toBe(64)
  })
})
