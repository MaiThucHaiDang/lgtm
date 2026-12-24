import express, { type RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w09/09-02'
import { isHtml, isJson, notFound, onError, question, quietExpress, runCode, withServer, type Reply } from './helpers'

const TOKEN = { Authorization: 'Bearer demo' }
const post = (body: string, headers = {}) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body })
const GOOD = '{"pitch":"A1"}'
const TORN = '{"pitch":'

const createBooking: RequestHandler = (req, res) => {
  const { pitch } = req.body
  res.status(201).json({ pitch })
}
const listPitches: RequestHandler = (_req, res) => void res.json(['A1'])
const requireAuth: RequestHandler = (req, res, next) =>
  req.headers.authorization ? next() : void res.status(401).json({ error: { code: 'UNAUTHORIZED' } })
const boom: RequestHandler = () => { throw new Error('sổ hỏng') }
const scope = { express, notFound, onError, errorHandler: onError, createBooking, create: createBooking, listPitches, list: listPitches, requireAuth }

/** Chạy nguyên văn các dòng code trong đề trên một app Express thật. */
async function build(code: string[], extra: Record<string, unknown> = {}) {
  const app = quietExpress()
  await runCode(code, { ...scope, app, ...extra })
  return app
}
type Send = (path: string, init?: RequestInit) => Promise<Reply>
const ask = async <T,>(code: string[], run: (send: Send) => Promise<T>, extra?: Record<string, unknown>) => withServer(await build(code, extra), run)
const said = (r: Reply) => `${r.status}, ${isJson(r) ? 'dạng JSON' : 'trang HTML'}`

/** Một app mà mỗi trạm tự ghi tên khi được gọi. */
function logger() {
  const log: string[] = []
  return { log, console: { log: (x: string) => void log.push(x), error: () => {} } }
}

describe('9.2 đoán kết quả', () => {
  test.each([
    ['09-02-m7', '/pitches', post(GOOD)],
    ['09-02-p3f', '/bookings', post(TORN)],
    ['09-02-s7a', '/bookings', post(TORN)],
    ['09-02-s7b', '/dinosaurs', undefined],
  ] as const)('%s khớp với Express thật', async (id, path, init) => {
    const q = question(id, 'trace')
    const r = await ask(q.code!, (send) => send(path, init))
    expect(said(r)).toBe(q.answer)
    expect(q.reveal[0]).toContain(`HTTP/1.1 ${r.status}`)
    expect(r.type).toContain(q.reveal[1]!.replace('Content-Type: ', ''))
    if (q.reveal[2]) expect(r.text).toBe(q.reveal[2])
  })

  test('p3f gác đứng trên express.json() thì ra 401', async () => {
    const [json, guard, ...rest] = question('09-02-p3f', 'trace').code!
    expect(said(await ask([guard!, json!, ...rest], (send) => send('/bookings', post(TORN))))).toBe('401, dạng JSON')
  })

  test('p3g sau throw chỉ error handler chạy', async () => {
    const q = question('09-02-p3g', 'trace')
    const { log, console } = logger()
    const r = await ask(q.code!, (send) => send('/pitches'), { console })
    expect(log.join(', ')).toBe(q.answer)
    expect(q.reveal).toEqual([...log, `→ ${r.status}`])
  })
})

describe('9.2 tìm dòng sai', () => {
  test('p2g quên next() thì treo mọi trang, mà log vẫn ghi', async () => {
    const q = question('09-02-p2g', 'spot')
    const bad = logger()
    await ask(q.code, async (send) => {
      for (const path of ['/pitches', '/nope']) await expect(send(path, { signal: AbortSignal.timeout(300) })).rejects.toThrow()
    }, bad)
    expect(bad.log).toEqual(['Có thư', 'Có thư'])
    expect(await ask(q.fixedCode, async (send) => [(await send('/pitches')).status, (await send('/nope')).status], logger())).toEqual([200, 404])
  })

  test('p2h lưới trả 200 cho mọi lỗi; bản sửa trả đúng mã', async () => {
    const q = question('09-02-p2h', 'spot')
    const go = (code: string[]) => ask(['app.use(express.json());', "app.post('/bookings', boom);", ...code], async (send) => [
      (await send('/bookings', post(GOOD))).status, (await send('/bookings', post(TORN))).status,
    ], { ...logger(), boom })
    expect(await go(q.code)).toEqual([200, 200])
    expect(await go(q.fixedCode)).toEqual([500, 400])
  })

  test('s6e app.get không nhận thư POST', async () => {
    const q = question('09-02-s6e', 'spot')
    const go = (code: string[]) => ask(code, async (send) => [(await send('/bookings', post(GOOD))).status, (await send('/pitches')).status])
    expect(await go(q.code)).toEqual([404, 200])
    expect(await go(q.fixedCode)).toEqual([201, 200])
  })

  test('s7c bác bảo vệ đứng sau trạm đặt sân', async () => {
    const q = question('09-02-s7c', 'spot')
    const go = (code: string[]) => ask(code, async (send) => [(await send('/bookings', post(GOOD))).status, (await send('/bookings', post(GOOD, TOKEN))).status])
    expect(await go(q.code)).toEqual([201, 201])
    expect(await go(q.fixedCode)).toEqual([401, 201])
  })
})

