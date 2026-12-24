import { createHmac, timingSafeEqual } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w14/14-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { onError, quietExpress, runCode, withServer } from './helpers'

// Nạp thẳng màn này, không qua catalog, để không phụ thuộc màn khác.
const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const question = <K extends QuestionKind>(id: string, kind: K) => all.find((q) => q.id === id && q.kind === kind) as QuestionOf<K>

type Params = Record<string, unknown>
const KEY = 'khoa-chung-cua-hai-server'
const GATE = 'https://gate.example/pay?'
const toText = (p: Params) => Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join('&')
const signWith = (key: string, p: Params) => createHmac('sha512', key).update(toText(p)).digest('hex')
const sign = (p: Params) => signWith(KEY, p)
const same = (x: unknown, y: string) => {
  const a = Buffer.from(String(x ?? ''))
  const b = Buffer.from(y)
  return a.length === b.length && timingSafeEqual(a, b)
}
const sealOk = (sig: unknown, rest: Params) => same(sig, sign(rest))

/** Express thật: GET /pay/return chạy nguyên văn code trong đề. Trả về mã và các booking đã bị ghi là đã trả. */
async function arrive(code: string[], query: Params) {
  const paid: number[] = []
  const app = quietExpress()
  app.get('/pay/return', async (req, res) => {
    const helpers = {
      req, res, KEY, sign, same, sealOk, createHmac, timingSafeEqual,
      findBooking: async (ref: unknown) => ({ id: Number(ref), total: 190000 }),
      markPaid: async (ref: unknown) => void paid.push(Number(ref)),
    }
    const splits = code.some((l) => l.includes('...rest'))
    const { sig, ...rest } = req.query
    await runCode(code, splits ? helpers : { ...helpers, sig, rest })
    if (!res.headersSent) res.sendStatus(200)
  })
  app.use(onError)
  const { status } = await withServer(app, (send) => send(`/pay/return?${new URLSearchParams(query as Record<string, string>)}`))
  return { status, paid }
}

const letter = { ref: '7', amount: '190000', status: 'ok' }
const honest = { ...letter, sig: sign(letter) }
const seal = (p: Params) => ({ ...p, sig: sign(p) })
const fakeOk = { ...letter, sig: sign({ ...letter, status: 'fail' }) }
const cheap = seal({ ...letter, amount: '1000' })
const refused = (status: number) => ({ status, paid: [] })
const accepted = { status: 200, paid: [7] }
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const forged = (id: string, tokens?: string[]) => {
  const q = question(id, 'forge')
  return fill(q.template, tokens ?? q.accepts[0]!)
}

describe('tìm dòng sai: bản hỏng để lọt, bản sửa thì chặn, thư thật vẫn qua', () => {
  test.each([
    ['14-01-p2a', fakeOk, 200, 400],
    ['14-01-p2b', fakeOk, 400, 400],
    ['14-01-p2g', cheap, 200, 409],
    ['14-01-p2h', fakeOk, 400, 400],
    ['14-01-s6a', cheap, 409, 409],
  ])('%s', async (id, attack, badStatus, goodStatus) => {
    const q = question(id, 'spot')
    expect(await arrive(q.code, attack)).toEqual({ status: badStatus, paid: [7] })
    expect(await arrive(q.fixedCode, attack)).toEqual(refused(goodStatus))
    expect(await arrive(q.fixedCode, honest)).toEqual(accepted)
  })

  test('p2d: === cho cùng kết quả, chỉ khác cách so', async () => {
    const q = question('14-01-p2d', 'spot')
    for (const code of [q.code, q.fixedCode]) {
      expect(await arrive(code, fakeOk)).toEqual(refused(400))
      expect(await arrive(code, honest)).toEqual(accepted)
    }
  })

  test('p2e: ký cả sig thì thư thật cũng bị 400', async () => {
    const q = question('14-01-p2e', 'spot')
    expect(await arrive(q.code, honest)).toEqual(refused(400))
    expect(await arrive(q.fixedCode, honest)).toEqual(accepted)
    expect(await arrive(q.fixedCode, fakeOk)).toEqual(refused(400))
  })

  test('s5e: đoạn mẫu chặn thư giả', async () => {
    const q = question('14-01-s5e', 'spot')
    expect(await arrive(q.code, fakeOk)).toEqual(refused(400))
    expect(await arrive(q.code, honest)).toEqual(accepted)
  })
})

