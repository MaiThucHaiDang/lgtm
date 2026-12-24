import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import jwt from 'jsonwebtoken'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w13/13-10'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const fill = (t: string[], tokens: string[]) => { let i = 0; return t.map((l) => l.replaceAll('▢', () => tokens[i++]!)) }

const { db, pool } = await database(`
  CREATE TABLE bookings (id int, customer_id text, team text, status text);
  INSERT INTO bookings VALUES (7, 'minh', 'O''Neil', 'moi'), (8, 'ha', 'Bão', 'moi');`)
afterAll(() => db.close())

test('đoán kết quả in ra', async () => {
  for (const id of ['13-10-m2', '13-10-m5', '13-10-s5d', '13-10-s6e']) {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => out.push(String(x)) } })
    expect(out.join(), id).toBe(q.answer)
  }
  expect(Buffer.from('<html>').toString('hex')).toBe(question('13-10-s5d', 'trace').reveal[0])
})

describe('S1 trên PostgreSQL thật', () => {
  test('m3: $1 an toàn, các mảnh khác thì không', async () => {
    const q = question('13-10-m3', 'forge')
    const run = async (tokens: string[], team: string) => {
      const code = fill(q.template, tokens)
      return ((await runCode([`const r = await ${code[0]}`, ...code.slice(1)], { pool, team }, 'r')) as { rows: unknown[] }).rows.length
    }
    expect(await run(q.accepts[0]!, "'")).toBe(0)
    expect(await run(q.accepts[0]!, "O'Neil")).toBe(1)
    await expect(run(['${team}', 'team'], "'")).rejects.toThrow()
  })
  test('p2a, p1a: một ${…} bên cạnh $1 vẫn hở', async () => {
    const q = question('13-10-p2a', 'spot')
    const run = (code: string[], status: string) => runCode([...code.slice(0, -1), `const r = ${code.at(-1)}`], { pool, req: { query: { status }, user: { id: 'ha' } } }, 'r.rows.length')
    expect(await run(q.code, 'moi')).toBe(1)
    await expect(run(q.code, "'")).rejects.toThrow()
    expect(await run(q.code, "' OR 1=1 --")).toBe(2)
    expect([await run(q.fixedCode, 'moi'), await run(q.fixedCode, "'"), await run(q.fixedCode, "' OR 1=1 --")]).toEqual([1, 0, 0])
  })
})

test('S2: m6, p2b, p3b thiếu khoá thì dừng', async () => {
  const q = question('13-10-m6', 'forge')
  const start = (env: object) => runCode(fill(q.template, q.accepts[0]!), { process: { env } }, 'key')
  await expect(start({})).rejects.toThrow('Thiếu JWT_SECRET')
  expect(await start({ JWT_SECRET: 'x' })).toBe('x')
  const s = question('13-10-p2b', 'spot')
  const make = (code: string[], env: object) => runCode(code.slice(1).map((l) => l.replace('export ', '')), { jwt, process: { env } }, "makeToken({ id: 'minh' })")
  // Ai đọc được khoá trong code thì tự ký được token cho Hà.
  expect(jwt.verify(jwt.sign({ sub: 'ha' }, 'lau-dai-2026'), 'lau-dai-2026', { algorithms: ['HS256'] }).sub).toBe('ha')
  expect(jwt.verify((await make(s.code, {})) as string, 'lau-dai-2026')).toMatchObject({ sub: 'minh' })
  await expect(make(s.fixedCode, {})).rejects.toThrow('Thiếu khoá')
  expect(() => jwt.verify('x.y.z', 'that')).toThrow()
})

test('S2: p1c, p3f git log -S vẫn tìm thấy khoá đã xoá', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lgtm-'))
  const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, encoding: 'utf8' })
  try {
    git('init', '-q')
    writeFileSync(join(dir, 'a.js'), "const K = 'lau-dai-2026'\n")
    git('add', '.'); git('commit', '-qm', 'thêm đăng nhập')
    writeFileSync(join(dir, 'a.js'), 'const K = process.env.K\n')
    git('commit', '-qam', 'dọn code')
    expect(() => git('grep', 'lau-dai-2026')).toThrow()
    expect(git('log', '--format=%s', '-S', 'lau-dai-2026').trim().split('\n')).toEqual(['dọn code', 'thêm đăng nhập'])
  } finally { rmSync(dir, { recursive: true }) }
})

