import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w13/13-02'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const SECRET = 'chi-dung-trong-test'
const OPT = { algorithms: ['HS256'] as jwt.Algorithm[] }
const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function ask<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === `13-02-${id}`)
  if (q?.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

type Claims = Record<string, unknown>
const change = (payload: string, more: Claims) =>
  Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, 'base64url').toString()), ...more })).toString('base64url')
const tamper = (token: string, more: Claims) => {
  const [h, p, s] = token.split('.') as [string, string, string]
  return `${h}.${change(p, more)}.${s}`
}
const suaRole = (p: string) => change(p, { role: 'staff' })
const suaTen = (p: string) => change(p, { sub: 'tung' })
const suaHan = (p: string) => change(p, { exp: Math.floor(Date.now() / 1000) + 365 * 86400 })

const sign = (sub: string, role: string, o: jwt.SignOptions = { expiresIn: '2h' }, key = SECRET) => jwt.sign({ sub, role }, key, o)
const minh = sign('minh', 'customer')
const tung = sign('tung', 'staff')
const edited = tamper(minh, { role: 'staff' })
const none = jwt.sign({ sub: 'gia', role: 'staff' }, '', { algorithm: 'none' })
const hs512 = sign('gia', 'staff', { algorithm: 'HS512' })
const expired = sign('tung', 'staff', { expiresIn: -60 })
const carved = sign('gia', 'staff', {}, 'dau-cu-khoai')

const readToken = (req: { headers: { authorization?: string } }) => (req.headers.authorization ?? '').replace('Bearer ', '')
const readAlg = (token: string) => jwt.decode(token, { complete: true })?.header.alg
const scope = { jwt, SECRET, OPT, readToken, readAlg, Buffer }

async function printed(code: string[], extra: Claims = {}) {
  const out: string[] = []
  await runCode(code, { ...scope, ...(code.some((l) => l.startsWith('const token')) ? {} : { token: minh }), suaRole, suaTen, suaHan, console: { log: (x: unknown) => out.push(String(x)) }, ...extra })
  return out.join(', rồi ')
}
/** Hàm khai báo trong đề, lấy ra để gọi. */
const fn = async <T>(code: string[], name: string, extra: Claims = {}) => (await runCode(code, { ...scope, ...extra }, name)) as T
const safe = <T>(f: () => T) => { try { return f() } catch (e) { return (e as Error).message } }

const status = (guard: RequestHandler, token?: string) => {
  const app = quietExpress()
  app.get('/', guard, (_req, res) => void res.sendStatus(200))
  return withServer(app, async (send) => (await send('/', { headers: token ? { Authorization: `Bearer ${token}` } : {} })).status)
}
/** Thân middleware viết rời trong đề, bọc lại thành guard. */
const wrap = (code: string[]): RequestHandler => (req, res, next) => void runCode(code, { ...scope, token: readToken(req), req, res, next })
const guardWith = (read: (token: string) => unknown): RequestHandler => (req, res, next) => {
  try {
    if (!read(readToken(req))) throw new Error('không có ai')
  } catch { return void res.sendStatus(401) }
  next()
}
const verified = guardWith((t) => jwt.verify(t, SECRET, OPT))
const decoded = guardWith((t) => jwt.decode(t))
const loose = guardWith((t) => jwt.verify(t, SECRET))

describe('13.2 câu đoán kết quả', () => {
  test.each(['s5c', 's6a', 's6b', 'p1a', 'p1b', 'p1c', 'p1d', 'p1e', 'p1f', 'p1g', 'p1h'])('%s in ra đúng đáp án', async (id) => {
    const q = ask(id, 'trace')
    expect(q.code!.length).toBeGreaterThan(0)
    expect(await printed(q.code!)).toBe(q.answer)
  })

  test('chữ ký HS256 dài 43 ký tự, token có ba phần', () => {
    expect(minh.split('.').map((x) => x.length)[2]).toBe(43)
    expect(minh.split('.')).toHaveLength(3)
    expect(ask('s1c', 'trace').code![0]!.split('.')).toHaveLength(Number(ask('s1c', 'trace').answer))
  })
})

