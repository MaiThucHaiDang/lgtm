import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w05/05-02'
import { finder } from './react-that'
import { quietExpress, runCode } from './helpers'

const { question, fill } = finder(level)
type Mode = 'normal' | 'empty' | 'error' | 'hang' | 'html' | 'slow'
let mode: Mode = 'normal'
let base = ''
let close = () => {}
beforeAll(async () => {
  const app = quietExpress()
  app.get(['/shirts', '/menu', '/note'], (_q, r) => {
    if (mode === 'error') r.status(500).json({ error: 'hỏng' })
    else if (mode === 'html') r.send('<!doctype html><p>xin chào</p>')
    else if (mode === 'slow') setTimeout(() => r.json(['đỏ', 'xanh', 'vàng']), 60)
    else if (mode !== 'hang') r.json(mode === 'empty' ? [] : ['đỏ', 'xanh', 'vàng'])
  })
  app.use((_q, r) => void r.status(404).json({ error: 'không có' }))
  const s = app.listen(0, '127.0.0.1')
  await new Promise((r) => s.once('listening', r))
  base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
  close = () => { s.closeAllConnections(); s.close() }
})
afterAll(() => close())

const SPEED = 20
const real = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms) })
/** Chạy code của đề, rồi nhìn trang sau `seconds` giây của đồng hồ chạy nhanh. */
async function see(code: string[], how: Mode, seconds = 7, more = '') {
  mode = how
  const said: string[] = []
  const printed: string[] = []
  let drawn: unknown
  let threw = ''
  const say = (x: string) => void said.push(x)
  const vars: Record<string, unknown> = {
    say, show: (x: unknown[]) => { drawn = x; say(`vẽ ${x.length}`) },
    fetch: (p: string, init?: RequestInit) => fetch(base + p, init),
    // Chỉ đổi tốc độ đồng hồ, còn lại là AbortSignal thật.
    AbortSignal: { timeout: (ms: number) => AbortSignal.timeout(Math.ceil(ms / SPEED)) },
    console: { log: (x: unknown) => void printed.push(String((x as Error)?.message ?? x)) },
  }
  const getShirts = async () => {
    const res = await fetch(`${base}/shirts`, { signal: AbortSignal.timeout(200) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json()
  }
  void runCode([...code, more], { ...vars, getShirts, getMenu: getShirts }).catch((e: Error) => { threw = e.message })
  await real((seconds * 1000) / SPEED)
  return { page: said.at(-1) ?? 'trang trắng', said, printed, drawn, threw }
}

describe('5.2 thiếu mảnh khiên nào', () => {
  test('p1a 500 không kiểm; p1c quên mở hộp', async () => {
    expect((await see(question('05-02-p1a', 'parry').code!, 'error')).page).toBe('undefined áo')
    expect((await see(question('05-02-p1c', 'parry').code!, 'normal')).page).toBe('undefined áo')
    expect((await see(question('05-02-s6a', 'parry').code!, 'error')).page).toBe('undefined món')
  })
  test('p1b, p1f: không đồng hồ hoặc đồng hồ giả thì chờ mãi', async () => {
    expect((await see(question('05-02-p1b', 'parry').code!, 'hang', 21)).page).toBe('Đang tải…')
    const f = await see(question('05-02-p1f', 'parry').code!, 'hang', 21)
    expect([f.page, f.threw]).toEqual(['trang trắng', ''])
  })
  test('p1d: có lỗi mà khách không thấy gì', async () => {
    const w = await see(question('05-02-p1d', 'parry').code!, 'error')
    expect([w.page, w.printed]).toEqual(['trang trắng', ['lỗi']])
  })
  test('p1e: thư 404 đem ra map', async () => {
    const w = await see(["const res = await fetch('/nope');", 'const list = await res.json();', 'list.map((x) => x);'], 'normal')
    expect(w.threw).toBe('list.map is not a function')
  })
  test('p1g, s6f: [object Response]', async () => {
    expect((await see(question('05-02-s6f', 'parry').code!, 'normal')).page).toBe('[object Response]')
  })
  test('p1h: mất mạng, không có catch', async () => {
    const code = question('05-02-p1h', 'parry').code!.map((l) => l.replace("fetch('/shirts'", "lost('/shirts'"))
    const w = await see(['const lost = (_p, init) => fetch(":1/", init);', ...code], 'normal')
    expect(w.page).toBe('Đang tải…')
    expect(w.threw).not.toBe('')
  })
})

describe('5.2 mảnh khiên giả', () => {
  const page = async (code: string[], how: Mode, more = '') => (await see(code, how, 7, more)).page
  test.each([
    ['05-02-p2a', 'hang', 'await load();', 'trang trắng'],
    ['05-02-p2b', 'normal', '', 'Không tải được'],
    ['05-02-p2c', 'error', 'await load();', 'undefined áo'],
    ['05-02-p2d', 'error', 'await load();', 'undefined áo'],
    ['05-02-p2e', 'error', 'await load();', 'Đang tải…'],
    ['05-02-p2g', 'slow', '', 'Không tải được'],
    ['05-02-p2h', 'error', '', ''],
    ['05-02-s5d', 'normal', '', 'undefined áo'],
    ['05-02-s6b', 'hang', '', 'Đang tải…'],
    ['05-02-s6e', 'error', '', 'trang trắng'],
  ] as const)('%s bản sai', async (id, how, more, bad) => {
    expect(await page(question(id, 'spot').code, how, more)).toBe(bad)
  })
  test('bản sửa', async () => {
    const fixed = (id: string) => question(id, 'spot').fixedCode
    const a = await see(fixed('05-02-p2a'), 'hang', 7, 'await load();')
    expect(a.threw).toContain('timeout')
    expect(await page(fixed('05-02-p2b'), 'normal')).toBe('vẽ 3')
    expect(await page(fixed('05-02-p2b'), 'error')).toBe('Không tải được')
    for (const id of ['05-02-p2c', '05-02-p2d']) {
      const w = await see(fixed(id), 'error', 7, 'await load();')
      expect([w.page, w.threw]).toEqual(['trang trắng', 'lỗi'])
      expect(await page(fixed(id), 'normal', 'await load();')).toBe('3 áo')
    }
    expect(await page(fixed('05-02-p2e'), 'error', 'await load();')).toBe('Không tải được')
    expect(await page(fixed('05-02-p2g'), 'slow')).toBe('vẽ 3')
    expect(await page(fixed('05-02-p2h'), 'error')).toBe('Không tải được')
    expect(await page(fixed('05-02-s5d'), 'normal')).toBe('3 áo')
    expect((await see(fixed('05-02-s6b'), 'hang')).threw).toContain('timeout')
    expect(await page(fixed('05-02-s6e'), 'error')).toBe('Không tải được')
  })
  test('p2f mở hộp hai lần', async () => {
    const q = question('05-02-p2f', 'spot')
    expect((await see(q.code, 'normal')).threw).toContain('Body is unusable')
    expect((await see(q.fixedCode, 'normal')).drawn).toHaveLength(3)
  })
  test('m7 báo muộn', async () => {
    const q = question('05-02-m7', 'spot')
    expect((await see(q.code, 'slow', 0.6, 'await load();')).page).toBe('trang trắng')
    expect((await see(q.fixedCode, 'slow', 0.6, 'await load();')).page).toBe('Đang tải…')
    await real(80)
  })
})

describe('5.2 server giở trò', () => {
  test.each([
    ['05-02-p3a', 'error', 7], ['05-02-p3b', 'error', 7], ['05-02-p3c', 'hang', 20], ['05-02-p3d', 'hang', 7],
    ['05-02-p3e', 'empty', 7], ['05-02-p3f', 'html', 7], ['05-02-s6c', 'normal', 7],
  ] as const)('%s', async (id, how, seconds) => {
    const q = question(id, 'trace')
    expect((await see(q.code!, how, seconds)).page).toBe(q.answer)
  })
  test('p3d: giây thứ 3 vẫn Đang tải…', async () => {
    expect((await see(question('05-02-p3d', 'trace').code!, 'hang', 3)).page).toBe('Đang tải…')
  })
  test.each(['05-02-m5', '05-02-p3g', '05-02-s5c'])('%s in ra', async (id) => {
    const q = question(id, 'trace')
    expect((await see(q.code!, 'normal')).printed.join(', ')).toBe(q.answer)
  })
})

describe('5.2 rèn và chọn', () => {
  test('m3, s6d, s5b', async () => {
    expect((await see(fill('05-02-m3'), 'error')).threw).toBe('thư hỏng')
    expect((await see(fill('05-02-m3'), 'normal')).threw).toBe('')
    expect((await see([...fill('05-02-s6d'), 'show(list);'], 'normal')).page).toBe('vẽ 3')
    expect((await see([...fill('05-02-s6d'), 'show(list);'], 'error')).threw).toBe('lỗi')
    expect((await see(fill('05-02-s5b'), 'hang')).threw).toContain('timeout')
    expect((await see(fill('05-02-s5b', ['timeout', '5000']), 'hang')).threw).toBe('')
  })
  test('m1, m2, m8: có số là fetch im lặng, mất mạng mới ném', async () => {
    const app = quietExpress()
    app.get('/:n', (q, r) => void r.status(Number(q.params.n)).json({}))
    const s = app.listen(0, '127.0.0.1')
    await new Promise((r) => s.once('listening', r))
    const at = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
    const oks = await Promise.all([200, 201, 299, 404, 500].map(async (n) => (await fetch(`${at}/${n}`)).ok))
    expect(oks).toEqual([true, true, true, false, false])
    s.closeAllConnections()
    await new Promise((r) => { s.close(r) })
    await expect(fetch(`${at}/200`)).rejects.toThrow('fetch failed')
  })
})
