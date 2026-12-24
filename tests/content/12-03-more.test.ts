import { createHmac, randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import type { RequestHandler } from 'express'
import { afterAll, describe, expect, test } from 'vitest'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import level from '../../src/content/worlds/w12/12-03'
import { database, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
function fill(q: QuestionOf<'forge'>, tokens = q.accepts[0]!) {
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => tokens[i++]!))
}

const dirs: string[] = []
const newDisk = () => {
  const d = mkdtempSync(join(tmpdir(), 'lgtm-1203-')) + sep
  dirs.push(d)
  return d
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true })))

/** Dịch vụ lưu file thu nhỏ: bucket riêng tư, link ký bằng HMAC và có hạn tính bằng giây, như S3. */
function world() {
  let now = 1_000_000
  const files = new Map<string, unknown>()
  const sign = (key: string, until: number) => createHmac('sha256', 'chia-cua-server').update(`${key}|${until}`).digest('hex')
  const sent: unknown[] = []
  const saved: unknown[] = []
  const steps: string[] = []
  const open = (url: string) => {
    const u = new URL(url)
    const key = u.pathname.slice(1)
    const until = Number(u.searchParams.get('until'))
    if (u.searchParams.get('sig') !== sign(key, until) || now > until) return 403
    return files.has(key) ? 200 : 404
  }
  const scope = {
    bucket: { put: async (key: string, b: unknown) => { steps.push('put'); files.set(key, b) } },
    signUrl: async (key: string, seconds: number) => `https://kho.test/${key}?until=${now + seconds}&sig=${sign(key, now + seconds)}`,
    savePhoto: async (_id: unknown, x: unknown) => { steps.push('save'); saved.push(x) },
    billKey: async () => 'bills/9f3c.png',
    key: 'pitches/9f3c.png', bytes: 'ruột ảnh', id: 7, req: {}, randomUUID,
    file: { originalname: '../../index.js' },
    res: { json: (x: unknown) => void sent.push(x), sendStatus: (n: number) => void sent.push(n), status: () => ({ json: (x: unknown) => void sent.push(x) }) },
  }
  return { scope, files, open, sent, saved, steps, wait: (s: number) => { now += s } }
}
type World = ReturnType<typeof world>
/** Bỏ khỏi scope những tên mà đoạn code tự khai báo. */
async function play(w: World, code: string[], more: Record<string, unknown> = {}, returns?: string) {
  const declared = code.flatMap((l) => [...l.matchAll(/^\s*(?:const|let|async function|function) \{? ?(\w+)/g)].map((m) => m[1]!))
  const scope = Object.fromEntries(Object.entries({ ...w.scope, ...more }).filter(([k]) => !declared.includes(k)))
  return runCode(code, scope, returns)
}
const sentUrl = (w: World) => (w.sent[0] as { url: string }).url

describe('đoán kết quả', () => {
  test.each(all.filter((q) => q.kind === 'trace').map((q) => [q.id]))('%s in đúng như đề nói', async (id) => {
    const q = question(id, 'trace')
    const printed: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => void printed.push(String(x)) } })
    expect(printed).toEqual(q.reveal)
    expect(q.answer).toBe(printed.join(' rồi '))
  })
})

describe('signed URL', () => {
  test('còn hạn thì ai cầm cũng mở, quá hạn, không chữ ký hay đổi khoá thì bị từ chối', async () => {
    const w = world()
    await w.scope.bucket.put('a.png', 'x')
    await w.scope.bucket.put('b.png', 'y')
    const url = await w.scope.signUrl('a.png', 300)
    w.wait(60)
    expect([w.open(url), w.open(url)]).toEqual([200, 200])
    expect(w.open('https://kho.test/a.png')).toBe(403)
    expect(w.open(url.replace('a.png', 'b.png'))).toBe(403)
    w.wait(241)
    expect(w.open(url)).toBe(403)
    expect(w.open(await w.scope.signUrl('a.png', 300))).toBe(200)
  })
})

