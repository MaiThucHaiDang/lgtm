import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import express, { type RequestHandler } from 'express'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w12/12-04'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { notFound, onError, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const question = <K extends QuestionKind>(id: string, kind: K) => all.find((q): q is QuestionOf<K> => q.id === id && q.kind === kind)!

const kindOf = (b: Buffer) => {
  const h = b.toString('hex', 0, 8)
  return h.startsWith('89504e47') ? 'png' : h.startsWith('ffd8ff') ? 'jpg' : h.startsWith('255044462d') ? 'pdf' : null
}
const png = Buffer.from('89504e470d0a1a0a00', 'hex')
const jpeg = Buffer.from('ffd8ffe000104a46', 'hex')
const web = Buffer.from('<html><script>1</script></html>')
const pdf = Buffer.from('%PDF-1.7')
const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg' }

const DIR = mkdtempSync(join(tmpdir(), 'lgtm-'))
writeFileSync(join(DIR, 'a1.html'), web)
writeFileSync(join(DIR, 'bill7.png'), png)
afterAll(() => rmSync(DIR, { recursive: true }))

const who: RequestHandler = (req, res, next) => {
  const id = req.headers.authorization
  if (!id) return void res.sendStatus(401)
  Object.assign(req, { user: { id } })
  next()
}
const ok: RequestHandler = (_q, r) => void r.sendStatus(200)

describe('12.4 đoán kết quả', () => {
  test.each(['12-04-m4', '12-04-p1a', '12-04-p1c', '12-04-p1d', '12-04-p1e', '12-04-p1f', '12-04-p1h', '12-04-s5b', '12-04-s6b', '12-04-s6e'])('%s', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (...x: unknown[]) => out.push(x.join(' ')) }, kindOf, png, jpeg, pdf, ...(id === '12-04-p1d' ? {} : { web }) })
    expect(out.join(', ')).toBe(q.answer)
  })
  test('p1b: express.static viết biển theo đuôi', async () => {
    const app = quietExpress()
    await runCode(question('12-04-p1b', 'trace').code!, { app, express, DIR })
    expect((await withServer(app, (send) => send('/up/a1.html'))).type).toMatch(/^text\/html/)
  })
  test('p1g, s6d: cửa hông không ai gác', async () => {
    const app = quietExpress()
    await runCode(question('12-04-p1g', 'trace').code!, { app, express, DIR, requireAuth: who, showBill: ok })
    const got = await withServer(app, async (send) => [(await send('/up/bill7.png')).status, (await send('/bills/7')).status])
    expect(got.join(', ')).toBe(question('12-04-p1g', 'trace').answer)
  })
})

/** Chạy ruột một route rồi trả lại thư trả lời thật. */
async function reply(code: string[], scope: Record<string, unknown>) {
  const app = quietExpress()
  app.get('/', async (req, res) => { await runCode(code, { req, res, kindOf, TYPES, ...scope }) })
  app.use(onError)
  return withServer(app, async () => {
    const s = app.listen(0, '127.0.0.1')
    await new Promise((r) => s.once('listening', r))
    try { return await fetch(`http://127.0.0.1:${(s.address() as { port: number }).port}/`) } finally { s.close() }
  })
}
const fill = (q: QuestionOf<'forge'>, tokens = q.accepts[0]!) => { let i = 0; return q.template.join('\n').replace(/▢/g, () => tokens[i++]!).split('\n') }

describe('12.4 treo biển', () => {
  test('p2a, s5c, p2e: đúng biển, có nosniff', async () => {
    const r = await reply([...fill(question('12-04-p2a', 'forge')), 'res.send(bytes);'], { bytes: jpeg })
    expect(r.headers.get('content-type')).toBe('image/jpeg')
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff')
    await runCode(fill(question('12-04-p2e', 'forge')), { url: '', assert, fetch: async () => r })
    const s = await reply(fill(question('12-04-s5c', 'forge')), { bytes: png, ext: 'png' })
    expect(s.headers.get('content-type')).toBe('image/png')
  })
  test('s5f: khai text/html thì bản sai nói text/html, bản sửa nói image/jpeg', async () => {
    const q = question('12-04-s5f', 'spot')
    const run = async (code: string[]) => (await reply(code.slice(1), { file: { buffer: jpeg, mimetype: 'text/html' } })).headers.get('content-type')
    expect(await run(q.code)).toMatch('text/html')
    expect(await run(q.fixedCode)).toBe('image/jpeg')
  })
  test('p3b: loại mặc định text/html', async () => {
    const q = question('12-04-p3b', 'spot')
    expect((await reply(q.code, { bytes: web })).headers.get('content-type')).toMatch('text/html')
    expect((await reply(q.fixedCode, { bytes: web })).status).toBe(404)
    expect((await reply(q.fixedCode, { bytes: png })).headers.get('content-type')).toBe('image/png')
  })
  test('p3c: viết sau khi gửi thì nổ, khách không thấy nosniff', async () => {
    const q = question('12-04-p3c', 'spot')
    let boom = ''
    const res = await reply(['try {', ...q.code, '} catch (e) { note(e.message) }'], { bytes: jpeg, note: (m: string) => { boom = m } })
    expect(boom).toContain('Cannot set headers')
    expect(res.headers.get('X-Content-Type-Options')).toBeNull()
    expect((await reply(q.fixedCode, { bytes: jpeg })).headers.get('X-Content-Type-Options')).toBe('nosniff')
  })
})

