import express, { type Express } from 'express'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo, Server } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w10/10-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

type Setup = (app: Express) => void
const nothing: Setup = () => {}
const creates: Setup = (app) => void app.post('/pitches', (_req, res) => void res.status(201).json({ pitch: { id: 1 } }))

/** Chạy nguyên văn bài test trong đề với server thật, trả về đúng những gì nó in ra. */
async function play(code: string[], setup: Setup = nothing, serverUp = true): Promise<string[]> {
  const app = quietExpress()
  app.get('/pitches', (_req, res) => void res.json([]))
  setup(app)
  const jobs: { name: string; run: () => Promise<void> }[] = []
  const out: string[] = []
  await withServer(app, async (send) => {
    const call = (method: string) => async (path: string) => {
      if (!serverUp) return fetch('http://127.0.0.1:1/')
      const r = await send(path, { method })
      return { status: r.status, body: r.text ? JSON.parse(r.text) : null }
    }
    await runCode(code, {
      app, assert,
      test: (name: string, run: () => Promise<void>) => void jobs.push({ name, run }),
      console: { log: (x: unknown) => void out.push(String(x)) },
      get: call('GET'), post: call('POST'), patch: call('PATCH'), del: call('DELETE'),
    })
    // Trạm thư lạc luôn đứng cuối, sau cả route có trong đề.
    app.use((req, res) => void res.status(404).json({ error: { code: 'NOT_FOUND', message: `No endpoint ${req.method} ${req.path}` } }))
    for (const { name, run } of jobs) {
      try {
        await run()
        out.push(`✔ ${name}`)
      } catch (e) {
        const err = e as Error
        out.push(`✖ ${name}`, err instanceof assert.AssertionError ? err.message.trim().split('\n').at(-1)! : `${err.name}: ${err.message}`)
      }
    }
    // Lá thư gửi mà quên await cũng phải về tới nơi trước khi đóng server.
    await new Promise((r) => setTimeout(r, 30))
  })
  return out
}
const flat = (lines: string[]) => lines.join('').replace(/\s/g, '')

describe('10-01: đoán đèn', () => {
  test.each<[string, Setup]>([
    ['10-01-p2a', nothing], ['10-01-p2b', nothing], ['10-01-p2c', nothing], ['10-01-p2d', creates],
    ['10-01-p2e', nothing], ['10-01-p2f', nothing], ['10-01-p2g', nothing], ['10-01-p2h', nothing],
    ['10-01-s5e', nothing], ['10-01-s6a', nothing], ['10-01-s6b', nothing],
  ])('%s: kết quả hiện ra đúng như chạy thật', async (id, setup) => {
    const q = question(id, 'trace')
    const out = await play(q.code!, setup)
    expect(flat(out)).toBe(flat(q.reveal))
    // Đáp án phải cùng màu và cùng thông báo với kết quả thật.
    const red = out.some((l) => l.startsWith('✖'))
    if (q.answer.startsWith('Xanh')) expect(red).toBe(false)
    if (/^(Đỏ|Ngã)/.test(q.answer)) expect(red).toBe(true)
    const said = q.answer.match(/\S+ !== \S+/)?.[0]
    if (said) expect(out).toContain(said)
  })
  test('mọi câu đoán đèn đều đã chạy', () => expect(all.filter((q) => q.kind === 'trace')).toHaveLength(11))
})

