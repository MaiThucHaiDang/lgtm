import type { ComponentType } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w06/06-06'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
const wrap = (lines: string[]) => (lines[0]!.startsWith('useEffect') ? lines : ['useEffect(() => {', ...lines, '}, [q]);'])

/** Đề không viết catch thì lỗi huỷ chỉ in ra Console; đánh dấu là đã nghe để test không dừng. */
function calm<T>(p: Promise<T>): Promise<T> {
  const then = p.then.bind(p)
  void then(undefined, () => {})
  // oxlint-disable-next-line unicorn/no-thenable
  p.then = ((a: never, b: never) => calm(then(a, b))) as typeof p.then
  return p
}
/** Trang tìm kiếm quanh effect trong đề. Mỗi chữ có giờ về riêng (ms); request nghe theo signal như fetch thật. */
async function search(lines: string[], delay: Record<string, number>, opts: { first?: string; status?: number; bad?: string } = {}) {
  const net: Record<string, string> = {}
  const go = (key: string, signal?: AbortSignal) => calm(new Promise<string>((ok, no) => {
    if (signal !== undefined && !(signal instanceof AbortSignal)) throw new TypeError('signal is not of type AbortSignal')
    net[key] = 'chờ'
    const stop = () => { net[key] = 'canceled'; no(new DOMException('huỷ', 'AbortError')) }
    if (signal?.aborted) return stop()
    const t = setTimeout(() => {
      if (key === opts.bad) { net[key] = 'hỏng'; return no(new TypeError('Failed to fetch')) }
      net[key] = String(opts.status ?? 200); ok(`món ${key}`)
    }, delay[key] ?? 1)
    signal?.addEventListener('abort', () => { if (net[key] === 'chờ') { clearTimeout(t); stop() } })
  }))
  const fetch = (url: string, o: { signal?: AbortSignal } = {}) => {
    if ('signal' in o && !(o.signal instanceof AbortSignal)) return Promise.reject(new TypeError('signal is not of type AbortSignal'))
    return go(url.replace(/.*=/, ''), o.signal).then((d) => ({ ok: !opts.status, status: opts.status ?? 200, json: () => d }))
  }
  const code = ['function Page({ q }) {', "const url = q; const [items, setItems] = useState('');", "const [error, setError] = useState('');", 'const [loading, setLoading] = useState(false);', 'const show = (r) => setItems(r.json());',
    ...lines, "return <p>{items}|{error}|{loading ? 'chờ' : ''}</p>;", '}']
  const Page = run<ComponentType<{ q: string }>>(code, { fetch, load: go, baoLoiThat: (e: Error) => { if (e.name !== 'AbortError') throw e } }, 'Page')
  const p = await mount(h(Page, { q: opts.first ?? 's' }))
  /** Chờ tới khi trang hiện đúng chữ (máy chậm thì chờ lâu hơn), rồi chờ thêm chút xem có ai đè lên không. */
  const until = async (want: string) => {
    for (let i = 0; i < 200 && !p.text().startsWith(want); i++) await p.wait(5)
    expect(p.text().startsWith(want) ? want : p.text()).toBe(want)
  }
  return { net, p, until, text: () => p.text(), type: async (q: string) => p.draw(h(Page, { q })), wait: p.wait }
}
/** Component nằm quanh effect chỉ in chữ; trả về Console. */
function printer(lines: string[]) {
  const log: string[] = []
  const fake = { log: (...a: unknown[]) => void log.push(a.join(' ')) }
  const P = run<ComponentType<{ q?: string; mon?: string }>>(['function P({ q, mon }) {', ...lines, 'return null;', '}'], { console: fake }, 'P')
  return { log, P }
}

