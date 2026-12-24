import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import jwt from 'jsonwebtoken'
import { afterEach, describe, expect, test, vi } from 'vitest'
import level from '../../src/content/worlds/w13/13-03'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const SECRET = 'chi-dung-trong-test'
const HS = { algorithms: ['HS256' as const] }
const user = { id: 'tung', role: 'staff' }
const HOUR = 3600
type Claims = { sub: string; role: string; iat: number; exp: number }
const read = (t: unknown) => jwt.decode(t as string) as unknown as Claims
const life = (t: unknown) => read(t).exp - read(t).iat
const setClock = (second: number) => void vi.useFakeTimers({ toFake: ['Date'], now: second * 1000 })
afterEach(() => void vi.useRealTimers())

/** Chạy nguyên văn code trong đề, trả về những gì nó in. */
async function printed(code: string[], scope: Record<string, unknown> = {}) {
  const out: string[] = []
  const clock = code[0]!.match(/^\/\/ Đồng hồ server: giây (\d+)/)
  if (clock) setClock(Number(clock[1]))
  await runCode(code, { jwt, SECRET, console: { log: (...x: unknown[]) => void out.push(x.map(String).join(' ')) }, ...scope })
  return out.join('\n')
}
const fill = (template: string[], tokens: string[]) => {
  const left = [...tokens]
  return template.join('\n').replace(/▢/g, () => left.shift()!).split('\n')
}
/** Mọi cách lắp mảnh vào chỗ trống, không dùng lại mảnh. */
const fills = (tokens: string[], n: number): string[][] =>
  n === 0 ? [[]] : tokens.flatMap((t) => fills(tokens.filter((x) => x !== t), n - 1).map((r) => [t, ...r]))
/** Lắp hết mọi cách, giữ lại những cách qua được phép thử. */
async function winners(id: string, ok: (code: string[]) => Promise<boolean>) {
  const q = question(id, 'forge')
  const good: string[][] = []
  for (const f of fills(q.tokens, q.accepts[0]!.length)) if (await ok(fill(q.template, f)).catch(() => false)) good.push(f)
  expect(good, id).toEqual(q.accepts)
}

describe('13.3 đoán kết quả', () => {
  test.each(all.filter((q) => q.kind === 'trace').map((q) => q.id))('%s', async (id) => {
    const q = question(id, 'trace')
    expect(await printed(q.code!)).toBe(q.answer)
  })
  test('p1c giây 1059 vẫn vào được, p1h qua được verify', async () => {
    const q = question('13-03-p1c', 'trace')
    expect(await printed(['// Đồng hồ server: giây 1059', ...q.code!.slice(1)])).toBe('mời vào')
  })
})

/** Vé đủ loại đi qua đoạn gác trong đề. */
async function guard(code: string[], token: string) {
  const res = { sendStatus: (n: number) => n, status: (n: number) => ({ json: () => n }) }
  return runCode(['const run = () => {', ...code, '};'], { jwt, SECRET, token, ve: token, req: {}, res, next: () => 200 }, 'run() ?? 200')
}
const fresh = jwt.sign({ sub: 'minh', role: 'customer' }, SECRET, { expiresIn: '2h' })
const stale = jwt.sign({ sub: 'minh', role: 'customer' }, SECRET, { expiresIn: -60 })
const forged = jwt.sign({ sub: 'minh', role: 'staff' }, 'khoa-khac', { expiresIn: '2h' })

/** Bật server với hoặc không với secret: [có mở cửa không, đã in gì, SECRET cuối cùng] */
async function boot(code: string[], secret?: string) {
  const log: string[] = []
  let open = false
  const scope = { process: { env: { JWT_SECRET: secret } }, app: { listen: () => void (open = true) }, console: { log: (...x: unknown[]) => void log.push(x.join(' ')) } }
  try { await runCode(code, scope) } catch (e) { log.push(`ném: ${(e as Error).message}`) }
  return { open, log: log.join('\n') }
}