describe('13.2 câu lắp code', () => {
  const fill = (q: QuestionOf<'forge'>, tokens = q.accepts[0]!) => {
    let i = 0
    return q.template.map((l) => l.replace(/▢/g, () => tokens[i++]!))
  }

  test('m4 bác bảo vệ', async () => {
    const guard = wrap(fill(ask('m4', 'forge')))
    expect([await status(guard, minh), await status(guard, edited), await status(guard)]).toEqual([200, 401, 401])
    expect(await status(wrap(fill(ask('m4', 'forge'), ['decode', '401'])), edited)).toBe(200)
  })

  test('m6 và s6d phát vé', async () => {
    const extra = { user: { id: 'minh', role: 'customer' }, OPTIONS: { expiresIn: '2h' }, req: { body: { role: 'staff' } } }
    const token = (await runCode(fill(ask('m6', 'forge')), { ...scope, ...extra }, 'token')) as string
    expect(jwt.verify(token, SECRET, OPT)).toMatchObject({ sub: 'minh', role: 'customer' })
    const lie = (await runCode(fill(ask('m6', 'forge'), ['sign', 'role: req.body.role']), { ...scope, ...extra }, 'token')) as string
    expect(jwt.verify(lie, SECRET, OPT)).toMatchObject({ role: 'staff' })
    const made = (await runCode([], { ...scope, ...extra }, fill(ask('s6d', 'forge')).join('\n').replace(/;$/, ''))) as string
    expect(jwt.verify(made, SECRET, OPT)).toMatchObject({ sub: 'minh', role: 'customer' })
  })

  test('s5d soi vé', async () => {
    const check = (token: string) => runCode(fill(ask('s5d', 'forge')), { ...scope, token })
    await expect(check(minh)).resolves.toBeUndefined()
    await expect(check(edited)).rejects.toThrow('invalid signature')
    await expect(check(none)).rejects.toThrow('jwt signature is required')
  })
})

describe('13.2 câu tìm dòng lỗi', () => {
  test('s5e decode tin vé giả', async () => {
    const q = ask('s5e', 'spot')
    const req = { headers: { authorization: `Bearer ${edited}` } }
    expect(await printed(q.code, { req })).toBe('staff')
    await expect(printed(q.fixedCode, { req })).rejects.toThrow('invalid signature')
  })

  test('s6c catch gọi next()', async () => {
    const q = ask('s6c', 'spot')
    expect(await status(wrap(q.code), edited)).toBe(200)
    expect([await status(wrap(q.fixedCode), edited), await status(wrap(q.fixedCode), minh)]).toEqual([401, 200])
  })

  test('p2a chỉ nhân viên', async () => {
    const q = ask('p2a', 'spot')
    const go = async (code: string[]) => {
      const guard = await fn<RequestHandler>(code, 'onlyStaff')
      return [await status(guard, edited), await status(guard, minh), await status(guard, tung)]
    }
    expect(await go(q.code)).toEqual([200, 403, 200])
    expect(await go(q.fixedCode)).toEqual([401, 403, 200])
  })

  test('p2b catch chỉ ghi nhật ký', async () => {
    const q = ask('p2b', 'spot')
    const go = async (code: string[]) => {
      const guard = await fn<RequestHandler>(code, 'requireAuth', { console: { log: () => {} } })
      return [await status(guard, edited), await status(guard, minh)]
    }
    expect(await go(q.code)).toEqual([200, 200])
    expect(await go(q.fixedCode)).toEqual([401, 200])
  })

  test('p2c passwordHash nằm trong vé', async () => {
    const q = ask('p2c', 'spot')
    const user = { id: 'minh', role: 'customer', passwordHash: 'scrypt$x$y' }
    const read = async (code: string[]) => jwt.decode((await runCode(code, { ...scope, user }, 'token')) as string)
    expect(await read(q.code)).toHaveProperty('hash', user.passwordHash)
    expect(Object.keys((await read(q.fixedCode)) as object).sort()).toEqual(['exp', 'iat', 'role', 'sub'])
  })

  test('p2d nghe theo alg none', async () => {
    const q = ask('p2d', 'spot')
    type Read = (t: string) => unknown
    const bad = await fn<Read>(q.code, 'readUser')
    const good = await fn<Read>(q.fixedCode, 'readUser')
    expect(bad(none)).toMatchObject({ role: 'staff' })
    expect(safe(() => good(none))).toBe('jwt signature is required')
    expect(good(minh)).toMatchObject({ sub: 'minh' })
  })

  test('p2e SECRET trong nháy', async () => {
    const q = ask('p2e', 'spot')
    const run = async (code: string[]) => {
      const f = new Function('jwt', 'process', `${code.join('\n')}\nreturn { issue, check }`)(jwt, { env: { JWT_SECRET: 'khoa-that' } }) as {
        issue: (u: { id: string }) => string
        check: (t: string) => unknown
      }
      return [safe(() => f.check(f.issue({ id: 'minh' }))), safe(() => f.check(sign('gia', 'staff', {}, 'SECRET')))]
    }
    expect(await run(q.code)).toMatchObject(['invalid signature', { sub: 'gia' }])
    expect(await run(q.fixedCode)).toMatchObject([{ sub: 'minh' }, 'invalid signature'])
  })

  test('p2f algorithm thiếu s', async () => {
    const q = ask('p2f', 'spot')
    type Check = (t: string) => unknown
    expect((await fn<Check>(q.code, 'check'))(hs512)).toMatchObject({ role: 'staff' })
    const good = await fn<Check>(q.fixedCode, 'check')
    expect(safe(() => good(hs512))).toBe('invalid algorithm')
    expect(good(minh)).toMatchObject({ sub: 'minh' })
  })

  test.each(['p2g', 'p2h'])('%s trả về thân vé giả', async (id) => {
    const q = ask(id, 'spot')
    type Read = (t: string) => unknown
    const bad = await fn<Read>(q.code, 'readUser')
    const good = await fn<Read>(q.fixedCode, 'readUser')
    expect(bad(edited)).toMatchObject({ sub: 'minh', role: 'staff' })
    expect([null, 'invalid signature']).toContain(safe(() => good(edited)))
    expect(good(minh)).toMatchObject({ sub: 'minh', role: 'customer' })
  })
})