describe('10-01: vạch dòng nói dối', () => {
  test('p3a và s6c: đợi 404 thì xanh sớm, sửa theo contract thì đỏ đúng lý do', async () => {
    const a = question('10-01-p3a', 'spot')
    expect(await play(a.code)).toEqual(['✔ T1 tạo sân'])
    expect(await play(a.fixedCode)).toEqual(['✖ T1 tạo sân', '404 !== 201'])
    expect(await play(a.fixedCode, creates)).toEqual(['✔ T1 tạo sân'])
    const c = question('10-01-s6c', 'spot')
    expect(await play(c.code)).toEqual(['✔ T4 xoá sân'])
    expect(await play(c.fixedCode)).toEqual(['✖ T4 xoá sân', '404 !== 204'])
  })
  test('p3b: thiếu await thì undefined, thêm vào thì xanh', async () => {
    const q = question('10-01-p3b', 'spot')
    expect(await play(q.code, creates)).toEqual(['✖ T1 tạo sân', 'undefined !== 201'])
    expect(await play(q.fixedCode, creates)).toEqual(['✔ T1 tạo sân'])
  })
  test('p3d: sai tên file thì node:test ngã trước khi chạy bài nào', () => {
    const q = question('10-01-p3d', 'spot')
    const dir = mkdtempSync(join(tmpdir(), 'lgtm-1001-'))
    try {
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
      writeFileSync(join(dir, 'helpers.js'), 'export const post = async () => ({ status: 404 })')
      const run = (code: string[]) => {
        writeFileSync(join(dir, 'a.test.js'), code.join('\n'))
        const env = { ...process.env }
        delete env.NODE_TEST_CONTEXT
        const r = spawnSync(process.execPath, ['--test', 'a.test.js'], { cwd: dir, encoding: 'utf8', env })
        return { status: r.status, text: r.stdout + r.stderr }
      }
      const broken = run(q.code)
      expect(broken.status).not.toBe(0)
      expect(broken.text).toContain('Cannot find module')
      expect(broken.text).not.toContain('T1 tạo sân')
      const fixed = run(q.fixedCode)
      expect(fixed.text).toContain('T1 tạo sân')
      expect(fixed.text).toContain('404 !== 201')
    } finally {
      rmSync(dir, { recursive: true })
    }
  })
  test('p3f, p1b, s6f: hai server một cửa thì EADDRINUSE, listen(0) thì có cửa trống', async () => {
    const q = question('10-01-p3f', 'spot')
    const busy = express().listen(0)
    await new Promise((r) => busy.once('listening', r))
    const taken = String((busy.address() as AddressInfo).port)
    const scope = { express, list: () => {} }
    const crash = (await runCode(q.code.slice(0, 3).map((l) => l.replace('3001', taken)), scope, 'a')) as Server
    const err = await new Promise<NodeJS.ErrnoException>((r) => crash.once('error', r))
    expect(err.code).toBe('EADDRINUSE')
    expect(err.message).toBe(`listen EADDRINUSE: address already in use :::${taken}`)
    const ok = (await runCode(q.fixedCode, scope, '{ a, port }')) as { a: Server; port: number }
    expect(ok.port).toBeGreaterThan(0)
    await Promise.all([busy, ok.a].map((s) => new Promise((r) => s.close(r))))
  })
  test('p3g: bảng đèn đúng như khi chưa có route ghi nào', async () => {
    const q = question('10-01-p3g', 'spot')
    const one = async (call: string, want: number) => (await play([`test('T', async () => { assert.equal((await ${call}).status, ${want}) })`])).at(-1)
    const got = [await one("post('/pitches')", 201), await one("patch('/pitches/1')", 200), await one("patch('/pitches/9')", 404), await one("del('/pitches/1')", 204)]
    expect(got).toEqual(['404 !== 201', '404 !== 200', '✔ T', '404 !== 204'])
    q.code.forEach((l, i) => expect(l.startsWith('✔')).toBe(got[i] === '✔ T'))
  })
})

describe('10-01: rèn test và đọc thông báo', () => {
  const fill = (q: QuestionOf<'forge'>, tokens: string[]) => {
    let i = 0
    return q.template.map((l) => l.replace(/▢/g, () => tokens[i++]!))
  }
  test('m4: đúng contract thì đỏ khi thiếu route, xanh khi có route', async () => {
    const q = question('10-01-m4', 'forge')
    expect(await play(fill(q, q.accepts[0]!))).toEqual(['✖ T1 tạo sân', '404 !== 201'])
    expect(await play(fill(q, q.accepts[0]!), creates)).toEqual(['✔ T1 tạo sân'])
    expect(await play(fill(q, ['post', '404']))).toEqual(['✔ T1 tạo sân'])
  })
  test('s5d: xem sân thì 200', async () => {
    const q = question('10-01-s5d', 'forge')
    expect(await play(fill(q, q.accepts[0]!))).toEqual(['✔ T0 xem sân'])
  })
  test('p1a, p1f: số nhận được bên trái, số đang đợi bên phải', async () => {
    const t = (n: number) => ["test('T1', async () => {", "  const r = await post('/pitches');", `  assert.equal(r.status, ${n});`, '});']
    expect((await play(t(201)))[1]).toBe(question('10-01-p1a', 'parry').code![2]!.trim())
    expect((await play(t(200), creates))[1]).toBe(question('10-01-p1f', 'parry').code![1]!.trim())
  })
  test('p1g: server chưa bật thì fetch failed', async () => {
    const out = await play(["test('T1', async () => { await get('/pitches') })"], nothing, false)
    expect(out[1]).toBe('TypeError: fetch failed')
  })
})
