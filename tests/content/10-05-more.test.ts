import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import express, { type RequestHandler } from 'express'
import { afterEach, describe, expect, test, vi } from 'vitest'
import level from '../../src/content/worlds/w10/10-05'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, notFound, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const question = <K extends QuestionKind>(id: string, kind: K) => all.find((q): q is QuestionOf<K> => q.id === id && q.kind === kind)!

const requireAuth: RequestHandler = (req, res, next) => (req.headers.authorization ? next() : void res.status(401).end())
const fakeRes = () => ({
  code: 0,
  status(n: number) { this.code = n; return this },
  sendStatus(n: number) { this.code = n; return this },
  end() { return this },
})
const remove = (_req: unknown, res: { sendStatus: (n: number) => unknown }) => void res.sendStatus(204)

interface Got { status: number; body: unknown }
type Send = (path: string, body?: unknown) => Promise<Got>
/** Chạy một bài test trong đề với một app thật. Trả về lỗi nếu đèn đỏ. */
async function lamp(code: string[], app: express.Express, extra: Record<string, unknown> = {}) {
  let body: () => Promise<void> = async () => {}
  const lines = code[0]!.startsWith('try') || !code.some((l) => l.startsWith('test(')) ? ["test('x', async () => {", ...code, '});'] : code
  return withServer(app, async (send) => {
    const call = (method: string): Send => async (path, json) => {
      const r = await send(path, { method, ...(json === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(json) }) })
      let parsed: unknown = r.text
      try { parsed = JSON.parse(r.text) } catch { /* không phải JSON */ }
      return { status: r.status, body: parsed }
    }
    await runCode(lines, { test: (_n: string, f: () => Promise<void>) => { body = f }, assert, get: call('GET'), post: call('POST'), del: call('DELETE'), fakeRes, remove, ...extra })
    return body().then(() => null, (e: Error) => e.message)
  })
}
const always = (status: number, json: unknown = {}) => {
  const app = quietExpress()
  app.use((_req, res) => void (status === 204 ? res.status(204).end() : res.status(status).json(json)))
  return app
}
afterEach(() => void vi.restoreAllMocks())

describe('10.5 cạo lớp sơn: bản sai vẫn xanh lúc server hỏng, bản sửa thì đỏ', () => {
  test.each([
    ['10-05-p1a', always(500), always(200, [])],
    ['10-05-p1b', always(200, []), always(200, [{ price: 5 }])],
    ['10-05-p1c', always(500), always(201)],
    ['10-05-p1d', always(500), always(200, [])],
    ['10-05-p1g', always(404), always(204)],
    ['10-05-s5d', always(500), always(201)],
  ])('%s', async (id, broken, good) => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const q = question(id, 'spot')
    expect(await lamp(q.code, broken)).toBeNull()
    expect(await lamp(q.fixedCode, broken)).not.toBeNull()
    expect(await lamp(q.fixedCode, good)).toBeNull()
  })
  test('p1e: fetch giả xanh không cần server, fetch thật thì đỏ', async () => {
    const q = question('10-05-p1e', 'spot')
    expect(await lamp(q.code, always(500))).toBeNull()
    expect(await lamp(q.fixedCode, always(500), { url: 'http://127.0.0.1:1/pitches', fetch })).toContain('fetch failed')
  })
  test('p1f: gọi thẳng remove không thấy route quên gác', async () => {
    const q = question('10-05-p1f', 'spot')
    const open = quietExpress().delete('/pitches/:id', remove as unknown as RequestHandler)
    const shut = quietExpress().delete('/pitches/:id', requireAuth, remove as unknown as RequestHandler)
    expect(await lamp(q.code, open)).toBeNull()
    expect(await lamp(q.fixedCode, open)).not.toBeNull()
    expect(await lamp(q.fixedCode, shut)).toBeNull()
  })
  test('p1h: chưa có route xoá, hỏi sân 99 vẫn xanh', async () => {
    const q = question('10-05-p1h', 'spot')
    const app = quietExpress()
    app.get('/pitches/:id', (req, res) => void res.sendStatus(req.params.id === '7' ? 200 : 404))
    app.use(notFound)
    expect(await lamp(q.code, app)).toBeNull()
    expect(await lamp(q.fixedCode, app)).not.toBeNull()
  })
})