describe('13.2 những điều lời giải khẳng định', () => {
  test('verify chặn mọi vé giả, vé thật được vào', async () => {
    for (const bad of [edited, none, hs512, expired, carved, tamper(minh, { sub: 'ha' }), undefined]) expect(await status(verified, bad)).toBe(401)
    for (const good of [minh, tung]) expect(await status(verified, good)).toBe(200)
  })

  test('m8, p3b, p3f: chỉ vé giả làm lộ ra decode', async () => {
    for (const same of [minh, tung, undefined]) expect(await status(decoded, same)).toBe(await status(verified, same))
    for (const fake of [edited, expired, none, tamper(minh, { sub: 'ha' })]) expect(await status(decoded, fake)).toBe(200)
  })

  test('p3a: không ghi algorithms thì HS512 lọt, HS256 vẫn qua', async () => {
    expect([await status(loose, hs512), await status(loose, minh)]).toEqual([200, 200])
    expect([await status(verified, hs512), await status(verified, minh)]).toEqual([401, 200])
  })

  test('m7: đổi SECRET thì vé cũ hỏng', () => {
    expect(safe(() => jwt.verify(minh, 'con-dau-moi', OPT))).toBe('invalid signature')
  })

  test('m5: có SECRET thì ký được vé cho bất kỳ ai', () => {
    expect(jwt.verify(sign('ai-do', 'staff'), SECRET, OPT)).toMatchObject({ role: 'staff' })
  })

  test('m1, m2, p3c: đọc payload không cần SECRET', () => {
    const [h, p] = minh.split('.').map((x) => Buffer.from(x, 'base64url').toString()) as [string, string]
    expect(JSON.parse(h)).toMatchObject({ alg: 'HS256' })
    expect(JSON.parse(p)).toMatchObject({ sub: 'minh', role: 'customer' })
  })

  test('p3g: vé không ghi hạn thì không có exp; hạn 2 giờ nằm trong payload', () => {
    expect(jwt.decode(sign('minh', 'customer', {}))).not.toHaveProperty('exp')
    const p = jwt.decode(minh) as jwt.JwtPayload
    expect(p.exp! - p.iat!).toBe(7200)
  })
})
