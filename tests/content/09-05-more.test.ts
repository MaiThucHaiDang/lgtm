import express, { type RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w09/09-05'
import type { PipeItem, PipeRequest, Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { runPipeline } from '../../src/engine/pipeline'
import { notFound, onError, quietExpress, runCode, withServer, type Reply } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const BAND = { Authorization: 'Bearer demo' }
const goodGuard: RequestHandler = (req, res, next) => (req.headers.authorization ? next() : void res.status(401).end())
const GUARDED = ["app.delete('/pitches/:id', requireAuth, remove);"]
type Send = (path: string, init?: RequestInit) => Promise<Reply>
const del = (band: boolean): RequestInit => ({ method: 'DELETE', headers: band ? BAND : {}, signal: AbortSignal.timeout(400) })

/** Một thế giới mới cho mỗi lần chạy: ba sân 1, 2, 7, nhật ký, và lỗi server in ra. */
function world() {
  const printed: string[] = []
  const errors: string[] = []
  const pitches = new Set(['1', '2', '7'])
  const app = quietExpress()
  const say = (text: string): RequestHandler => (_req, res) => void res.json(text)
  const scope: Record<string, unknown> = {
    app, express, notFound, onError, pitches, requireAuth: goodGuard,
    console: { log: (x: string) => void printed.push(x) },
    list: say('list'), mine: say('mine'), create: say('create'), edit: say('edit'),
    cancel: say('cancel'),
    remove: ((req, res) => { pitches.delete(String(req.params.id)); res.json({ ok: true }) }) as RequestHandler,
  }
  return { app, printed, errors, pitches, scope }
}

/** Chạy nguyên văn code trong đề; code nào chỉ có hàm thì nối thêm route. */
async function play<T>(code: string[], run: (send: Send, w: ReturnType<typeof world>) => Promise<T>, more: string[] = []) {
  const w = world()
  const lines = [...code, ...more]
  const declared = lines.flatMap((l) => l.match(/^function (\w+)/)?.[1] ?? [])
  const scope = Object.fromEntries(Object.entries(w.scope).filter(([k]) => !declared.includes(k)))
  await runCode(lines, scope)
  w.app.use(((err, _req, _res, next) => { w.errors.push(String(err.message)); next(err) }) as express.ErrorRequestHandler)
  return withServer(w.app, (send) => run(send, w))
}
/** Mã trả lời, hoặc «treo» nếu không ai đáp. */
const hit = async (send: Send, init: RequestInit, path = '/pitches/7') => {
  try { return (await send(path, init)).status } catch { return 'treo' }
}
/** [kẻ lạ nhận gì, sân 7 còn không, người có vòng tay nhận gì] */
const both = (code: string[], more: string[] = []) => play(code, async (send, w) => {
  const stranger = await hit(send, del(false))
  const kept = w.pitches.has('7')
  return [stranger, kept, await hit(send, del(true))]
}, more)
const RIGHT = [401, true, 200]

describe('9.5 tìm dòng sai', () => {
  test.each([
    ['09-05-p2a', [], [200, false, 200]],
    ['09-05-p2b', GUARDED, [401, false, 200]],
    ['09-05-p2c', [], [200, false, 200]],
    ['09-05-p2e', GUARDED, [401, true, 'treo']],
    ['09-05-p2f', GUARDED, [200, false, 401]],
    ['09-05-p2g', GUARDED, ['treo', true, 200]],
    ['09-05-p2h', GUARDED, [200, false, 200]],
    ['09-05-s6c', GUARDED, [401, true, 'treo']],
  ] as const)('%s', async (id, more, bad) => {
    const q = question(id, 'spot')
    expect(await both(q.code, [...more])).toEqual(bad)
    expect(await both(q.fixedCode, [...more])).toEqual(RIGHT)
  })

  test('p2d handler thiếu return: 404 rồi log báo lỗi', async () => {
    const q = question('09-05-p2d', 'spot')
    const go = (code: string[]) => play(code, async (send, w) => [await hit(send, del(true), '/pitches/99'), w.errors.join()], ["app.delete('/pitches/:id', remove);"])
    expect(await go(q.code)).toEqual([404, expect.stringContaining('Cannot set headers after they are sent')])
    expect(await go(q.fixedCode)).toEqual([404, ''])
  })

  test('s5d gác nằm dưới route huỷ', async () => {
    const q = question('09-05-s5d', 'spot')
    const go = (code: string[]) => play(code, (send) => hit(send, del(false), '/bookings/7'))
    expect([await go(q.code), await go(q.fixedCode)]).toEqual([200, 401])
  })

  test('s6b thiếu tên: đáp 400 mà vẫn lưu', async () => {
    const q = question('09-05-s6b', 'spot')
    const go = async (code: string[]) => {
      const saved: unknown[] = []
      const shim = ['const save = (x) => pitches.add(x);', 'app.use(express.json());', ...code, "app.patch('/pitches/:id', edit);"]
      const got = await play(shim, async (send, w) => {
        const status = await hit(send, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' })
        saved.push(w.pitches.has(undefined as unknown as string))
        return [status, w.errors.length]
      })
      return [...got, ...saved]
    }
    expect(await go(q.code)).toEqual([400, 1, true])
    expect(await go(q.fixedCode)).toEqual([400, 0, false])
  })
})

describe('9.5 đoán kết quả', () => {
  test.each([
    ['09-05-m5', false, 401],
    ['09-05-p3a', false, 401],
    ['09-05-p3f', true, 200],
    ['09-05-s6d', true, 200],
  ] as const)('%s in đúng thứ tự', async (id, band, status) => {
    const q = question(id, 'trace')
    const [got, printed] = await play(q.code!, async (send, w) => {
      const s = await hit(send, del(band))
      await new Promise((r) => setTimeout(r, 20))
      return [s, w.printed] as const
    })
    expect(got).toBe(status)
    expect(printed.join(', ')).toBe(q.answer)
  })

  test('p3b hai người xoá, còn 2 sân', async () => {
    const q = question('09-05-p3b', 'trace')
    const got = await play(q.code!, async (send, w) => [await hit(send, del(false), '/pitches/1'), await hit(send, del(true), '/pitches/2'), String(w.pitches.size)])
    expect(got).toEqual([401, 200, q.answer])
  })

  test('p3c, p3g, s5e, s6e: kẻ lạ nhận số mấy, sân còn không', async () => {
    const go = async (id: string) => (await both(question(id, 'trace').code!)).slice(0, 2)
    expect(await go('09-05-p3c')).toEqual([200, false])
    expect(await go('09-05-p3g')).toEqual([401, true])
    expect(await go('09-05-s5e')).toEqual([401, true])
    expect(await go('09-05-s6e')).toEqual([401, false])
  })

  test('p3d trả lời hai lần: khách thấy 401, log báo lỗi, sân đã mất', async () => {
    const q = question('09-05-p3d', 'trace')
    const got = await play(q.code!, async (send, w) => [await hit(send, del(false)), w.pitches.has('7'), w.errors.join()], GUARDED)
    expect(got).toEqual([401, false, q.reveal.slice(1).join(' ').replace('Error: ', '')])
  })

  test('p3e thư xem 200, thư xoá 401', async () => {
    const q = question('09-05-p3e', 'trace')
    expect(await play(q.code!, async (send) => `${await hit(send, {}, '/pitches')}, ${await hit(send, del(false))}`)).toBe(q.answer)
  })
})

describe('9.5 câu chọn đáp án', () => {
  test('m1 chỉ một cách viết gác đúng; đặt gác trước địa chỉ thì app không khởi động', async () => {
    const [right, after, broken] = question('09-05-m1', 'parry').options
    expect(await both([right!])).toEqual(RIGHT)
    expect(await both([after!])).toEqual([200, false, 200])
    await expect(both([broken!])).rejects.toThrow()
  })

  test('m6 chỉ test không vòng tay mới thấy gác đứng sau', async () => {
    const lines = ["app.get('/pitches', list);", "app.delete('/pitches/:id', remove);", "app.use('/pitches', requireAuth);", 'app.use(notFound);']
    const got = await play(lines, async (send) => [await hit(send, del(false)), await hit(send, del(true)), await hit(send, {}, '/pitches'), await hit(send, {}, '/nope')])
    expect(got).toEqual([200, 200, 200, 404])
  })

  test('m8 xem mở, xoá có gác', async () => {
    expect(await play(question('09-05-m8', 'parry').code!, async (send) => [await hit(send, {}, '/pitches'), await hit(send, del(false))])).toEqual([200, 401])
  })

  test('s5f bỏ return thì vẫn chạy tới next()', async () => {
    const lines = question('09-05-s5f', 'parry').code!
    const wrap = (code: string[]) => ['function requireAuth(req, res, next) {', ...code, '}', ...GUARDED]
    expect(await both(wrap(lines))).toEqual(RIGHT)
    expect(await both(wrap(lines.map((l) => l.replace('return ', ''))))).toEqual([401, false, 200])
  })
})

/** Các món trong ngoặc của một dòng app.post phải chạy đúng như mô phỏng dây chuyền. */
describe('9.5 xếp món trong cùng một dòng route', () => {
  const parts: Record<string, RequestHandler> = {
    guard: goodGuard,
    json: express.json(),
    create: (req, res) => { const { name } = req.body; res.status(201).json({ name }) },
  }
  const real = (order: PipeItem[], r: PipeRequest) => {
    const app = quietExpress()
    app.post('/pitches', ...order.map((i) => parts[i.id]!))
    return withServer(app, async (send) => (await send(r.path, {
      method: r.method, headers: { 'Content-Type': 'application/json', ...(r.token ? BAND : {}) }, body: r.body === 'broken' ? '{"name":' : '{"name":"A1"}',
    })).status)
  }
  const permutations = <T,>(xs: T[]): T[][] => xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]))
  test.each(['09-05-p1a', '09-05-p1b', '09-05-s5c'])('%s', async (id) => {
    const q = question(id, 'order')
    for (const order of permutations(q.items)) for (const r of q.simulate) {
      expect([order.map((i) => i.id), r.label, runPipeline(order, r).status]).toEqual([order.map((i) => i.id), r.label, await real(order, r)])
    }
  })
})
