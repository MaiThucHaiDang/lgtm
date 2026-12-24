import type { AddressInfo } from 'node:net'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w16/16-03'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `16-03-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}
/** Ghép các mảnh vào chỗ trống theo thứ tự. */
const fill = (id: string, tokens = q(id, 'forge').accepts[0]!) => {
  let i = 0
  return q(id, 'forge').template.join('\n').replace(/▢/g, () => tokens[i++]!).split('\n')
}

const app = quietExpress()
const fail = (path: string, status: number, code: string) => app.all(path, (_req, res) => void res.status(status).json({ error: { code } }))
app.get('/empty', (_req, res) => void res.json([]))
app.post('/made', (_req, res) => void res.status(201).json({ id: 1 }))
app.delete('/pitches/3', (_req, res) => void res.sendStatus(204))
app.get('/hang', () => {})
app.get('/html', (_req, res) => void res.status(502).type('html').send('<h1>502</h1>'))
fail('/expired', 401, 'UNAUTHORIZED')
fail('/taken', 409, 'SLOT_TAKEN')
fail('/broken', 500, 'SERVER_ERROR')
fail('/staff', 403, 'FORBIDDEN')
const server = app.listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
// Mượn một cổng rồi trả lại: chắc chắn không ai nghe ở đó.
const spare = quietExpress().listen(0, '127.0.0.1')
await new Promise((r) => spare.once('listening', r))
const dead = `http://127.0.0.1:${(spare.address() as AddressInfo).port}/x`
await new Promise((r) => spare.close(r))
afterAll(() => {
  server.closeAllConnections()
  server.close()
})

type Slip = Error & { status: number; code: string }
const ApiError = (await runCode(fill('p2b'), {}, 'ApiError')) as new (status: number, code: string) => Slip
const SEND = q('p1a', 'parry').code!
const SORT = q('p1b', 'parry').code!

/** Chạy hàm api bằng đúng code trong đề, kể lại chuyện gì xảy ra. */
async function api(code: string[], path: string, opts?: RequestInit) {
  const seen: string[] = []
  const scope = { path: path.startsWith('http') ? path : base + path, opts, ApiError, clearToken: () => void seen.push('vứt thẻ'), goSignIn: () => void seen.push('đăng nhập') }
  try {
    return { seen, value: await runCode(code, scope) }
  } catch (e) {
    return { seen, error: e as Slip }
  }
}
const FULL = [...SEND, ...SORT]

describe('16.3 bốn khay', () => {
  test('p1a, m2, p3c, p3d, s2a, s5b: không có thư về', async () => {
    expect((await api(FULL, dead)).error).toMatchObject({ status: 0, code: 'OFFLINE' })
    const out: string[] = []
    await runCode(q('m2', 'trace').code!, { path: dead, console: { log: (x: string) => void out.push(x) } })
    expect(out).toEqual([q('m2', 'trace').answer])
  })
  test('p1g: server treo thì hết giờ cũng là mất mạng', async () => {
    expect((await api(FULL, '/hang', { signal: AbortSignal.timeout(100) })).error).toMatchObject({ code: 'OFFLINE' })
  })
  test('p1b, p1e, p3b, p3f: 204 trả null, 200 và 201 trả dữ liệu', async () => {
    expect(await api(FULL, '/pitches/3', { method: 'DELETE' })).toEqual({ seen: [], value: null })
    expect(await api(FULL, '/empty')).toEqual({ seen: [], value: [] })
    expect(await api(FULL, '/made', { method: 'POST' })).toEqual({ seen: [], value: { id: 1 } })
  })
  test('p1c, p1d, p1f, p1h, s3c: chỉ 401 mới vứt thẻ', async () => {
    const go = async (path: string) => {
      const r = await api(FULL, path)
      return [r.seen.join(), r.error?.status, r.error?.code]
    }
    expect(await go('/expired')).toEqual(['vứt thẻ', 401, 'UNAUTHORIZED'])
    expect(await go('/taken')).toEqual(['', 409, 'SLOT_TAKEN'])
    expect(await go('/broken')).toEqual(['', 500, 'SERVER_ERROR'])
    expect(await go('/staff')).toEqual(['', 403, 'FORBIDDEN'])
  })
  test('m4, m5, m7, s6d: fetch không ném với 409, res.json() ném với thư rỗng và HTML', async () => {
    const res = await fetch(`${base}/taken`)
    expect([res.status, res.ok]).toEqual([409, false])
    await expect((await fetch(`${base}/pitches/3`, { method: 'DELETE' })).json()).rejects.toThrow(SyntaxError)
    await expect((await fetch(`${base}/html`)).json()).rejects.toThrow(SyntaxError)
    const out: string[] = []
    await runCode(q('s6d', 'trace').code!, { console: { log: (x: string) => void out.push(x) } })
    expect(out).toEqual([q('s6d', 'trace').answer])
  })
})

