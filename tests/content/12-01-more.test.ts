import type { RequestHandler } from 'express'
import express from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w12/12-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const bytes = (hex: string) => Buffer.from(hex.replaceAll(' ', ''), 'hex')
/** Ảnh PNG 1×1 và JPEG thật, không phải chỉ có mấy byte đầu. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const JPEG = bytes('FF D8 FF E0 00 10 4A 46 49 46 00 01')
const PDF = Buffer.from('%PDF-1.7\n')
const WEB = Buffer.from('<html><script>1</script></html>')
const JUNK = bytes('89 00 00 00 00')

const SIGNS: [string, string][] = [['image/png', '89504e47'], ['image/jpeg', 'ffd8ff'], ['application/pdf', '255044462d']]
const typeOf = (buf: Buffer) => SIGNS.find(([, s]) => buf.toString('hex').startsWith(s))?.[0] ?? null
const isPng = (buf: Buffer) => typeOf(buf) === 'image/png'

/** Chạy hàm viết trong đề rồi trả về chính hàm đó. */
const fn = (code: string[], name: string) => runCode(code, { Buffer, isPng, typeOf, console: { log: () => {} } }, name) as Promise<(x: unknown) => unknown>
async function printed(code: string[], scope: Record<string, unknown> = {}) {
  const out: string[] = []
  await runCode(code, { Buffer, isPng, typeOf, console: { log: (...x: unknown[]) => void out.push(x.join(' ')) }, ...scope })
  return out
}
const fill = (id: string, pieces = question(id, 'forge').accepts[0]!) => {
  const left = [...pieces]
  return question(id, 'forge').template.map((l) => l.replaceAll('▢', () => left.shift()!))
}

/** Server thật. multer không có trong dự án, nên file được đọc từ form bằng Response.formData rồi gói lại đúng ba trường. */
async function upload(code: string[], buf: Buffer, name: string, type: string) {
  const app = quietExpress()
  const receive: RequestHandler = async (req, _res, next) => {
    const form = await new Response(new Uint8Array(req.body as Buffer), { headers: { 'Content-Type': req.headers['content-type']! } }).formData()
    const f = form.get('photo') as File
    Object.assign(req, { file: { originalname: f.name, mimetype: f.type, buffer: Buffer.from(await f.arrayBuffer()) } })
    next()
  }
  const onPhoto = (code[0]!.startsWith('function') ? await fn(code, 'onPhoto') : await fn(['function onPhoto(req, res) {', ...code, '}'], 'onPhoto')) as unknown as RequestHandler
  app.post('/photo', express.raw({ type: () => true }), receive, onPhoto)
  const body = new FormData()
  body.append('photo', new File([new Uint8Array(buf)], name, { type }))
  return withServer(app, (send) => send('/photo', { method: 'POST', body }))
}

describe('12.1 byte trong đề là byte thật', () => {
  test('ba dãy mẫu và chữ mà đề nói chúng đọc ra', () => {
    expect([typeOf(PNG), typeOf(JPEG), typeOf(PDF), typeOf(WEB), typeOf(JUNK)]).toEqual(['image/png', 'image/jpeg', 'application/pdf', null, null])
    expect(bytes('50 4E 47').toString()).toBe('PNG')
    expect(bytes('25 50 44 46 2D 31').toString()).toBe('%PDF-1')
    expect(bytes('3C 21 44 4F 43 54').toString()).toBe('<!DOCT')
    expect(bytes('3C 68 74 6D 6C 3E').toString()).toBe('<html>')
    expect(bytes('50 4E 47 20 78 69').toString()).toBe('PNG xi')
  })
  test.each([
    ['12-01-p1b', null], ['12-01-p1c', 'image/png'], ['12-01-p1d', 'application/pdf'], ['12-01-p1e', 'image/jpeg'],
    ['12-01-p1f', null], ['12-01-p1g', null], ['12-01-s6a', 'image/jpeg'],
  ])('%s: soi ra %s', (id, type) => {
    expect(typeOf(bytes(question(id, 'parry').code![2]!.split(':')[1]!))).toBe(type)
  })
  test('p1a, m6: đúng một rương là thật', () => {
    const ok = (id: string, type: string) => question(id, 'parry').options.filter((o) => typeOf(bytes(o)) === type)
    expect(ok('12-01-p1a', 'image/png')).toEqual([question('12-01-p1a', 'parry').answer])
    expect(ok('12-01-m6', 'image/jpeg')).toEqual([question('12-01-m6', 'parry').answer])
  })
})

describe('12.1 đoán kết quả', () => {
  test.each(['12-01-m4', '12-01-m7', '12-01-s5e', '12-01-s6c', '12-01-s6f'])('%s', async (id) => {
    const q = question(id, 'trace')
    expect(await printed(q.code!, q.code!.join().includes('const buf') ? {} : { buf: PNG })).toEqual([q.answer])
  })
  test('p1h', async () => {
    const q = question('12-01-p1h', 'trace')
    const out = await printed(q.code!)
    expect(out).toEqual(q.reveal)
    expect(out.join(' rồi ')).toBe(q.answer)
  })
  test('s6e: vế “hoặc” cho trang web lọt', async () => {
    expect(await runCode(question('12-01-s6e', 'parry').code!, { isPng, file: { buffer: WEB }, said: 'image/png' }, 'ok')).toBe(true)
  })
})

