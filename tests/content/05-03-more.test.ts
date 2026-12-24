import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w05/05-03'
import { finder } from './react-that'
import { quietExpress, runCode } from './helpers'

const { question, fill } = finder(level)
type Mode = 'two' | 'empty' | 'error' | 'slow'
let script: Mode[] = []
let base = ''
let close = () => {}
beforeAll(async () => {
  const app = quietExpress()
  app.get('/list', (_q, r) => {
    const mode = script.length > 1 ? script.shift()! : script[0]
    if (mode === 'error') r.status(500).json({ error: 'hỏng' })
    else if (mode === 'slow') setTimeout(() => r.json(['Vani', 'Dâu']), 60)
    else r.json(mode === 'empty' ? [] : ['Vani', 'Dâu'])
  })
  const s = app.listen(0, '127.0.0.1')
  await new Promise((r) => s.once('listening', r))
  base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
  close = () => { s.closeAllConnections(); s.close() }
})
afterAll(() => close())

interface S { loading: boolean; error: string | null; list: string[] }
const get = async () => {
  const res = await fetch(`${base}/list`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as string[]
}
const face = (s: S) => (s.loading ? 'Đang tải…' : s.error ? 'Hỏng rồi' : s.list.length === 0 ? 'Chưa có kem' : 'Kem đây')
/** Chạy code của đề với server đáp lần lượt theo kịch bản. */
async function go<T = unknown>(code: string[], modes: Mode[], returns = 'undefined') {
  script = [...modes]
  const printed: string[] = []
  const s: S = { loading: false, error: null, list: [] }
  const said: string[] = []
  const reloads: number[] = []
  const vars: Record<string, unknown> = {
    s, console: { log: (x: unknown) => void printed.push(String(x)) },
    paint: () => void printed.push(face(s)), say: (x: string) => void said.push(x),
    draw: (l: string[]) => { const t = l.join(', '); said.push(t); return t },
    getFlavors: get, getTickets: get, face,
    retry: { hidden: false, onclick: null, textContent: '' }, add: { onclick: null },
    location: { reload: () => void reloads.push(1) }, load: () => 'tải',
  }
  const own = new Set(code.flatMap((l) => l.match(/^(?:async )?(?:function|const|let) (\w+)/)?.[1] ?? []))
  const got = (await runCode(code, Object.fromEntries(Object.entries(vars).filter(([k]) => !own.has(k))), returns)) as T
  return { got, printed, said, s, reloads }
}
const STATES: Record<string, S> = {
  load: { loading: true, error: null, list: [] }, none: { loading: false, error: null, list: [] },
  fail: { loading: false, error: 'hỏng', list: [] }, done: { loading: false, error: null, list: ['Vani'] },
}
const faces = async (code: string[]) => Promise.all(Object.values(STATES).map(async (st) => (await go<unknown>(code, ['two'], `face(${JSON.stringify(st)})`)).got))

describe('5.3 hàm chọn mặt', () => {
  test('m6, s5c, p3f, s6d', async () => {
    const right = ['Đang tải…', 'Chưa có kem', 'Hỏng rồi', 'Kem đây']
    for (const code of [question('05-03-m6', 'trace').code!, question('05-03-s5c', 'trace').code!, fill('05-03-p3f')]) expect(await faces(code)).toEqual(right)
    expect(question('05-03-m6', 'trace').answer).toBe(right[1])
    expect(question('05-03-s5c', 'trace').answer).toBe(right[2])
    expect(await faces(['function face(s) {', ...fill('05-03-s6d'), '}'])).toEqual(['Đang tải…', '', 'Hỏng rồi', 'Vani'])
    // Hỏi thẳng cái rổ thì luôn «có».
    expect((await faces(fill('05-03-p3f', ['list', 'error', 'length'])))[1]).toBe('Đang tải…')
  })
  test.each([
    ['05-03-m7', 1, '', 'Chưa có kem'],
    ['05-03-p2a', 0, 'Chưa có kem', 'Đang tải…'],
    ['05-03-p2e', 1, '', 'Chưa có'],
    ['05-03-p2h', 1, 'Hỏng, Thử lại', 'Chưa có kem'],
  ] as const)('%s', async (id, i, bad, good) => {
    const q = question(id, 'spot')
    expect([(await faces(q.code))[i], (await faces(q.fixedCode))[i]]).toEqual([bad, good])
  })
  test('pha 1: mặt đúng cho từng trạng thái', () => {
    const short: Record<string, string> = { 'Đang tải…': 'Đang tải…', 'Chưa có kem': 'Chưa có vị kem nào', 'Hỏng rồi': 'Hỏng rồi, có nút Thử lại', 'Kem đây': 'Danh sách vị kem' }
    const want: Record<string, S> = {
      '05-03-p1a': STATES.load!, '05-03-p1b': STATES.none!, '05-03-p1c': STATES.fail!, '05-03-p1d': STATES.done!,
      '05-03-p1e': STATES.fail!, '05-03-p1f': STATES.load!, '05-03-p1g': STATES.none!, '05-03-p1h': STATES.fail!,
    }
    for (const [id, s] of Object.entries(want)) expect([id, question(id, 'parry').answer]).toEqual([id, short[face(s)]])
  })
})

describe('5.3 hàm tải', () => {
  test('p2b, s6b: 500 bị đổi thành trống', async () => {
    for (const [id, call] of [['05-03-p2b', 'load'], ['05-03-s6b', 'loadTickets']] as const) {
      const q = question(id, 'spot')
      const see = async (code: string[]) => (await go([...code, `await ${call}();`, 'paint();'], ['error'])).printed
      expect([await see(q.code), await see(q.fixedCode)]).toEqual([['Chưa có kem'], ['Hỏng rồi']])
    }
  })
  test('p2c, s6e: lỗi thì loading không tắt', async () => {
    const q = question('05-03-p2c', 'spot')
    const see = async (code: string[]) => (await go([...code, 'await load();', 'paint();'], ['error'])).printed
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([['Đang tải…'], ['Hỏng rồi']])
    const e = question('05-03-s6e', 'spot')
    expect([(await go(e.code, ['error'])).printed, (await go(e.fixedCode, ['error'])).printed]).toEqual([['Đang tải…'], ['Hỏng rồi']])
  })
  test('p2g nút bị giấu', async () => {
    const q = question('05-03-p2g', 'spot')
    const see = async (code: string[]) => (await go(code, ['error'], '(await load(), retry.hidden)')).got
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([true, false])
  })
  test('p2d, s5d: Thử lại bằng cách tải lại cả trang', async () => {
    for (const id of ['05-03-p2d', '05-03-s5d']) {
      const q = question(id, 'spot')
      const see = async (code: string[]) => (await go(code, ['two'], 'retry.onclick()')).reloads.length
      expect([await see(q.code), await see(q.fixedCode)]).toEqual([1, 0])
    }
  })
  test('p2f, m3, s5b: load khác load()', async () => {
    const q = question('05-03-p2f', 'spot')
    const see = async (code: string[]) => (await go<[number, string]>(['let runs = 0;', 'async function load() { runs += 1; }', ...code], ['two'], '[runs, typeof retry.onclick]')).got
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([[2, 'object'], [1, 'function']])
    expect((await go(fill('05-03-m3'), ['two'], 'retry.onclick()')).got).toBe('tải')
    expect((await go(fill('05-03-s5b'), ['two'], '[retry.hidden, retry.onclick()]')).got).toEqual([false, 'tải'])
  })
})

describe('5.3 in ra gì', () => {
  test('p3a, s6c', async () => {
    const a = question('05-03-p3a', 'trace')
    expect((await go([...a.code!, 'await load();'], ['empty'])).printed.join(', ')).toBe(a.answer)
    const c = question('05-03-s6c', 'trace')
    expect((await go(c.code!, ['error'])).printed.join(', ')).toBe(c.answer)
  })
  test('p3b hỏng rồi lành', async () => {
    const q = question('05-03-p3b', 'trace')
    const short: Record<string, string> = { 'Đang tải…': 'Tải', 'Hỏng rồi': 'Hỏng', 'Chưa có kem': 'Trống', 'Kem đây': 'Kem' }
    expect((await go(q.code!, ['error', 'two'])).printed.map((x) => short[x]).join(', ')).toBe(q.answer)
  })
  test.each([['05-03-p3c', ['error', 'two']], ['05-03-p3d', ['error']], ['05-03-p3e', ['slow']]] as Array<[string, Mode[]]>)('%s', async (id, modes) => {
    const q = question(id, 'trace')
    expect((await go(q.code!, modes)).printed.join(', ')).toBe(q.answer)
  })
  test('p3g dùng chung cho Thử lại', async () => {
    const w = await go([...fill('05-03-p3g'), 'await load();', 'await load();'], ['error', 'two'])
    expect(w.printed).toEqual(['Đang tải…', 'Hỏng rồi', 'Đang tải…', 'Kem đây'])
    const bad = await go([...fill('05-03-p3g', ['true', '[]', 'false']), 'await load();'], ['two'])
    expect(bad.printed.at(-1)).toBe('Hỏng rồi')
  })
})
