import { readdirSync } from 'node:fs'
import { mkdtemp, readdir, readFile, rename, rm, unlink, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { ErrorRequestHandler, RequestHandler } from 'express'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import level from '../../src/content/worlds/w12/12-02'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.join('\n').replace(/▢/g, () => tokens[i++]!).split('\n')
}
/** Mọi cách chọn n mảnh, không dùng lại mảnh nào. */
const picks = (xs: string[], n: number): string[][] => (n === 0 ? [[]] : xs.flatMap((x, i) => picks([...xs.slice(0, i), ...xs.slice(i + 1)], n - 1).map((p) => [x, ...p])))
const slots = (template: string[]) => template.join('').split('▢').length - 1

const MAX = 1_000_000
const PNG = Buffer.from('89504e470d0a1a0a00000000', 'hex')
const FAKE = Buffer.from('<html>bom</html>')
const HEAVY = Buffer.concat([PNG, Buffer.alloc(5 * MAX)])
const kindOf = (b: Buffer) => (b.toString('hex', 0, 4) === '89504e47' ? 'png' : b.toString('hex', 0, 3) === 'ffd8ff' ? 'jpg' : null)
interface Up { originalname: string; buffer: Buffer }
const up = (buffer: Buffer, originalname = 'cap.png'): Up => ({ buffer, originalname })

let root = ''
beforeAll(async () => { root = await mkdtemp(path.join(tmpdir(), 'kho-')) })
afterAll(() => rm(root, { recursive: true, force: true }))