describe('12.1 tìm dòng sai', () => {
  // [câu, tên hàm, thứ đưa vào, bản sai đáp gì, bản sửa đáp gì]
  const liar = { originalname: 'trang.png', mimetype: 'image/png', buffer: WEB }
  const real = { originalname: 'shop.html', mimetype: 'text/html', buffer: PNG }
  test.each([
    ['12-01-p2b', 'isPng', liar, true, false],
    ['12-01-p2b', 'isPng', real, false, true],
    ['12-01-p2c', 'isPng', JUNK, true, false],
    ['12-01-p2c', 'isPng', PNG, true, true],
    ['12-01-p2d', 'kindOf', JPEG, null, 'jpg'],
    ['12-01-p2d', 'kindOf', PNG, 'png', 'png'],
    ['12-01-p2e', 'isPng', PNG, false, true],
    ['12-01-p2f', 'ok', liar, true, false],
    ['12-01-p2f', 'ok', real, true, true],
    ['12-01-p2g', 'record', real, { type: 'text/html' }, { type: 'image/png' }],
    ['12-01-p2h', 'isPng', PNG, false, true],
    ['12-01-s6b', 'isJpg', bytes('FF 00 00'), true, false],
    ['12-01-s6b', 'isJpg', JPEG, true, true],
  ] as const)('%s %s', async (id, name, input, bad, good) => {
    const q = question(id, 'spot')
    expect((await fn(q.code, name))(input)).toEqual(bad)
    expect((await fn(q.fixedCode, name))(input)).toEqual(good)
  })
  test.each(['12-01-p2a', '12-01-s5f'])('%s qua server thật', async (id) => {
    const q = question(id, 'spot')
    const go = async (code: string[]) => [(await upload(code, WEB, 'photo.png', 'image/png')).status, (await upload(code, PNG, 'shop.html', 'text/html')).status]
    expect(await go(q.code)).toEqual([201, 400])
    expect(await go(q.fixedCode)).toEqual([400, 201])
  })
})

describe('12.1 rèn code', () => {
  test('p3a, p3c, p3d, s6d: chỉ đáp án khai báo mới soi đúng', async () => {
    const cases = [['12-01-p3a', 'isPng(buf)', PNG], ['12-01-p3c', 'isPdf', PDF], ['12-01-p3d', 'isJpg', JPEG], ['12-01-s6d', 'isPdf', PDF]] as const
    for (const [id, out, good] of cases) {
      const q = question(id, 'forge')
      const slots = q.accepts[0]!.length
      const picks = (n: number): string[][] => n === 0 ? [[]] : picks(n - 1).flatMap((p) => q.tokens.filter((t) => !p.includes(t)).map((t) => [...p, t]))
      const works: string[][] = []
      for (const p of picks(slots)) {
        const see = async (buf: Buffer) => { try { return await runCode(fill(id, p), { buf }, out) } catch { return 'nổ' } }
        const got = [await see(good), ...(await Promise.all([PNG, JPEG, PDF, WEB, JUNK].filter((b) => b !== good).map(see)))]
        if (got[0] === true && got.slice(1).every((x) => x === false)) works.push(p)
      }
      expect([id, works]).toEqual([id, q.accepts])
    }
  })
  test('p3b, s5d: trang web 400, ảnh thật 201 kèm loại thật', async () => {
    const code = ['const file = req.file;', ...fill('12-01-p3b')]
    expect(code[1]).toBe(fill('12-01-s5d')[0])
    expect((await upload(code, WEB, 'photo.png', 'image/png')).status).toBe(400)
    expect(await upload(code, PNG, 'shop.html', 'text/html')).toMatchObject({ status: 201, text: '{"type":"image/png"}' })
  })
  test('p3e in tên khách đặt', async () => {
    expect(await printed(fill('12-01-p3e'), { file: { originalname: 'meo.png', buffer: PNG } })).toEqual(['Tên: meo.png'])
  })
  test('p3f test bắt được trang web giả', async () => {
    await runCode(fill('12-01-p3f'), { Buffer, expect, typeOf })
    await expect(runCode(fill('12-01-p3f'), { Buffer, expect, typeOf: () => 'image/png' })).rejects.toThrow()
  })
  test('p3g bảng mẫu', async () => {
    expect(await runCode(fill('12-01-p3g'), {}, 'SIGNS')).toEqual({ png: '89504e47', jpg: 'ffd8ff', pdf: '255044462d' })
  })
})

test('12.1 m5, s5c: mimetype là đúng chữ người gửi khai', async () => {
  const echo = ['const { originalname, mimetype } = req.file;', 'res.json({ originalname, mimetype });']
  expect(JSON.parse((await upload(echo, WEB, 'web.html', 'image/png')).text)).toEqual({ originalname: 'web.html', mimetype: 'image/png' })
})