describe('server viết yêu cầu trả tiền', () => {
  const pay = async (code: string[], body: Params, returns = 'payUrl') =>
    runCode(code, { id: 7, req: { body, query: {} }, GATE, KEY, toText, sign, findBooking: async () => ({ id: 7, total: 190000 }) }, returns)
  const url = (amount: number) => `${GATE}amount=${amount}&ref=7&sig=${sign({ ref: 7, amount })}`

  test('p2c, m7: khách khai 1000 thì bản hỏng ký luôn 1000', async () => {
    const q = question('14-01-p2c', 'spot')
    expect(await pay(q.code, { amount: 1000 })).toBe(url(1000))
    expect(await pay(q.code, {})).toBe(url(190000))
    expect(await pay(q.fixedCode, { amount: 1000 })).toBe(url(190000))
  })
  test('s6f', async () => {
    const q = question('14-01-s6f', 'spot')
    expect(await pay(q.code, { amount: 1000 }, 'out.amount')).toBe(1000)
    expect(await pay(q.fixedCode, { amount: 1000 }, 'out.amount')).toBe(190000)
  })
  test('p1b: đáp án bỏ qua số khách khai, hai mảnh gài thì hỏng', async () => {
    expect(await pay(forged('14-01-p1b'), { amount: 1000 })).toBe(url(190000))
    expect(await pay(forged('14-01-p1b', ['req.body.amount', 'sign(out)']), { amount: 1000 })).toBe(url(1000))
    expect(await pay(forged('14-01-p1b', ['b.total', 'KEY']), {})).toContain(KEY)
  })
  test('p2f: lộ KEY là ký được thư giả', async () => {
    const q = question('14-01-p2f', 'spot')
    const send = async (code: string[]) => {
      let body: Params = {}
      await runCode(code, { b: { id: 7, total: 190000 }, GATE, KEY, toText, sign, res: { json: (x: Params) => void (body = x) } })
      return body
    }
    const leaked = (await send(q.code)).key as string
    expect(sealOk(signWith(leaked, letter), letter)).toBe(true)
    expect(await send(q.fixedCode)).toEqual({ payUrl: url(190000) })
  })
  test('s6b: ?? lấy số khách khai', async () => {
    const q = question('14-01-s6b', 'trace')
    const lines: unknown[] = []
    await runCode(q.code!, { req: { body: { amount: 5 } }, b: { total: 190000 }, console: { log: (x: unknown) => lines.push(x) } })
    expect(String(lines[0])).toBe(q.answer)
  })
})

