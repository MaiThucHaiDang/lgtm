import express, { type Express } from 'express'
import { createServer, connect, type AddressInfo, type Server, type Socket } from 'node:net'
import { format } from 'node:util'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w01/01-01'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const picks = (tokens: string[], n: number): string[][] => (n === 0 ? [[]] : tokens.flatMap((t) => picks(tokens.filter((x) => x !== t), n - 1).map((p) => [t, ...p])))
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!)).map((l) => (l === '(dòng trống)' ? '' : l))
}
const portOf = (s: Server | ReturnType<Express['listen']>) => (s.address() as AddressInfo).port
const TYPE = 'application/json'

/** Server ghi lại mọi gói đọc được, trả status theo việc như một API thật. */
function warehouse() {
  const seen: { method: string; path: string; url: string; body: unknown; auth?: string | undefined }[] = []
  const app = quietExpress()
  app.use(express.json())
  app.use((req, res) => {
    seen.push({ method: req.method, path: req.path, url: req.url, body: req.body, auth: req.headers.authorization })
    res.status(req.method === 'POST' ? 201 : 200).json({ id: 7 })
  })
  return { app, seen }
}
/** Gửi nguyên văn gói trong đề qua socket. Content-Length là nhãn trình duyệt tự điền, nên ở đây điền giúp. */
async function sendRaw(lines: string[]) {
  const { app, seen } = warehouse()
  const blank = lines.indexOf('')
  const body = blank < 0 ? '' : lines.slice(blank + 1).join('\n')
  const head = blank < 0 ? lines : lines.slice(0, blank)
  const at = head.findIndex((l) => l.startsWith('Host:'))
  const extra = [...(body ? [`Content-Length: ${Buffer.byteLength(body)}`] : []), 'Connection: close', ...(body && !lines.some((l) => l.startsWith('Content-Type')) ? [`Content-Type: ${TYPE}`] : [])]
  const all = at < 0 ? head : [...head.slice(0, at + 1), ...extra, ...head.slice(at + 1)]
  const server = app.listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  const text = await new Promise<string>((resolve, reject) => {
    let got = ''
    const socket = connect(portOf(server), '127.0.0.1', () => socket.write(`${all.join('\r\n')}\r\n\r\n${body}`))
    socket.on('data', (d) => (got += d))
    socket.on('close', () => resolve(got))
    socket.on('error', reject)
  })
  server.closeAllConnections()
  await new Promise((r) => server.close(r))
  return { status: Number(text.split(' ')[1]), got: seen[0] }
}
/** Một server thô chỉ đọc cho fetch nghe đúng gói về trong đề. */
async function readRaw(lines: string[]) {
  const server = createServer((s: Socket) => {
    s.on('error', () => {})
    s.once('data', () => s.end(lines.join('\r\n').replace('\r\n', '\r\nConnection: close\r\n')))
  })
  server.listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  try {
    const r = await fetch(`http://127.0.0.1:${portOf(server)}/`)
    return { status: r.status, type: r.headers.get('content-type'), text: await r.text() }
  } catch {
    return { status: 0, type: null, text: '' }
  } finally {
    server.close()
  }
}
async function winners(id: string, ok: (code: string[]) => Promise<boolean>) {
  const q = question(id, 'forge')
  const good: string[][] = []
  for (const p of picks(q.tokens, q.accepts[0]!.length)) if (await ok(fill(q.template, p))) good.push(p)
  expect(good).toEqual(q.accepts)
}

describe('1.1 ghép gói', () => {
  type Want = [string, number, { method: string; path: string; body?: unknown; auth?: string }]
  test.each<Want>([
    ['01-01-p1a', 200, { method: 'GET', path: '/pitches' }],
    ['01-01-s5b', 200, { method: 'DELETE', path: '/bookings/7' }],
    ['01-01-p1b', 201, { method: 'POST', path: '/bookings', body: { san: 7, gio: 19 } }],
    ['01-01-p1e', 200, { method: 'GET', path: '/me', auth: 'Bearer abc' }],
    ['01-01-p1f', 201, { method: 'POST', path: '/bookings', body: { san: 7 } }],
  ])('%s chỉ một cách ghép tới đúng nơi', async (id, status, want) => {
    await winners(id, async (code) => {
      const r = await sendRaw(code)
      return r.status === status && r.got?.method === want.method && r.got.path === want.path && JSON.stringify(r.got.body) === JSON.stringify(want.body) && r.got.auth === want.auth
    })
  })
  test('p1c, p1g gói về', async () => {
    await winners('01-01-p1c', async (c) => JSON.stringify(await readRaw(c)) === JSON.stringify({ status: 200, type: 'text/html', text: '<h1>Sân 7</h1>' }))
    await winners('01-01-p1g', async (c) => JSON.stringify(await readRaw(c)) === JSON.stringify({ status: 201, type: 'text/html', text: '<h1>Xong</h1>' }))
  })
  test.each(['01-01-p1d', '01-01-s6a'])('%s fetch', async (id) => {
    await winners(id, async (code) => {
      const { app, seen } = warehouse()
      await withServer(app, async (send) => {
        try {
          await runCode(code, { fetch: (p: string, init: RequestInit) => (last = send(p, init)), phieu: { san: 7 }, loai: TYPE })
          await last
        } catch { /* mảnh sai làm fetch hoặc code nổ */ }
      })
      return JSON.stringify(seen[0]) === JSON.stringify({ method: 'POST', path: '/bookings', url: '/bookings', body: { san: 7 } })
    })
  })
  let last: Promise<unknown> | undefined
  test('p1h handler', async () => {
    await winners('01-01-p1h', async (code) => {
      const app = quietExpress()
      app.use(express.json())
      await runCode(code, { app })
      const r = await withServer(app, (send) => send('/bookings', { method: 'POST', headers: { 'content-type': TYPE }, body: '{"san":3}' }))
      return r.status === 201 && r.text === '{"id":7,"san":3}'
    })
  })
})

