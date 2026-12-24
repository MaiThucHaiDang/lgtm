import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import type { Question } from '../../src/content/schema'
import level from '../../src/content/worlds/w13/13-04'
import { database, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const get = <K extends Question['kind']>(id: string, kind: K) => {
  const q = all.find((x) => x.id === `13-04-${id}`)
  if (q?.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as Extract<Question, { kind: K }>
}

const crypto = { randomBytes, scryptSync, timingSafeEqual }
const hashPassword = (pw: string) => {
  const salt = randomBytes(16).toString('hex')
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString('hex')}`
}
let hashed = 0
const check = (pw: string, dong: string) => {
  hashed++
  const [, salt, hash] = dong.split('$') as [string, string, string]
  return timingSafeEqual(scryptSync(pw, salt, 64), Buffer.from(hash, 'hex'))
}
const ha = { id: 'ha', email: 'ha@x.vn', pw: hashPassword('meo123') }
const so: Record<string, typeof ha> = { 'ha@x.vn': ha }
const no = (status: number, message: string) => ({ status, message })
const loi = 'Sai email hoặc mật khẩu'
const sign = (u: { id: string }) => `token-${u.id}`

/** Lắp các mảnh vào chỗ trống. */
const fill = (id: string, pieces?: string[]) => {
  const q = get(id, 'forge')
  const rest = [...(pieces ?? q.accepts[0]!)]
  return q.template.map((l) => l.replace(/▢/g, () => rest.shift()!))
}

describe('đoán kết quả', () => {
  test.each(all.filter((q) => q.kind === 'trace').map((q) => q.id.slice(6)))('%s in ra đúng đáp án', async (id) => {
    const q = get(id, 'trace')
    const out: string[] = []
    const console = { log: (...xs: unknown[]) => void out.push(xs.join(' ')) }
    let got: string
    try {
      const value = await runCode(q.code!, { ...crypto, Buffer, console, check, so, pw: 'x' })
      got = out[0] ?? String(value)
    } catch (e) {
      expect((e as { code: string }).code).toBe('ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH')
      got = 'Báo lỗi'
    }
    expect(got).toBe(q.answer)
  })
})

describe('máy xay', () => {
  test('cùng salt thì cùng hash, khác salt thì khác, gõ sai hoặc gõ hash thì không vào được', () => {
    const a = hashPassword('meo123')
    expect(a).not.toBe(hashPassword('meo123'))
    expect(check('meo123', a)).toBe(true)
    for (const pw of ['Meo123', a, a.split('$')[2]!]) expect(check(pw, a)).toBe(false)
  })
  test('timingSafeEqual không nhận chữ thô', () => {
    expect(() => timingSafeEqual(scryptSync('x', 's', 64), 'x' as unknown as Buffer)).toThrow(TypeError)
  })
})

describe('lắp code đăng ký và đăng nhập', () => {
  const saved = async (code: string[], scope: Record<string, unknown>) => {
    let row: unknown[] = []
    await runCode(code, { ...crypto, email: 'a@x.vn', saveUser: async (...xs: unknown[]) => void (row = xs), ...scope })
    return row as [string, Buffer | string, Buffer | string]
  }
  test('p1a và s5d: chỉ lưu hash, mỗi lần một salt', async () => {
    const one = await saved(fill('p1a'), { pw: 'meo123' })
    const two = await saved(fill('p1a'), { pw: 'meo123' })
    expect(scryptSync('meo123', one[1], 64).equals(one[2] as Buffer)).toBe(true)
    expect((one[2] as Buffer).equals(two[2] as Buffer)).toBe(false)
    const shared = () => saved(fill('p1a', ["'muoi-chung'", 'hash']), { pw: 'meo123' })
    expect(((await shared())[2] as Buffer).equals((await shared())[2] as Buffer)).toBe(true)
    expect((await saved(fill('p1a', ['randomBytes(16)', 'pw']), { pw: 'meo123' }))[2]).toBe('meo123')
    expect(await runCode(fill('s5d'), { ...crypto, pw: 'x' }, 'hash.equals(scryptSync(pw, salt, 64))')).toBe(true)
  })
  test('p1b: đảo mảnh thì đọc lại sai', async () => {
    const read = (p?: string[]) => runCode(fill('p1b', p), { salt: 'a1', hash: '41be' }, '[salt2, hash2].join()')
    expect(await read()).toBe('a1,41be')
    expect(await read(['hash', 'salt'])).toBe('41be,a1')
  })
  test('p1c, p1d, s6a: khớp khi gõ đúng, trượt khi gõ sai', async () => {
    const p1c = (pw: string, p?: string[]) => runCode(fill('p1c', p), { ...crypto, Buffer, user: ha, pw }, 'timingSafeEqual(thu, cu)')
    expect(await p1c('meo123')).toBe(true)
    expect(await p1c('sai')).toBe(false)
    expect(await p1c('meo123', ['randomBytes(16)', 'hash'])).toBe(false)
    const [, salt, hash] = ha.pw.split('$') as [string, string, string]
    const p1d = (pw: string, p?: string[]) => runCode(fill('p1d', p), { ...crypto, Buffer, pw, salt, hash })
    expect(await p1d('meo123')).toBe(true)
    expect(await p1d('sai')).toBe(false)
    await expect(p1d('meo123', ['timingSafeEqual', 'pw'])).rejects.toThrow(TypeError)
    const user = { salt, hash: Buffer.from(hash, 'hex') }
    const s6a = (p?: string[]) => runCode(fill('s6a', p), { ...crypto, user, pw: 'meo123' })
    expect(await s6a()).toBe(true)
    expect(await s6a(['randomBytes(16)', 'user.hash'])).toBe(false)
  })
  test('p1g: sau khi đổi, chỉ mật khẩu mới khớp', async () => {
    const [, salt, hash] = await saved(fill('p1g'), { oldPw: 'cu', newPw: 'moi' })
    expect(scryptSync('moi', salt, 64).equals(hash as Buffer)).toBe(true)
    expect(scryptSync('cu', salt, 64).equals(hash as Buffer)).toBe(false)
  })
})

describe('cửa đăng nhập', () => {
  const res = () => ({ code: 0, status(c: number) { this.code = c; return this }, json(body: object) { return { status: this.code || 200, ...body } } })
  const scope = { check, no, loi, sign, GIA: { pw: hashPassword('gia') }, findUser: async (e: string) => so[e] }
  const enter = async (code: string[], email: string, pw: string) => {
    hashed = 0
    // Biến nào đoạn code tự khai báo thì không đưa vào nữa.
    const given = Object.entries({ ...scope, res: res(), email, pw, user: so[email] }).filter(([k]) => !code.some((l) => l.startsWith(`const ${k} `)))
    return runCode(code, Object.fromEntries(given)) as Promise<{ status: number; message?: string }>
  }
  const both = async (code: string[]) => {
    const a = await enter(code, 'zo@x.vn', 'sai')
    const left = hashed
    const b = await enter(code, 'ha@x.vn', 'sai')
    return { a, b, sameWork: left === hashed }
  }
  test('p1e, p1f, s6f: hai kiểu sai giống hệt, gõ đúng thì qua', async () => {
    for (const id of ['p1e', 'p1f', 's6f']) {
      const { a, b } = await both(fill(id))
      expect(a).toEqual({ status: 401, message: loi })
      expect(b).toEqual(a)
      expect(await enter(fill(id), 'ha@x.vn', 'meo123')).toBeUndefined()
    }
    expect((await both(fill('p1f'))).sameWork).toBe(true)
    expect(await enter(fill('p1f'), 'zo@x.vn', 'gia')).toMatchObject({ status: 401 })
    await expect(enter(fill('p1f', ['null', '!ok']), 'zo@x.vn', 'x')).rejects.toThrow(TypeError)
  })
  test.each(['s6d', 'p3d', 'p3e'])('%s: bản sai để lộ email, bản sửa thì không', async (id) => {
    const q = get(id, 'spot')
    const bad = await both(q.code)
    expect(bad.a).not.toEqual(bad.b)
    const good = await both(q.fixedCode)
    expect(good.a).toEqual(good.b)
  })
  test('p3g và s6e: thoát sớm thì không băm, nhanh hơn hẳn', async () => {
    const q = get('p3g', 'spot')
    const bad = await both(q.code)
    expect(bad.a).toEqual(bad.b)
    expect(bad.sameWork).toBe(false)
    expect((await both(q.fixedCode)).sameWork).toBe(true)
    const done = q.fixedCode.map((l) => l.replace(/^res\.json/, 'return res.json'))
    expect(await enter(done, 'ha@x.vn', 'meo123')).toMatchObject({ status: 200, token: 'token-ha' })
  })
  test('p1h: test đỏ khi server mách lẻo', async () => {
    const run = (door: string[], p?: string[]) => runCode(fill('p1h', p), { expect, login: async (e: string, pw: string) => (await enter(door, e, pw)) ?? { status: 200 } })
    const q = get('p3d', 'spot')
    await run(q.fixedCode)
    await expect(run(q.code)).rejects.toThrow()
    await expect(run(q.fixedCode, ["'meo123'", 'a'])).rejects.toThrow()
    await run(q.code, ["'sai-bet'", 'b'])
  })
})

describe('tìm chỗ rò', () => {
  test('s5f và m6: mật khẩu thật nằm trong sổ hoặc nhật ký', async () => {
    const s5f = (code: string[]) => runCode(code, { ...crypto, pw: 'meo123', ten: 'Minh', so: {} }, 'Object.values(so).includes(pw)')
    expect(await s5f(get('s5f', 'spot').code)).toBe(true)
    expect(await s5f(get('s5f', 'spot').fixedCode)).toBe(false)
    const m6 = async (code: string[]) => {
      const log: unknown[] = []
      const kept: string[] = []
      await runCode(code, { req: { body: { email: 'a@x.vn', pw: 'meo123' } }, console: { log: (...x: unknown[]) => log.push(...x) }, hashPassword, saveUser: async (_: string, d: string) => kept.push(d) })
      expect(kept[0]).toMatch(/^scrypt\$/)
      return log.includes('meo123')
    }
    expect(await m6(get('m6', 'spot').code)).toBe(true)
    expect(await m6(get('m6', 'spot').fixedCode)).toBe(false)
  })
  test('p3a: PostgreSQL thật chứa mật khẩu thật hay hash', async () => {
    const { db, pool } = await database('CREATE TABLE users (email text, pw text)')
    const q = get('p3a', 'spot')
    const stored = async (code: string[]) => {
      await db.exec('DELETE FROM users')
      await runCode(code, { req: { body: { email: 'a@x.vn', pw: 'meo123' } }, hashPassword, pool })
      return (await pool.query('SELECT pw FROM users')).rows[0]!['pw'] as string
    }
    expect(await stored(q.code)).toBe('meo123')
    expect(check('meo123', await stored(q.fixedCode))).toBe(true)
    await db.close()
  }, 30_000)
  test('p3b và m3: chung salt thì hash trùng', async () => {
    const q = get('p3b', 'spot')
    const hash = async (code: string[]) => {
      let out = ''
      await runCode(code, { ...crypto, pw: 'meo123', email: 'a', res: { sendStatus() {} }, saveUser: async (_: string, __: unknown, h: Buffer) => void (out = h.toString('hex')) })
      return out
    }
    expect(await hash(q.code)).toBe(await hash(q.code))
    expect(await hash(q.fixedCode)).not.toBe(await hash(q.fixedCode))
  })
  test('p3c và m2: salt mới lúc đăng nhập thì gõ đúng cũng trượt', async () => {
    const q = get('p3c', 'spot')
    const user = { salt: 's1', hash: scryptSync('meo123', 's1', 64) }
    const run = (code: string[], pw: string) => runCode(code, { ...crypto, email: 'a', pw, findUser: async () => user })
    expect(await run(q.code, 'meo123')).toBe(false)
    expect(await run(q.fixedCode, 'meo123')).toBe(true)
    expect(await run(q.fixedCode, 'sai')).toBe(false)
  })
  test('p3f: câu trả lời có mang theo hash không', async () => {
    const q = get('p3f', 'spot')
    const run = async (code: string[]) => {
      let sent = ''
      const res = { status: () => ({ json: (x: unknown) => void (sent = JSON.stringify(x)) }) }
      await runCode(code, { pw: 'meo123', email: 'a', hashPassword, sign, res, add: async (email: string, pw: string) => ({ id: 'u1', email, pw }) })
      return sent
    }
    expect(await run(q.code)).toContain('scrypt$')
    expect(await run(q.fixedCode)).toBe('{"token":"token-u1","id":"u1"}')
  })
})