describe('lắp máy đóng dấu', () => {
  const text = toText(letter)
  test('p1a, p1g, s5d ra đúng chữ ký thật', async () => {
    const scope = { createHmac, KEY, text, req: { query: { sig: 'abc' } } }
    expect(await runCode(forged('14-01-p1a'), scope, 'good')).toBe(sign(letter))
    expect(await runCode(forged('14-01-p1a', ["'sha512'", 'req.query.sig']), scope, 'good')).toBe(signWith('abc', letter))
    expect(await runCode(forged('14-01-p1g'), scope, 'good')).toBe(sign(letter))
    await expect(runCode(forged('14-01-p1g', ['update', 'verify']), scope, 'good')).rejects.toThrow()
    await expect(runCode(forged('14-01-p1g', ['digest', 'update']), scope, 'good')).rejects.toThrow()
    expect(await runCode(forged('14-01-s5d'), scope, 'dau')).toBe(sign(letter))
  })
  test('p1e: chữ ký ngắn không làm hàm báo lỗi', async () => {
    const run = (sig: string, tokens?: string[]) => runCode(forged('14-01-p1e', tokens), { Buffer, timingSafeEqual, createHmac, sig, good: sign(letter) }, 'ok')
    expect(await run('abc')).toBe(false)
    expect(await run(sign(letter))).toBe(true)
    expect(await run(fakeOk.sig)).toBe(false)
    expect(await run(sign(letter), ['good', 'timingSafeEqual'])).toBe(false)
  })
  test('p1f: tách sig khỏi req.query', async () => {
    const scope = { req: { query: honest, body: undefined }, sign }
    expect(await runCode(forged('14-01-p1f'), scope, 'good')).toBe(honest.sig)
    expect(await runCode(forged('14-01-p1f', ['amount', 'query']), scope, 'good')).not.toBe(honest.sig)
    await expect(runCode(forged('14-01-p1f', ['sig', 'body']), scope, 'good')).rejects.toThrow()
  })
  test('p1c, p1d, p1h, s6c chặn đúng mã, thư thật vẫn qua', async () => {
    expect(await arrive(forged('14-01-p1c'), fakeOk)).toEqual(refused(400))
    expect(await arrive(forged('14-01-p1c'), honest)).toEqual(accepted)
    expect(await arrive(forged('14-01-p1c', ['await', '400']), fakeOk)).toEqual({ status: 400, paid: [7] })
    expect(await arrive(forged('14-01-p1d'), cheap)).toEqual(refused(409))
    expect(await arrive(forged('14-01-p1d'), honest)).toEqual(accepted)
    const h = ['const b = await findBooking(rest.ref);', 'const paidEnough = Number(rest.amount) === b.total;', ...forged('14-01-p1h')]
    expect(await arrive(h, fakeOk)).toEqual(refused(400))
    expect(await arrive(h, cheap)).toEqual(refused(409))
    expect(await arrive(h, honest)).toEqual(accepted)
    const c = ['const b = await findBooking(rest.ref);', ...forged('14-01-s6c'), 'await markPaid(b.id);']
    expect(await arrive(c, fakeOk)).toEqual(refused(400))
    expect(await arrive(c, cheap)).toEqual(refused(409))
    expect(await arrive(c, honest)).toEqual(accepted)
  })
})

describe('đoán kết quả', () => {
  const code = (id: string) => question(id, 'trace').code!
  test('m8, m2: không có dấu, hoặc dấu của chữ khác', async () => {
    expect(await arrive(code('14-01-m8'), { ref: '7', status: 'ok' })).toEqual(refused(400))
    expect(await arrive(code('14-01-m8'), fakeOk)).toEqual(refused(400))
    expect(await arrive(code('14-01-m8'), honest)).toEqual(accepted)
  })
  test('p3a: tráo ref', async () => expect(await arrive(code('14-01-p3a'), { ...honest, ref: '8' })).toEqual(refused(400)))
  test('p3b: dấu thật, tiền thiếu', async () => expect(await arrive(code('14-01-p3b'), cheap)).toEqual(refused(409)))
  test('p3c: chữ khác số', async () => expect(await arrive(code('14-01-p3c'), honest)).toEqual(refused(409)))
  test('p3d: dài khác nhau thì 500', async () => {
    expect(await arrive(code('14-01-p3d'), { ...honest, sig: 'abc' })).toEqual(refused(500))
    expect(() => timingSafeEqual(Buffer.from('abc'), Buffer.from('ab'))).toThrow(RangeError)
  })
  test('p3g: không đọc status thì thư báo hỏng vẫn được ghi', async () => {
    expect(await arrive(code('14-01-p3g'), seal({ ...letter, status: 'fail' }))).toEqual(accepted)
  })
  test('s6e: sửa tiền thì dừng ở cửa soi dấu', async () => {
    expect(await arrive(code('14-01-s6e'), { ...honest, amount: '1' })).toEqual(refused(400))
  })
  test.each(['14-01-p3e', '14-01-p3f'])('%s in ra đúng đáp án', async (id) => {
    const out: unknown[] = []
    await runCode(code(id), { createHmac, KEY, sign, console: { log: (x: unknown) => out.push(x) } })
    expect(String(out[0])).toBe(question(id, 'trace').answer)
  })
  test('s5f: rest không còn sig', async () => {
    const out: unknown[] = []
    await runCode(code('14-01-s5f'), { req: { query: { ref: '7', amount: '5', sig: 'ab' } }, console: { log: (x: unknown) => out.push(x) } })
    expect(out[0]).toEqual(['ref', 'amount'])
  })
  test('s6d: xem chiều dài trước thì khỏi báo lỗi', async () => {
    const q = question('14-01-s6d', 'parry')
    expect(await runCode(q.code!, { a: Buffer.from('abc'), b: Buffer.from('abcd'), timingSafeEqual }, 'ok')).toBe(false)
  })
})