/** Ruột route nhận file: trả số, và những gì đã cất. */
async function receive(code: string[], buffer: Buffer, mimetype: string) {
  const saved: unknown[][] = []
  let status = 201
  const file = { buffer, mimetype, originalname: 'photo.jpg' }
  await runCode(code, {
    ...(code.some((l) => l.startsWith('const file')) ? {} : { file }), req: { file }, res: { sendStatus: (n: number) => { status = n } }, kindOf, TYPES, randomUUID,
    save: async (key: string) => void saved.push([key]), saveRow: async (_k: string, type: string) => void saved.push([type]),
  })
  return { status, saved }
}

describe('12.4 nhận file', () => {
  test('p3f: tin form thì trang web vào kho', async () => {
    const q = question('12-04-p3f', 'spot')
    expect((await receive(q.code, web, 'image/jpeg')).saved).toHaveLength(1)
    expect(await receive(q.fixedCode, web, 'image/jpeg')).toEqual({ status: 400, saved: [] })
  })
  test('p3g: sổ chép lời khai', async () => {
    const q = question('12-04-p3g', 'spot')
    expect((await receive(q.code, jpeg, 'text/html')).saved[1]).toEqual(['text/html'])
    expect((await receive(q.fixedCode, jpeg, 'text/html')).saved[1]).toEqual(['image/jpeg'])
  })
  test('p2b, p2h: mimic bị từ chối, tin lời khai thì lọt', async () => {
    const q = question('12-04-p2h', 'forge')
    const send = async (b: Buffer, _name: string, mimetype: string) => receive(fill(q), b, mimetype)
    await runCode(fill(question('12-04-p2b', 'forge')), { send, assert, Buffer })
    expect((await receive(fill(q), jpeg, 'x')).status).toBe(201)
  })
  test('p2f: nhãn mới và kho nằm ngoài', async () => {
    const key = await runCode(fill(question('12-04-p2f', 'forge')), { process: { env: { UPLOAD_DIR: '/kho' } }, kindOf, randomUUID, file: { buffer: png } }, 'DIR + key')
    expect(key).toMatch(/^\/kho[0-9a-f-]{36}\.png$/)
  })
})

describe('12.4 ảnh riêng', () => {
  const ask = (code: string[], path: string, extra: Record<string, unknown> = {}) => {
    const app = quietExpress()
    return runCode(code, { app, express, DIR, requireAuth: who, notFound, showBill: ok, showInvoice: ok, saveBill: ok, removeBill: ok, ...extra })
      .then(() => withServer(app, async (send) => (await send(path)).status))
  }
  test('p3a, p3e: bản sai mở cho người lạ, bản sửa thì 401', async () => {
    const a = question('12-04-p3a', 'spot')
    expect(await ask(a.code, '/b/bill7.png')).toBe(200)
    expect(await ask(a.fixedCode, '/b/bill7.png')).toBe(401)
    const e = question('12-04-p3e', 'spot')
    expect(await ask(e.code, '/bills/7')).toBe(200)
    expect(await ask(e.fixedCode, '/bills/7')).toBe(401)
  })
  test('p2c, s6c, s6d', async () => {
    expect(await ask(fill(question('12-04-p2c', 'forge')), '/invoices/7')).toBe(401)
    expect(await ask(fill(question('12-04-s6c', 'forge')), '/bills/7')).toBe(401)
    const d = question('12-04-s6d', 'spot')
    expect(await ask(d.code, '/f/bill7.png')).toBe(200)
    expect(await ask(d.fixedCode, '/f/bill7.png')).toBe(404)
  })
  test('p3d, p2d, p2g: chủ 200, người khác 404, người lạ 401', async () => {
    const q = question('12-04-p3d', 'spot')
    const findBill = async (id: string | number) => (Number(id) === 7 ? { owner: 'minh', ext: 'png', key: 'k' } : null)
    const opener = async (code: string[]) => {
      const showBill = (await runCode(code, { findBill, readKey: async () => png }, 'showBill')) as RequestHandler
      return async (id: number, me: string | null) => {
        const app = quietExpress().get('/bills/:id', who, showBill)
        return withServer(app, async (send) => (await send(`/bills/${id}`, me ? { headers: { authorization: me } } : {})).status)
      }
    }
    expect(await (await opener(q.code))(7, 'ha')).toBe(200)
    await runCode(fill(question('12-04-p2g', 'forge')), { assert, open: await opener(q.fixedCode), minh: 'minh', ha: 'ha' })
    const d = async (id: string) => {
      let s = 200
      await runCode(fill(question('12-04-p2d', 'forge')), { findBill, id: 7, req: { user: { id } }, res: { sendStatus: (n: number) => { s = n } } })
      return s
    }
    expect([await d('minh'), await d('ha')]).toEqual([200, 404])
  })
})