describe('6.6 ai về sau cùng', () => {
  test('p1a, m1, s6a không cleanup: câu cũ đè', async () => {
    for (const [id, a, b] of [['06-06-p1a', 's', 'sc'], ['06-06-s6a', 'a', 'ab']] as const) {
      const r = await search(question(id, 'trace').code!, { [a]: 600, [b]: 15 }, { first: a })
      await r.type(b)
      await r.until(`món ${b}|`)
      await r.until(`món ${a}|`)
    }
  })
  test('p1b huỷ câu cũ', async () => {
    const r = await search(question('06-06-p1b', 'trace').code!, { s: 60, sc: 15 })
    await r.type('sc'); await r.wait(80)
    expect(r.net).toEqual({ s: 'canceled', sc: '200' })
    expect(r.text()).toContain('món sc|')
  })
  test('p1c, p2c cờ old: request vẫn xong, câu cũ bị bỏ', async () => {
    for (const code of [question('06-06-p1c', 'trace').code!, fill('06-06-p2c')]) {
      const r = await search(code, { s: 60, sc: 15 })
      await r.type('sc'); await r.wait(80)
      expect(r.net).toEqual({ s: '200', sc: '200' })
      expect(r.text()).toContain('món sc|')
    }
  })
  test('m5, s5d, p1d thứ tự dọn rồi mới chạy', async () => {
    for (const [id, a, b, leave] of [['06-06-m5', 'a', 'b', false], ['06-06-s5d', 'đào', 'sen', false], ['06-06-p1d', 'a', 'b', true]] as const) {
      const q = question(id, 'trace')
      const { log, P } = printer(q.code!)
      const p = await mount(h(P, { q: a, mon: a }))
      await p.draw(h(P, { q: b, mon: b }))
      if (leave) await p.unmount()
      expect(log.join(', ')).toBe(q.answer)
    }
  })
  test('p1e, s6b, m4 StrictMode: chạy, dọn, chạy lại', async () => {
    const q = question('06-06-p1e', 'trace')
    const one = printer(q.code!)
    await mount(h(one.P), { strict: true })
    expect(one.log.join(', ')).toBe(q.answer)
    const plain = printer(q.code!)
    await mount(h(plain.P))
    expect(plain.log).toEqual(['hỏi'])
    const two = printer(question('06-06-s6b', 'trace').code!)
    await mount(h(two.P), { strict: true })
    expect(String(two.log.length)).toBe(question('06-06-s6b', 'trace').answer)
  })
  test('p1f, p2d, s6c đồng hồ', async () => {
    let alive = 0
    const scope = { setInterval: () => ++alive, clearInterval: (t: unknown) => { if (typeof t === 'number') alive-- }, tick: () => {}, nhay: () => {}, console: { log() {} } }
    const twice = async (lines: string[]) => {
      alive = 0
      const P = run<ComponentType>(['function P() {', ...lines, 'return null;', '}'], scope, 'P')
      const p = await mount(h(P)); await p.unmount(); await mount(h(P))
      return alive
    }
    expect(await twice(question('06-06-p1f', 'trace').code!)).toBe(2)
    expect(await twice(fill('06-06-p2d'))).toBe(1)
    expect(await twice(['useEffect(() => {', ...fill('06-06-s6c'), '}, []);'])).toBe(1)
  })
  test('p1g ba phím', async () => {
    const r = await search(question('06-06-p1g', 'trace').code!, { s: 30, sc: 30, sca: 30 })
    await r.type('sc'); await r.type('sca'); await r.wait(50)
    expect(r.net).toEqual({ s: 'canceled', sc: 'canceled', sca: '200' })
  })
  test('p1h mạng nhanh che lỗi', async () => {
    const r = await search(question('06-06-p1h', 'trace').code!, { s: 1, sc: 1 })
    await r.wait(10); await r.type('sc'); await r.wait(10)
    expect(r.text()).toContain('món sc|')
  })
})