describe('9.2 câu chọn đáp án', () => {
  test('m6 json nằm dưới hai route: đặt sân 500, xem sân vẫn 200', async () => {
    const lines = ["app.get('/pitches', list);", "app.post('/bookings', create);", 'app.use(express.json());', 'app.use(onError);']
    expect(await ask(lines, async (send) => [(await send('/pitches')).status, (await send('/bookings', post(GOOD))).status])).toEqual([200, 500])
  })

  test('m8 express.json() ném lỗi có sẵn số 400, và chỉ error handler trả JSON', async () => {
    const seen: { status?: number }[] = []
    const watch = (err: { status?: number }, _q: unknown, _s: unknown, next: (e: unknown) => void) => { seen.push(err); next(err) }
    const lines = ['app.use(express.json());', 'app.use(watch);']
    expect(said(await ask([...lines, 'app.use(onError);'], (send) => send('/', post(TORN)), { watch }))).toBe('400, dạng JSON')
    expect(said(await ask(lines, (send) => send('/', post(TORN)), { watch }))).toBe('400, trang HTML')
    expect(seen.map((e) => e.status)).toEqual([400, 400])
  })

  test('s6b chỉ dòng requireAuth đáp 401 khi thiếu token', async () => {
    const q = question('09-02-s6b', 'parry')
    const got = await Promise.all(q.options.map((o) => ask([o, "app.get('/api/pitches', list);"], async (send) => (await send('/api/pitches')).status)))
    expect(q.options.filter((_, i) => got[i] === 401)).toEqual([q.answer])
  })

  test('s6c thư POST đi qua app.get, xuống trạm sau', async () => {
    const lines = [...question('09-02-s6c', 'parry').code!, "app.use((req, res) => res.status(299).end());"]
    expect(await ask(lines, async (send) => [(await send('/pitches')).status, (await send('/pitches', { method: 'POST' })).status])).toEqual([200, 299])
  })

  test('s6d console.log ở lại server, res.json mới tới tay Minh', async () => {
    const { log, console } = logger()
    const r = await ask(question('09-02-s6d', 'parry').code!, (send) => send('/pitches'), { console })
    expect([r.status, r.text, log]).toEqual([200, '["Sân A1"]', ['Có thư']])
  })

  test('s6f lỗi không ghi số thì lưới đáp 500', async () => {
    const q = question('09-02-s6f', 'parry')
    const lines = ["app.get('/', boom);", 'app.use((err, req, res, next) => {', "const error = 'hỏng';", ...q.code!, '});']
    expect(String((await ask(lines, (send) => send('/'), { boom })).status)).toBe(q.answer)
  })

  test('s7f không có lưới thì ra trang HTML lộ tên file; hai trạm kia không cứu được', async () => {
    const go = (lines: string[]) => ask([...lines, "app.get('/', boom);"], (send) => send('/', { headers: TOKEN }), { boom })
    for (const lines of [[], ["app.use('/', requireAuth);"], ['app.use(express.json());']]) {
      const r = await go(lines)
      expect([r.status, isHtml(r), r.text.includes('09-02-more.test.ts')]).toEqual([500, true, true])
    }
    expect(said(await ask(["app.get('/', boom);", 'app.use(onError);'], (send) => send('/'), { boom }))).toBe('500, dạng JSON')
  })
})

describe('9.2 các trang truyện nói đúng', () => {
  const bridges = level.school.filter((c) => c.bridge)
  const code = (chapter: number, scene: number) => bridges[chapter]!.scenes[scene]!.code!.map((c) => c.line)

  test('hình nào là dòng nào: mã trả về của từng trạm', async () => {
    const remove: RequestHandler = (_req, res) => void res.sendStatus(204)
    const app = (await runCode(code(0, 0), { ...scope, remove }, 'app')) as ReturnType<typeof quietExpress>
    await withServer(app, async (send) => {
      expect((await send('/pitches')).status).toBe(200)
      expect((await send('/bookings', post(GOOD))).status).toBe(201)
      expect((await send('/pitches/3', { method: 'DELETE' })).status).toBe(204)
    })
  })

  test('bác bảo vệ chỉ canh đường ghi trong ngoặc, hoặc đúng trạm có tên bác', async () => {
    const [api, bookings, ...own] = code(0, 2)
    const status = (lines: string[], path: string, init?: RequestInit) => ask([...lines, 'app.use(notFound);'], async (send) => (await send(path, init)).status)
    expect([await status([api!], '/api/x'), await status([api!], '/x')]).toEqual([401, 404])
    expect([await status([bookings!], '/bookings/7'), await status([bookings!], '/pitches')]).toEqual([401, 404])
    const line = ['app.use(express.json());', ...own]
    expect([await status(line, '/bookings', post(GOOD)), await status(line, '/bookings', post(GOOD, TOKEN)), await status(line, '/pitches')]).toEqual([401, 201, 404])
  })

  test('đọc code: thư đặt sân dừng ở 201, phong bì rách ra 400 JSON', async () => {
    expect(said(await ask(code(1, 0), (send) => send('/bookings', post(GOOD))))).toBe('201, dạng JSON')
    expect(said(await ask(code(1, 1), (send) => send('/bookings', post(TORN))))).toBe('400, dạng JSON')
  })

  test('không ai nhận thư thì Express tự viết trang 404', async () => {
    const r = await ask([], (send) => send('/nope'))
    expect([r.status, isHtml(r)]).toEqual([404, true])
    expect(r.text).toContain(code(1, 2)[2])
  })

  test('dây chuyền đủ sáu trạm chạy đúng như lời kể', async () => {
    await ask(code(1, 3), async (send) => {
      expect(said(await send('/api/pitches'))).toBe('200, dạng JSON')
      expect(said(await send('/api/bookings', post(GOOD)))).toBe('401, dạng JSON')
      expect(said(await send('/api/bookings', post(GOOD, TOKEN)))).toBe('201, dạng JSON')
      expect(said(await send('/api/bookings', post(TORN, TOKEN)))).toBe('400, dạng JSON')
      expect(said(await send('/api/nope', { headers: TOKEN }))).toBe('404, dạng JSON')
    })
  })
})