describe('1.1 mổ gói', () => {
  test('p2a, s5d method chọn route', async () => {
    expect((await sendRaw(question('01-01-p2a', 'spot').code)).got?.method).toBe('GET')
    expect((await sendRaw(question('01-01-p2a', 'spot').fixedCode)).got).toMatchObject({ method: 'PATCH', body: { gio: 20 } })
    expect((await sendRaw(question('01-01-s5d', 'spot').fixedCode)).status).toBe(201)
  })
  test.each(['01-01-p2b', '01-01-s6b', '01-01-p2d'])('%s gói hỏng bị từ chối trước khi tới route', async (id) => {
    const q = question(id, 'spot')
    expect(await sendRaw(q.code)).toEqual({ status: 400, got: undefined })
    expect((await sendRaw(q.fixedCode)).got).toBeDefined()
  })
  test('p2c, p2g', async () => {
    const c = question('01-01-p2c', 'spot')
    expect((await sendRaw(c.code)).got?.body).toBeUndefined()
    expect((await sendRaw(c.fixedCode)).got?.body).toEqual({ san: 7 })
    const g = question('01-01-p2g', 'spot')
    expect((await sendRaw(g.code)).got?.url).toContain('bimat')
    const fixed = (await sendRaw(g.fixedCode)).got
    expect(fixed?.url).toBe('/login')
    expect(fixed?.body).toMatchObject({ pass: 'bimat' })
  })
  test('p2e object không tự thành JSON', async () => {
    const q = question('01-01-p2e', 'spot')
    const sent: unknown[] = []
    const scope = { loai: TYPE, fetch: (_p: string, init: RequestInit) => void sent.push(new Request('http://x.example', init).text()) }
    await runCode(q.code, scope)
    await runCode(q.fixedCode, scope)
    expect(await Promise.all(sent)).toEqual(['[object Object]', '{"san":7,"gio":19}'])
  })
  test('p2f, m2', async () => {
    const q = question('01-01-p2f', 'spot')
    const run = async (code: string[]) => {
      const app = quietExpress()
      app.use(express.json())
      await runCode(code, { app })
      return withServer(app, async (send) => (await send('/bookings', { method: 'POST', headers: { 'content-type': TYPE }, body: '{"san":7}' })).status)
    }
    expect([await run(q.code), await run(q.fixedCode)]).toEqual([400, 201])
  })
  test.each([['01-01-p2h', '/san/7'], ['01-01-s6f', '/gio']])('%s không có response thì khách chờ mãi', async (id, path) => {
    const q = question(id, 'spot')
    const run = async (code: string[]) => {
      const app = quietExpress()
      await runCode(code, { app, console: { log: () => {} } })
      return withServer(app, async (send) => {
        try {
          return (await send(path, { signal: AbortSignal.timeout(200) })).status
        } catch (e) {
          return (e as Error).name
        }
      })
    }
    expect([await run(q.code), await run(q.fixedCode)]).toEqual(['TimeoutError', 200])
  })
})

describe('1.1 đọc gói và đếm chuyến', () => {
  test.each([['01-01-p3b', 'GET', '/pitches?quan=5'], ['01-01-s6c', 'PATCH', '/bookings/7'], ['01-01-p3d', 'GET', '/bookings']])('%s in đúng', async (id, method, path) => {
    const q = question(id, 'trace')
    const out: string[] = []
    const app = quietExpress()
    app.use(express.json())
    const code = q.code!.slice(q.code!.findIndex((l) => l.startsWith('app.')))
    await runCode(code, { app, console: { log: (...xs: unknown[]) => void out.push(format(...xs)) } })
    await withServer(app, (send) => send(path, id === '01-01-p3d' ? undefined : { method }))
    expect(out.join(', ')).toBe(q.answer)
  })
  test('p3c mỗi file một con dấu', async () => {
    const q = question('01-01-p3c', 'trace')
    const app = quietExpress()
    for (const p of ['/', '/a.css', '/app.js']) app.get(p, (_req, res) => void res.end())
    const got = await withServer(app, async (send) => {
      const xs: number[] = []
      for (const l of q.code!) xs.push((await send(l.split(' ')[1]!)).status)
      return xs
    })
    expect(got.join(', ')).toBe(q.answer)
  })
  test.each(['01-01-m4', '01-01-p3a', '01-01-s5e', '01-01-s6e'])('%s đếm file mà HTML bắt tải ngay', (id) => {
    const q = question(id, 'trace')
    const files = new Set(q.code!.flatMap((l) => l.match(/<(?:link|script|img)[^>]*(?:href|src)="([^"]+)"/)?.[1] ?? []))
    expect(String(files.size + 1)).toBe(q.answer)
    expect(q.reveal).toHaveLength(files.size + 1)
  })
  test('p3f, m7 nhãn mặc định', async () => {
    expect(new Request('http://x.example', { method: 'POST', body: '{}' }).headers.get('content-type')).toMatch(/^text\/plain/)
    const { app, seen } = warehouse()
    const r = await withServer(app, (send) => send('/bookings', { method: 'POST', body: '{"san":7}' }))
    expect(seen[0]!.body).toBeUndefined()
    expect(r.type).toMatch(/^application\/json/)
  })
})