describe('6.6 rèn', () => {
  test('p2a, p2h, s5b huỷ thật', async () => {
    for (const code of [fill('06-06-p2a'), fill('06-06-p2h'), wrap(fill('06-06-s5b'))]) {
      const r = await search(code, { s: 60, sc: 15 })
      await r.type('sc'); await r.wait(80)
      expect(r.net).toEqual({ s: 'canceled', sc: '200' })
      expect(r.text()).toContain('món sc|')
    }
  })
  test('fetch thật từ chối signal: c', async () => {
    await expect(fetch('data:,x', { signal: new AbortController() as unknown as AbortSignal })).rejects.toThrow(TypeError)
    const c = new AbortController(); c.abort()
    await expect(fetch('data:,x', { signal: c.signal })).rejects.toMatchObject({ name: 'AbortError' })
  })
  test('p2b, m7 huỷ thì im, hỏng thì báo, hỏi mới thì xoá', async () => {
    const body = (mid: string[]) => ['useEffect(() => {', 'const c = new AbortController();', ...mid, 'return () => c.abort();', '}, [q]);']
    const r = await search(body(fill('06-06-p2b')), { s: 5, sc: 5, x: 5 }, { bad: 'x' })
    await r.type('sc'); await r.until('món sc||')
    await r.type('x'); await r.until('món sc|Không tải được|')
    await r.type('sc'); await r.until('món sc||')
    await r.wait(15)
    expect(r.text()).toBe('món sc||')
    const wrong = await search(body(fill('06-06-p2b', ["''", 'c.abort()', "'Không tải được'"])), { s: 5, sc: 5 })
    await wrong.type('sc'); await wrong.until('món sc|Không tải được|')
    const m7 = await search(body(['load(q, c.signal).then(setItems)', ...fill('06-06-m7')]), { s: 5, sc: 5, x: 5 }, { bad: 'x' })
    await m7.type('sc'); await m7.until('món sc||')
    await m7.type('x'); await m7.until('món sc|Lỗi tải|')
  })
  test('p2e rời đúng phòng cũ', async () => {
    const said: string[] = []
    const chat = { join: (r: string) => said.push(`vào ${r}`), leave: (r: string) => said.push(`ra ${r}`) }
    const P = run<ComponentType<{ id: string }>>(['function P({ id }) {', ...fill('06-06-p2e'), 'return null;', '}'], { chat }, 'P')
    const p = await mount(h(P, { id: '1' })); await p.draw(h(P, { id: '2' }))
    expect(said).toEqual(['vào 1', 'ra 1', 'vào 2'])
  })
  test('p2f gỡ đúng hàm đã gắn', async () => {
    const left = async (tokens?: string[]) => {
      const heard = new Set<unknown>()
      const window = { addEventListener: (_: string, f: unknown) => heard.add(f), removeEventListener: (_: string, f: unknown) => heard.delete(f) }
      const P = run<ComponentType>(['function P() {', 'const [, setOff] = useState(false);', ...fill('06-06-p2f', tokens), 'return null;', '}'], { window }, 'P')
      const p = await mount(h(P)); await p.unmount()
      return heard.size
    }
    expect(await left()).toBe(0)
    expect(await left(['addEventListener', 'removeEventListener', '() => setOff(true)'])).toBe(1)
  })
  test('p2g 500 thì báo, lỗi tên Error', async () => {
    const code = (t?: string[]) => ['useEffect(() => {', 'const c = new AbortController();', 'fetch(q, { signal: c.signal })', ...fill('06-06-p2g', t), 'return () => c.abort();', '}, [q]);']
    const r = await search(code(), { s: 5, sc: 5 }, { status: 500 })
    await r.type('sc'); await r.until('|500|')
    const hide = await search(code(['!r.ok', "e.name === 'Error'"]), { s: 5 }, { status: 500 })
    await hide.wait(15)
    expect(hide.text()).toBe('||')
  })
})

describe('6.6 tìm dòng sai', () => {
  test('m6 huỷ quá sớm', async () => {
    const q = question('06-06-m6', 'spot')
    for (const [code, net] of [[q.code, 'canceled'], [q.fixedCode, '200']] as const) {
      const r = await search([...code], { s: 5 }); await r.wait(15)
      expect(r.net.s).toBe(net)
    }
  })
  test('p3a, s5f huỷ bị báo lỗi', async () => {
    for (const [id, msg] of [['06-06-p3a', 'Lỗi tải'], ['06-06-s5f', 'Hết hàng']] as const) {
      const q = question(id, 'spot')
      for (const [code, shown] of [[q.code, true], [q.fixedCode, false]] as const) {
        const r = await search(wrap(id === '06-06-s5f' ? ['const c = new AbortController();', ...code] : [...code]), { s: 20, sc: 5 })
        await r.type('sc'); await r.wait(30)
        expect(r.text().includes(msg)).toBe(shown)
      }
    }
  })
  test('p3b, s6d không đưa signal', async () => {
    for (const id of ['06-06-p3b', '06-06-s6d']) {
      const q = question(id, 'spot')
      for (const [code, net, shown] of [[q.code, '200', 's'], [q.fixedCode, 'canceled', 'sc']] as const) {
        const r = await search(wrap([...code]), { s: 40, sc: 5 })
        await r.type('sc'); await r.wait(60)
        expect(r.net.s).toBe(net)
        expect(r.text()).toContain(`món ${shown}|`)
      }
    }
  })
  test('p3c, s6f finally của câu cũ tắt đèn của câu mới', async () => {
    const q = question('06-06-p3c', 'spot')
    for (const [code, waiting] of [[q.code, false], [q.fixedCode, true]] as const) {
      const r = await search([...code], { s: 20, sc: 40 })
      await r.type('sc'); await r.wait(5)
      expect(r.text().endsWith('chờ')).toBe(waiting)
      await r.wait(60)
      expect(r.text()).toBe('món sc||')
    }
  })
  test('p3d một bộ đàm cho cả đời', async () => {
    const q = question('06-06-p3d', 'spot')
    for (const [code, last] of [[q.code, 'món a'], [q.fixedCode, 'món b']] as const) {
      const load = (k: string, s: AbortSignal) => (s.aborted ? Promise.reject(new DOMException('', 'AbortError')) : Promise.resolve([`món ${k}`]))
      const Shop = run<ComponentType<{ q: string }>>([...code], { load, boQuaHuy: () => {} }, 'Shop')
      const p = await mount(h(Shop, { q: 'a' })); await p.wait(2)
      expect(p.text()).toBe('món a')
      await p.draw(h(Shop, { q: 'b' })); await p.wait(2)
      expect(p.text()).toBe(last)
    }
  })
})