describe('rèn code', () => {
  test('p2a, p2h, s5e: ảnh vào bucket, dưới khoá server đặt', async () => {
    const a = world()
    await play(a, fill(question('12-03-p2a', 'forge')))
    expect([...a.files.keys()][0]).toMatch(/^pitches\/[0-9a-f-]{36}\.png$/)
    const bad = world()
    await play(bad, fill(question('12-03-p2a', 'forge'), ['file.originalname', 'bucket']))
    expect([...bad.files.keys()][0]).toContain('../../index.js')
    const h = world()
    await play(h, fill(question('12-03-p2h', 'forge')))
    expect([...h.files.values()]).toEqual(['ruột ảnh'])
    const e = world()
    await play(e, fill(question('12-03-s5e', 'forge')))
    expect(e.saved).toEqual([...e.files.keys()])
  })

  test('p2b rồi p2g: sổ giữ khoá, hôm sau vẫn ký được link mới', async () => {
    const { pool } = await database("CREATE TABLE pitches (id int PRIMARY KEY, photo text); INSERT INTO pitches VALUES (7, NULL)")
    const w = world()
    await play(w, fill(question('12-03-p2b', 'forge')), { pool })
    const old = sentUrl(w)
    expect(w.open(old)).toBe(200)
    expect((await pool.query('SELECT photo FROM pitches')).rows).toEqual([{ photo: 'pitches/9f3c.png' }])
    w.wait(86400)
    expect(w.open(old)).toBe(403)
    expect(w.open((await play(w, fill(question('12-03-p2g', 'forge')), { pool }, 'url')) as string)).toBe(200)
    const rows = [{ photo: 'pitches/9f3c.png' }]
    expect(w.open((await play(w, fill(question('12-03-s6c', 'forge')), { rows }, 'url')) as string)).toBe(200)
  })

  test('p2c: cất hỏng thì sổ không bị ghi, xếp ngược thì sổ trỏ vào chỗ trống', async () => {
    const q = question('12-03-p2c', 'forge')
    const bucket = { put: async () => { throw new Error('kho lỗi') } }
    const good = world()
    await expect(play(good, fill(q), { bucket })).rejects.toThrow('kho lỗi')
    expect(good.saved).toEqual([])
    const bad = world()
    await expect(play(bad, fill(q, q.accepts[0]!.toReversed()), { bucket })).rejects.toThrow('kho lỗi')
    expect(bad.saved).toHaveLength(1)
  })

  test('p2e: 300 giây là đúng 5 phút', async () => {
    const w = world()
    await w.scope.bucket.put('bills/9f3c.png', 'x')
    await play(w, fill(question('12-03-p2e', 'forge')))
    w.wait(5 * 60)
    expect(w.open(sentUrl(w))).toBe(200)
    w.wait(1)
    expect(w.open(sentUrl(w))).toBe(403)
  })
})

/** Chạy các dòng route trong đề trên Express thật, hỏi /bills/7 khi có và không có thẻ nhân viên. */
async function askBill(code: string[]) {
  const app = quietExpress()
  const w = world()
  const requireStaff: RequestHandler = (req, res, next) => (req.headers['x-staff'] ? next() : void res.sendStatus(401))
  const ok: RequestHandler = (_req, res) => void res.json([])
  const showBill: RequestHandler = async (_req, res) => void res.json({ url: await w.scope.signUrl('bills/9f3c.png', 300) })
  await play(w, code, { app, requireStaff, list: ok, team: ok, showBill })
  return withServer(app, async (send) => [(await send('/bills/7')).status, (await send('/bills/7', { headers: { 'x-staff': '1' } })).status])
}

describe('tìm dòng sai', () => {
  test('p2d, p3d, s6d: thiếu guard thì người lạ cũng có link', async () => {
    expect(await askBill(fill(question('12-03-p2d', 'forge')))).toEqual([401, 200])
    for (const id of ['12-03-p3d', '12-03-s6d']) {
      const q = question(id, 'spot')
      expect(await askBill(q.code)).toEqual([200, 200])
      expect(await askBill(q.fixedCode)).toEqual([401, 200])
    }
  })

  test('p3a: lưu link thì sổ chết theo link, lưu khoá thì không', async () => {
    const q = question('12-03-p3a', 'spot')
    const bad = world()
    await play(bad, q.code)
    bad.wait(301)
    expect(bad.open(bad.saved[0] as string)).toBe(403)
    const good = world()
    await play(good, q.fixedCode)
    good.wait(301)
    expect(good.open(await good.scope.signUrl(good.saved[0] as string, 300))).toBe(200)
  })

  test('p3b: ghi lên đĩa thì bản deploy với thư mục mới không thấy ảnh', async () => {
    const q = question('12-03-p3b', 'spot')
    const DIR = newDisk()
    const bad = world()
    await play(bad, q.code, { DIR, writeFile })
    const key = bad.saved[0] as string
    expect(existsSync(DIR + key)).toBe(true)
    expect(existsSync(newDisk() + key)).toBe(false)
    expect(bad.files.size).toBe(0)
    const good = world()
    await play(good, q.fixedCode, { DIR, writeFile })
    expect(good.files.has(good.saved[0] as string)).toBe(true)
  })

  test.each([['12-03-p3e', 86400 * 3], ['12-03-s6e', 3600]])('%s: hạn dài thì link lọt ra vẫn mở được', async (id, later) => {
    const q = question(id, 'spot')
    for (const [code, status] of [[q.code, 200], [q.fixedCode, 403]] as const) {
      const w = world()
      await w.scope.bucket.put('bills/9f3c.png', 'x')
      await w.scope.bucket.put('pitches/9f3c.png', 'x')
      await play(w, code)
      w.wait(later)
      expect(w.open(sentUrl(w))).toBe(status)
    }
  })
})