describe('S4', () => {
  test('p2d: UPDATE quên chủ thì sửa được đơn người khác', async () => {
    const q = question('13-10-p2d', 'spot')
    const count = async (code: string[], params: unknown[]) => {
      const sql = (await runCode(code, {}, 'EDIT')) as string
      await db.exec('BEGIN')
      try { return (await db.query(`${sql} RETURNING id`, params)).rows.length } finally { await db.exec('ROLLBACK') }
    }
    expect(await count(q.code.map((l) => l.replace('$3', '$2')), [7, 'Xấu'])).toBe(1)
    expect([await count(q.fixedCode, [7, 'ha', 'Xấu']), await count(q.fixedCode, [7, 'minh', 'Tốt'])]).toEqual([0, 1])
  })
  test('s5b, p3d: AND $2', async () => {
    const q = question('13-10-s5b', 'forge')
    const n = async (t: string[], who: string) => (await db.query(`SELECT * FROM bookings ${fill(q.template, t).join(' ')}`, [7, who])).rows.length
    expect([await n(q.accepts[0]!, 'ha'), await n(q.accepts[0]!, 'minh'), await n(['OR', '$2'], 'ha')]).toEqual([0, 1, 2])
  })
  test('p2g: chủ lấy từ địa chỉ', async () => {
    const q = question('13-10-p2g', 'spot')
    const who = async (code: string[]) => {
      let asked = ''
      let handler: ((req: unknown, res: unknown) => Promise<void>) | undefined
      await runCode(code, { app: { get: (_p: string, _g: unknown, h: typeof handler) => { handler = h } }, requireAuth: null, listOf: async (o: string) => { asked = o; return [] } })
      await handler!({ query: { owner: 'minh' }, user: { id: 'ha' } }, { json() {} })
      return asked
    }
    expect([await who(q.code), await who(q.fixedCode)]).toEqual(['minh', 'ha'])
  })
  test('p2h, s6c: test mơ hồ vẫn xanh khi cửa hở', async () => {
    const run = async (code: string[], status: number) => {
      let body: (() => Promise<void>) | undefined
      await runCode(code, { test: (_n: string, f: typeof body) => { body = f }, assert, donCuaMinh: { id: 7 }, tokenHa: 'ha', get: async () => ({ status }) })
      return body!().then(() => 'xanh', () => 'đỏ')
    }
    const q = question('13-10-p2h', 'spot')
    expect([await run(q.code, 200), await run(q.fixedCode, 200), await run(q.fixedCode, 404)]).toEqual(['xanh', 'đỏ', 'xanh'])
    const f = question('13-10-s6c', 'forge')
    const get = async (_id: number, who: string) => ({ status: who === 'minh' ? 200 : 404 })
    await runCode(fill(f.template, f.accepts[0]!), { assert, get, id: 7, tokenHa: 'ha', tokenMinh: 'minh' })
  })
})

describe('S5', () => {
  const html = { size: 6, mimetype: 'image/jpeg', originalname: '../../index.js', buffer: Buffer.from('<html>') }
  const jpeg = { ...html, buffer: Buffer.from('ffd8ffe000', 'hex') }
  test('p2e, p3e: tin mimetype thì HTML lọt', async () => {
    const q = question('13-10-p2e', 'spot')
    const check = (code: string[], file: unknown) => runCode(code, { file, hexOf: (b: Buffer) => b.toString('hex') }, 'check(file)')
    expect([await check(q.code, html), await check(q.fixedCode, html), await check(q.fixedCode, jpeg)]).toEqual([201, 400, 201])
    expect([await check(q.fixedCode, { ...jpeg, size: 2_000_001 }), await check(q.fixedCode, { ...jpeg, size: 2_000_000 })]).toEqual([413, 201])
  })
  test('p2f: ../ dắt file ra ngoài', async () => {
    const q = question('13-10-p2f', 'spot')
    const where = async (code: string[]) => {
      let to = ''
      await runCode(code, { req: { file: html }, join, randomUUID: () => 'u1', writeFile: async (p: string) => { to = p } })
      return to
    }
    expect([await where(q.code), await where(q.fixedCode)]).toEqual(['/index.js', '/data/anh/u1.jpg'])
  })
})