describe('13.3 tìm dòng sai', () => {
  const signed = async (code: string[], name: string) => runCode(code, { jwt, SECRET, user, res: { json: () => {} } }, name)
  test('p2a thiếu hạn', async () => {
    const q = question('13-03-p2a', 'spot')
    expect(read(await signed(q.code, 'signToken(user)')).exp).toBeUndefined()
    expect(life(await signed(q.fixedCode, 'signToken(user)'))).toBe(2 * HOUR)
  })
  test('p2b hạn ghi bằng mili giây', async () => {
    const q = question('13-03-p2b', 'spot')
    expect(life(await signed(q.code, 've')) / (365 * 24 * HOUR)).toBeGreaterThan(50_000)
    expect(life(await signed(q.fixedCode, 've'))).toBe(2 * HOUR)
  })
  test('p2e và s6b sống quá lâu', async () => {
    const e = question('13-03-p2e', 'spot')
    expect([life(await signed(e.code, 'token')), life(await signed(e.fixedCode, 'token'))]).toEqual([24 * 24 * HOUR, 24 * HOUR])
    const b = question('13-03-s6b', 'spot')
    expect([life(await signed(b.code, 've')), life(await signed(b.fixedCode, 've'))]).toEqual([30 * 24 * HOUR, 2 * HOUR])
  })
  test.each(['13-03-p2d', '13-03-p2f'])('%s vé quá hạn lọt qua', async (id) => {
    const q = question(id, 'spot')
    const go = async (code: string[]) => [await guard(code, fresh), await guard(code, stale), await guard(code, forged)]
    expect(await go(q.code)).toEqual([200, 200, 401])
    expect(await go(q.fixedCode)).toEqual([200, 401, 401])
  })
  test.each(['13-03-p2c', '13-03-p2h', '13-03-s5d'])('%s thiếu secret mà vẫn mở cửa', async (id) => {
    const q = question(id, 'spot')
    expect((await boot(q.code)).open).toBe(true)
    const fixed = await boot(q.fixedCode)
    expect([fixed.open, fixed.log]).toEqual([false, expect.stringContaining('ném: Thiếu')])
    expect((await boot(q.fixedCode, 'that')).open).toBe(true)
  })
  test('p2c secret dự phòng làm được vé giả; p2h thiếu secret thì sign hỏng', async () => {
    const q = question('13-03-p2c', 'spot')
    const used = await runCode(q.code, { process: { env: {} }, app: { listen: () => {} } }, 'SECRET')
    expect((jwt.verify(jwt.sign({ role: 'staff' }, 'dev-secret'), used as string, HS) as unknown as Claims).role).toBe('staff')
    expect(() => jwt.sign({}, undefined as unknown as string)).toThrow('secretOrPrivateKey must have a value')
  })
  test('p2g in secret ra nhật ký', async () => {
    const q = question('13-03-p2g', 'spot')
    expect((await boot(q.code, 'bi-mat')).log).toContain('bi-mat')
    expect((await boot(q.fixedCode, 'bi-mat')).log).not.toContain('bi-mat')
  })
})