describe('16.3 mẫu phiếu', () => {
  test('m3, s5c, s5d, p3e: vẫn là Error, có thêm hai ô', async () => {
    for (const [id, sep] of [['m3', ' rồi '], ['s5c', '']] as const) {
      const out: unknown[] = []
      await runCode(q(id, 'trace').code!, { ApiError, console: { log: (x: unknown) => void out.push(x) } })
      expect(out.join(sep)).toBe(q(id, 'trace').answer)
    }
    const e = new ApiError(409, 'SLOT_TAKEN')
    expect([e instanceof Error, e.message, typeof e.stack]).toEqual([true, 'SLOT_TAKEN', 'string'])
    const Small = (await runCode(fill('s5d'), {}, 'ApiError')) as new (code: string) => Slip
    expect(new Small('X').code).toBe('X')
    // Ghi số vào message thì ô status trống.
    const Wrong = (await runCode(fill('p2b', ['extends', 'super', 'message']), {}, 'ApiError')) as typeof ApiError
    expect(new Wrong(409, 'X').status).toBeUndefined()
  })
  test('p2a, p2c, s6b: các đoạn ráp chạy đúng', async () => {
    const head = ['let res;', ...fill('p2c')]
    expect((await api([...head, ...fill('p2a'), 'return body;'], '/pitches/3', { method: 'DELETE' })).value).toBeNull()
    expect((await api([...head, ...fill('p2a'), 'return body;'], '/empty')).value).toEqual([])
    expect((await api(head, dead)).error?.code).toBe('OFFLINE')
    expect((await api(['let res;', ...fill('s6b')], dead)).error?.code).toBe('OFFLINE')
    // finally thì gửi được cũng báo mất mạng; return thì trang tưởng là dữ liệu.
    expect((await api(['let res;', ...fill('p2c', ['fetch', 'finally', 'throw'])], '/empty')).error?.code).toBe('OFFLINE')
    expect((await api(['let res;', ...fill('p2c', ['fetch', 'catch', 'return'])], dead)).value).toBeInstanceOf(ApiError)
  })
  test('p2d, p3g: trang đọc phiếu', async () => {
    const page = async (error: Error) => {
      const shown: string[] = []
      const run = runCode(['try { throw error;', ...fill('p2d')], { error, showError: (x: string) => void shown.push(x) })
      return [await run.then(() => 'êm', (e: Error) => e.message), ...shown]
    }
    expect(await page(new ApiError(409, 'SLOT_TAKEN'))).toEqual(['êm', 'Chọn giờ khác'])
    expect(await page(new ApiError(0, 'OFFLINE'))).toEqual(['êm', 'Mất mạng'])
    expect(await page(new ApiError(500, 'SERVER_ERROR'))).toEqual(['SERVER_ERROR'])
  })
})

describe('16.3 các dòng sai', () => {
  test('p2e: mở thư trước khi hỏi 204', async () => {
    const wipe = (code: string[]) => api(code, '/pitches/3', { method: 'DELETE' })
    expect((await wipe(q('p2e', 'spot').code)).error).toBeInstanceOf(SyntaxError)
    expect((await wipe(q('p2e', 'spot').fixedCode)).value).toBeNull()
  })
  test('p2f: về trang đăng nhập mà quên vứt thẻ', async () => {
    const go = async (code: string[]) => (await api([...SEND, ...code], '/expired')).seen
    expect(await go(q('p2f', 'spot').code)).toEqual(['đăng nhập'])
    expect(await go(q('p2f', 'spot').fixedCode)).toEqual(['vứt thẻ', 'đăng nhập'])
  })
  test('p2g, s6c: đánh rơi mã', async () => {
    for (const id of ['p2g', 's6c']) {
      expect((await api([...SEND, ...q(id, 'spot').code], '/taken')).error?.code).toBeUndefined()
      expect((await api([...SEND, ...q(id, 'spot').fixedCode], '/taken')).error?.code).toBe('SLOT_TAKEN')
    }
  })
  test('p2h: tự huỷ không phải mất mạng', async () => {
    const cut = async (code: string[]) => (await api(code, '/empty', { signal: AbortSignal.abort() })).error
    expect(await cut(q('p2h', 'spot').code)).toMatchObject({ code: 'OFFLINE' })
    expect((await cut(q('p2h', 'spot').fixedCode))?.name).toBe('AbortError')
    expect((await api(q('p2h', 'spot').fixedCode, dead)).error?.code).toBe('OFFLINE')
  })
})