describe('10.5 đoán đèn', () => {
  test('m3, s5b: không so gì, hoặc ok(500) thì xanh', async () => {
    expect(await lamp(question('10-05-m3', 'trace').code!, always(500))).toBeNull()
    expect(await lamp(question('10-05-s5b', 'trace').code!, always(500))).toBeNull()
  })
  test('p2a: tắt dòng kiểm, bài hours 2 vẫn xanh, -5 cũng lọt', async () => {
    const app = quietExpress()
    app.use(express.json())
    await runCode(question('10-05-p2a', 'trace').code!, { app })
    await withServer(app, async (send) => {
      for (const hours of [2, -5]) {
        const r = await send('/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hours }) })
        expect(r.status).toBe(201)
      }
    })
  })
  test('p2b, s6e, m6: gọi thẳng thì 401, gửi thật thì 204', async () => {
    const res = fakeRes()
    void (requireAuth as unknown as (a: unknown, b: unknown, c: () => void) => void)({ headers: {} }, res, () => {})
    expect(res.code).toBe(401)
    const app = quietExpress()
    await runCode(question('10-05-p2b', 'trace').code!, { app, remove, requireAuth })
    expect((await withServer(app, (send) => send('/pitches/7', { method: 'DELETE' }))).status).toBe(204)
  })
  test('p2c, s6c, p2f, s5f: in đúng như đáp án', async () => {
    const out: unknown[] = []
    const fake = { log: (...x: unknown[]) => out.push(x.join(' ')) }
    await runCode(question('10-05-p2c', 'trace').code!, { console: fake })
    await runCode(question('10-05-s6c', 'trace').code!, { console: fake })
    await runCode(question('10-05-p2f', 'trace').code!, { console: fake, assert })
    await runCode(question('10-05-s5f', 'trace').code!, { console: fake })
    expect(out).toEqual(['4', '2', 'B', 'C', 'hết bài'])
  })
  test('p2d: hai múi giờ ra hai ngày', () => {
    const js = question('10-05-p2d', 'trace').code!.join('\n')
    const run = (TZ: string) => execFileSync(process.execPath, ['-e', js], { env: { ...process.env, TZ } }).toString().trim()
    expect(`${run('UTC')}, rồi ${run('Asia/Ho_Chi_Minh')}`).toBe(question('10-05-p2d', 'trace').answer)
  })
  test('p2e: T3 xanh dù chưa có route xoá', async () => {
    const app = quietExpress()
    await runCode(question('10-05-p2e', 'trace').code!, { app, notFound, list: ((_q, r) => void r.json([])) as RequestHandler })
    await withServer(app, async (send) => {
      const got = [(await send('/pitches')).status, (await send('/pitches', { method: 'POST' })).status, (await send('/pitches/99', { method: 'DELETE' })).status]
      expect(got).toEqual([200, 404, 404])
    })
  })
  test('p2g: quên await thì xanh', async () => {
    expect(await lamp(question('10-05-p2g', 'trace').code!, always(500), { get: async () => ({ status: 500 }) })).toBeNull()
  })
  test('p2h, p3e: đáp 400 nhưng sổ đã bẩn', async () => {
    const pitches: unknown[] = [1, 2]
    const app = quietExpress()
    app.use(express.json())
    await runCode(question('10-05-p2h', 'trace').code!, { app, pitches })
    const r = await withServer(app, (send) => send('/pitches', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"price":-5}' }))
    expect([r.status, pitches.length]).toEqual([400, 3])
  })
})

describe('10.5 rèn', () => {
  const fill = (q: QuestionOf<'forge'>, tokens: string[]) => { let i = 0; return q.template.join('\n').replace(/▢/g, () => tokens[i++]!).split('\n') }
  test.each([['10-05-m8', 200], ['10-05-s5e', 204]] as const)('%s: chỉ đáp án mới phân biệt server tốt và server hỏng', async (id, ok) => {
    const q = question(id, 'forge')
    const good: string[][] = []
    for (const a of q.tokens) for (const b of q.tokens) {
      if (a === b) continue
      const run = async (s: number) => { try { return await lamp(fill(q, [a, b]), always(s)) } catch { return 'hỏng cú pháp' } }
      if ((await run(ok)) === null && (await run(500)) !== null) good.push([a, b])
    }
    expect(good).toEqual(q.accepts)
  })
  test('p3b: đúng commit test thì đỏ, commit code thì xanh', () => {
    const dir = mkdtempSync(join(tmpdir(), 'lgtm-'))
    const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, stdio: 'pipe' }).toString()
    const commit = (file: string, text: string, tag: string) => { writeFileSync(join(dir, file), text); git('add', '.'); git('commit', '-qm', tag); git('tag', tag) }
    const green = () => { try { execFileSync(process.execPath, ['t.cjs'], { cwd: dir, stdio: 'pipe' }); return true } catch { return false } }
    try {
      git('init', '-q')
      commit('contract.md', '409', 'a1')
      commit('t.cjs', "const fs=require('fs');require('assert').ok(fs.existsSync('code.js'),'chưa có code')", 'b2')
      commit('code.js', '//', 'c3')
      git('checkout', '-q', question('10-05-p3b', 'forge').accepts[0]![0]!)
      expect(green()).toBe(false)
      git('checkout', '-q', 'c3')
      expect(green()).toBe(true)
    } finally { rmSync(dir, { recursive: true }) }
  })
  test('p3f: hai sân trùng tên vẫn có thứ tự chắc chắn', async () => {
    const { pool } = await database("CREATE TABLE pitches (id int PRIMARY KEY, name text); INSERT INTO pitches VALUES (2,'A'),(1,'A'),(3,'B')")
    const sql = fill(question('10-05-p3f', 'forge'), ['id', 'release']).slice(0, 2).join(' ')
    expect((await pool.query(sql)).rows.map((r) => r.id)).toEqual([1, 2, 3])
  })
  test('m1: server tắt thì gửi thật phải ngã', async () => {
    await expect(fetch('http://127.0.0.1:1/')).rejects.toThrow('fetch failed')
  })
})