/** Chạy code cất ảnh nhiều lượt với kho là một thư mục thật. Trả về mã từng lượt và tên file còn trong kho. */
async function store(code: string[], ups: (Up | Up[])[], body: Record<string, unknown> = {}) {
  const dir = await mkdtemp(path.join(root, 'k'))
  const statuses: number[] = []
  const name = code.join('\n').match(/^async function (\w+)/)?.[1]
  for (const u of ups) {
    const one = Array.isArray(u) ? u[0]! : u
    const req = { file: one, files: Array.isArray(u) ? u : [u], body }
    const got: number[] = []
    let status = 200
    const res = { 
      // Ghép bậy có thể đưa cả một Promise vào status: nuốt lỗi của nó.
      status: (s: number) => { Promise.resolve(s).catch(() => {}); status = s; return res },
      // Báo 201 khi kho còn trống là nói dối: ghi -2.
      end: () => { got.push(status === 201 && !readdirSync(dir).length ? -2 : status); return res },
    }
    const temp = path.join(dir, 'temp')
    const scope: Record<string, unknown> = {
      res, req, MAX, kindOf, path, randomUUID, writeFile, unlink, rename, temp, done: path.join(dir, 'done'),
      newName: (ext = 'png') => `${randomUUID()}.${ext}`,
      save: (a: string | Buffer, b?: Buffer) => writeFile(path.join(dir, b ? String(a) : randomUUID()), b ?? (a as Buffer)),
      check: (b: Buffer) => { if (!kindOf(b)) throw new Error('hỏng') },
      read: (r: typeof req) => r.file.buffer,
    }
    if (!name) Object.assign(scope, { buffer: one.buffer, ext: kindOf(one.buffer), name: randomUUID() })
    const lines = name ? [...code, `await ${name}(req, res);`] : code
    const declared = lines.flatMap((l) => l.match(/^\s*const (?:\{ )?(\w+)/)?.[1] ?? [])
    const kept = Object.fromEntries(Object.entries(scope).filter(([k]) => name || !declared.includes(k)))
    try { await runCode(lines, kept) } catch { got.push(-1) }
    statuses.push(got[0] ?? 0)
  }
  return { statuses, files: await readdir(dir), dir }
}

describe('12.2 tìm dòng sai: bản sai hỏng thật, bản sửa thì sạch', () => {
  test.each(['12-02-p2a', '12-02-p2e', '12-02-s5d'])('%s file giả lọt vào kho', async (id) => {
    const q = question(id, 'spot')
    const bad = await store(q.code, [up(FAKE)])
    expect([bad.statuses, bad.files.length]).toEqual([[400], 1])
    const good = await store(q.fixedCode, [up(FAKE), up(PNG)])
    expect(good.statuses[0]).toBe(400)
    expect(good.files.length).toBe(1)
  })

  test.each(['12-02-m8', '12-02-p2g', '12-02-s6f'])('%s hai ảnh, chỉ còn một', async (id) => {
    const q = question(id, 'spot')
    expect((await store(q.code, [up(PNG), up(PNG)])).files.length).toBe(1)
    expect((await store(q.fixedCode, [up(PNG), up(PNG)])).files.length).toBe(2)
  })

  test('p2b đuôi do người gửi chọn', async () => {
    const q = question('12-02-p2b', 'spot')
    expect((await store(q.code, [up(PNG, 'shop.html')])).files[0]).toMatch(/\.html$/)
    expect((await store(q.fixedCode, [up(PNG, 'shop.html')])).files[0]).toMatch(/[^.]\.png$/)
  })

  test.each(['12-02-p2f', '12-02-s6c'])('%s khai 1 byte thì file 5 MB lọt', async (id) => {
    const q = question(id, 'spot')
    expect((await store(q.code, [up(HEAVY)], { size: '1' })).files.length).toBe(1)
    const good = await store(q.fixedCode, [up(HEAVY)], { size: '1' })
    expect([good.statuses, good.files]).toEqual([[413], []])
  })

  test('p2h chỉ soi file đầu', async () => {
    const q = question('12-02-p2h', 'spot')
    const three = [up(PNG), up(FAKE), up(PNG)]
    expect(await store(q.code, [three])).toMatchObject({ statuses: [201], files: { length: 3 } })
    expect(await store(q.fixedCode, [three])).toMatchObject({ statuses: [400], files: [] })
  })
})

/** Express thật, với một trạm nhận file đóng vai Multer: vượt mức thì ném lỗi mang mã LIMIT_FILE_SIZE, không có status. */
const take: RequestHandler = (req, _res, next) => {
  const parts: Buffer[] = []
  req.on('data', (d: Buffer) => parts.push(d))
  req.on('end', () => {
    const buffer = Buffer.concat(parts)
    if (buffer.length > MAX) return next(Object.assign(new Error('File too large'), { code: 'LIMIT_FILE_SIZE' }))
    Object.assign(req, { file: up(buffer) })
    next()
  })
}
const sizeOf = async (code: string[] | null, bytes: Buffer, crash = false) => {
  const app = quietExpress()
  app.post('/photos', take, () => { if (crash) throw new Error('lạ') })
  if (code) await runCode(code, { app })
  return withServer(app, (send) => send('/photos', { method: 'POST', body: new Uint8Array(bytes) }))
}

describe('12.2 file quá lớn', () => {
  test('không ai nhận ra lỗi thì Express trả 500 (s6e)', async () => {
    expect((await sizeOf(null, HEAVY)).status).toBe(500)
  })
  test('p2d', async () => {
    const q = question('12-02-p2d', 'spot')
    expect((await sizeOf(q.code, HEAVY)).status).toBe(500)
    expect(await sizeOf(q.fixedCode, HEAVY)).toMatchObject({ status: 413, text: '{"error":{"code":"TOO_LARGE"}}' })
  })
  test('p1b chỉ một cách ghép đúng', async () => {
    const q = question('12-02-p1b', 'forge')
    const good: string[][] = []
    for (const p of picks(q.tokens, 3).filter((x) => /^\d+$/.test(x[1]!) && /^\d+$/.test(x[2]!))) {
      const code = fill(q.template, p)
      if ((await sizeOf(code, HEAVY)).status === 413 && (await sizeOf(code, PNG, true)).status === 500) good.push(p)
    }
    expect(good).toEqual(q.accepts)
  })
})

describe('12.2 ghép dây chuyền: chỉ đáp án khai báo mới chạy đúng', () => {
  test.each(['12-02-p1a', '12-02-p1d', '12-02-p1e', '12-02-p1g', '12-02-s6b'])('%s', async (id) => {
    const q = question(id, 'forge')
    const weighs = id === '12-02-p1e'
    const good: string[][] = []
    for (const p of picks(q.tokens, slots(q.template))) {
      const code = fill(q.template, p)
      try {
        const fake = await store(code, [up(FAKE)])
        const real = await store(code, [up(PNG)])
        // Lỗi do check ném ra được ghi là -1: khi đó error handler sẽ trả lời.
        const refused = fake.files.length === 0 && fake.statuses[0] === (/check\(/.test(code.join()) ? -1 : 400)
        const kept = real.files.length === 1 && real.files[0] !== 'temp' && [201, 0].includes(real.statuses[0]!)
        if (!refused || !kept) continue
        if (weighs) {
          const heavy = await store(code, [up(HEAVY)])
          if (heavy.statuses[0] !== 413 || heavy.files.length) continue
        }
        good.push(p)
      } catch { /* ghép ra code không chạy được */ }
    }
    expect(good).toEqual(q.accepts)
  })

  test.each(['12-02-p1c', '12-02-s5c'])('%s tên là của server, đuôi là của byte', async (id) => {
    const q = question(id, 'forge')
    const code = ['const file = req.file;', ...fill(q.template, q.accepts[0]!).filter((l) => !l.startsWith('const file ') && !l.startsWith('await')), 'await save(name, file.buffer);']
    const { files } = await store(code, [up(PNG, 'shop.html'), up(PNG, 'shop.html')])
    expect(files.length).toBe(2)
    for (const f of files) expect(f).toMatch(/^[0-9a-f-]{36}\.png$/)
  })

  test('p1f chỉ thứ tự gác, nhận, cất mới chặn người lạ trước khi đọc file', async () => {
    const q = question('12-02-p1f', 'forge')
    const good: string[][] = []
    for (const p of picks(q.tokens, 3)) {
      const app = quietExpress()
      let reads = 0
      const scope = {
        app,
        upload: { single: (): RequestHandler => (req, res, next) => { reads++; take(req, res, next) } },
        requireStaff: ((req, res, next) => (req.headers['x-staff'] ? next() : void res.status(401).end())) as RequestHandler,
        savePhoto: ((req, res) => void res.status((req as unknown as { file: Up }).file.buffer.length ? 201 : 500).end()) as RequestHandler,
      }
      await runCode(fill(q.template, p), scope)
      app.use(((_e, _q, res, _n) => void res.status(500).end()) as ErrorRequestHandler)
      const ok = await withServer(app, async (send) => {
        const stranger = (await send('/photos', { method: 'POST', body: new Uint8Array(PNG) })).status
        const before = reads
        const staff = (await send('/photos', { method: 'POST', headers: { 'x-staff': '1' }, body: new Uint8Array(PNG) })).status
        return stranger === 401 && before === 0 && staff === 201
      })
      if (ok) good.push(p)
    }
    expect(good).toEqual(q.accepts)
  })
})

describe('12.2 đoán kết quả', () => {
  test.each([
    ['12-02-m5', ' '], ['12-02-p3a', ' '], ['12-02-p3b', ', '], ['12-02-p3c', ' '], ['12-02-p3d', ' '], ['12-02-p3e', ' '],
    ['12-02-p3f', ' '], ['12-02-p3g', ', '], ['12-02-s5f', ' '], ['12-02-s6a', ' '], ['12-02-s6d', ' '],
  ])('%s', async (id, glue) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { path: path.posix, console: { log: (...x: unknown[]) => void out.push(x.join(' ')) } })
    expect(out.join(glue)).toBe(q.answer)
  })

  test('m2 thêm .png vào tên có ../ thì vẫn leo ra ngoài; tên server đặt thì ở lại', () => {
    const DIR = '/shop/server/uploads'
    expect(path.posix.join(DIR, '../../index.js.png')).toBe('/shop/index.js.png')
    expect(path.posix.join(DIR, `${randomUUID()}.png`).startsWith(`${DIR}/`)).toBe(true)
  })

  test('m3 file ghi rồi thì mã 400 không kéo ra được', async () => {
    const { dir, files } = await store(question('12-02-p2a', 'spot').code, [up(FAKE)])
    expect((await readFile(path.join(dir, files[0]!))).toString()).toBe(FAKE.toString())
  })
})