describe('13.3 rèn code: chỉ đúng đáp án đã khai mới chạy đúng', () => {
  const req = { body: { id: 'ke-gian' } }
  const make = (code: string[], name: string) => runCode(code, { jwt, SECRET, user, req }, name)
  test('m4, s5c: thời gian sống', async () => {
    await winners('13-03-m4', async (c) => life(await make(c, 'token')) === 900)
    await winners('13-03-s5c', async (c) => life(await make([`const ve = ${c[0]}`, ...c.slice(1)], 've')) === HOUR)
    expect(life(jwt.sign({}, SECRET, { expiresIn: 15 }))).toBe(15)
    expect(life(jwt.sign({}, SECRET, { expiresIn: '15' as never }))).toBe(0)
  })
  test('p3a, p3b: phát vé đúng chủ, sống 2 giờ', async () => {
    const right = (t: unknown) => read(t).sub === 'tung' && Math.abs(read(t).exp - Date.now() / 1000 - 2 * HOUR) < 3
    await winners('13-03-p3a', async (c) => right(await make(c, 'token')))
    await winners('13-03-p3b', async (c) => right(await make(c, 've')))
    expect(() => jwt.sign({}, SECRET, { exp: '2h' } as never)).toThrow('"exp" is not allowed in "options"')
  })
  test('p3c: có secret thì mở, thiếu thì dừng', () =>
    winners('13-03-p3c', async (c) => {
      const without = await boot(c)
      return (await boot(c, 'that')).open && !without.open && without.log === 'ném: Thiếu JWT_SECRET'
    }))
  test('p3d, s6c: tính bằng giây', async () => {
    setClock(1100)
    await winners('13-03-p3d', async (c) => (await printed(c, { p: { sub: 'minh', iat: 1000, exp: 1300 } })) === '200')
    await winners('13-03-s6c', async (c) => (await make(c, 'now')) === 1100)
  })
  test('p3e: khoá mới ngoài code, vé khoá cũ hỏng', () =>
    winners('13-03-p3e', async (c) => {
      const env = { OLD_SECRET: 'cu', NEW_SECRET: 'moi' }
      const go = (key: string) => runCode(c, { jwt, process: { env }, token: jwt.sign({ sub: 'a' }, key) }, 'p.sub').catch(() => 'hỏng')
      return (await go('moi')) === 'a' && (await go('cu')) === 'hỏng'
    }))
  test('p3f: hết hạn 401 có lời nhắc, dấu sai 401 trơn', () =>
    winners('13-03-p3f', async (c) => {
      const said: string[] = []
      const res = { status: (n: number) => ({ json: (b: { error: string }) => { said.push(b.error); return n } }), sendStatus: (n: number) => n }
      const go = (token: string) => runCode(['const run = () => { try {', '  jwt.verify(token, SECRET);', ...c, '};'], { jwt, SECRET, token, res }, 'run()')
      return (await go(stale)) === 401 && said.length === 1 && (await go(forged)) === 401 && said.length === 1
    }))
  test('p3g: nhận vé 2 giờ và 24 giờ, từ chối vé 25 giờ', () =>
    winners('13-03-p3g', async (c) => {
      const go = (h: number) => printed(c, { ve: jwt.sign({ sub: 'a' }, SECRET, { expiresIn: h * HOUR }) })
      return (await go(2)) === 'true' && (await go(24)) === 'true' && (await go(25)) === 'false'
    }))
})

describe('13.3 câu chọn đáp án', () => {
  test('m1 và s5b: tuổi thọ', () => {
    expect((4600 - 1000) / HOUR).toBe(1)
    expect(life(jwt.sign({}, SECRET, { expiresIn: '3h' }))).toBe(3 * HOUR)
  })
  test('m2, m5: bản chép và vai cũ còn dùng được tới exp', () => {
    const t0 = Math.floor(Date.now() / 1000)
    const copy = jwt.sign({ ...user, sub: 'tung' }, SECRET, { expiresIn: '2h' })
    setClock(t0 + HOUR)
    expect((jwt.verify(copy, SECRET, HS) as unknown as Claims).role).toBe('staff')
    setClock(t0 + 2 * HOUR + 1)
    expect(() => jwt.verify(copy, SECRET, HS)).toThrow('jwt expired')
  })
  test('m3, m6: có secret thì giả được mọi người, hạn tuỳ ý; đổi secret thì hỏng', () => {
    const fake = jwt.sign({ sub: 'sep', role: 'admin' }, SECRET, { expiresIn: '9999d' })
    expect((jwt.verify(fake, SECRET, HS) as unknown as Claims).role).toBe('admin')
    expect(() => jwt.verify(fake, 'moi', HS)).toThrow('invalid signature')
  })
  test('m6, s6f: xoá rồi commit, git log vẫn tìm ra secret', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lgtm-1303-'))
    const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8' })
    try {
      git('init', '-q')
      for (const text of ["const S = 'bi-mat-123'\n", 'const S = process.env.S\n']) {
        writeFileSync(join(dir, 'a.js'), text)
        git('add', '.')
        git('commit', '-qm', 'x')
      }
      expect(git('log', '-p', '-S', 'bi-mat-123')).toContain('bi-mat-123')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
  test('s6e: ignoreExpiration bỏ qua giờ nhưng vẫn soi dấu', () => {
    expect(() => jwt.verify(stale, SECRET, { ...HS, ignoreExpiration: true })).not.toThrow()
    expect(() => jwt.verify(forged, SECRET, { ...HS, ignoreExpiration: true })).toThrow('invalid signature')
  })
})
