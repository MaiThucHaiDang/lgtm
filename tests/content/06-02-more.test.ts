import type { ComponentType } from 'react'
import { describe, expect, test, vi } from 'vitest'
import level from '../../src/content/worlds/w06/06-02'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
/** Chặn bão ở bấy nhiêu request để test dừng được. */
const STORM = 5
const names = (code: string[]) => code[0]!.match(/function (\w+)/)![1]!

/** Vẽ component trong đề, bấm nút duy nhất `times` lần, trả về những gì Console in ra. */
async function printed(code: string[], times: number, props = {}) {
  const log: string[] = []
  const p = await mount(h(run<ComponentType>(code, { console: { log: (...a: unknown[]) => void log.push(a.join(' ')) } }, names(code)), props))
  for (let i = 0; i < times; i++) await p.click(p.all('button')[0]!.textContent)
  return log
}

/**
 * Trang chỉ có effect trong đề: các state q, query, items… nằm quanh nó, có nút để đổi.
 * Mỗi câu trả lời là một mảng mới, tới sau 1 ms, và bị chặn ở STORM request để bão không chạy mãi.
 */
async function storm(lines: string[], vary: string[] = [], opts: { props?: Record<string, unknown> } = {}) {
  const asked: string[] = []
  const go = (what: string) => {
    asked.push(what)
    return new Promise<unknown[]>((r) => { if (asked.length < STORM) setTimeout(() => r([]), 1) })
  }
  const fetch = (url: string) => go(url).then((data) => ({ json: () => data }))
  const load = (x: unknown = '') => go(String(x))
  const doc = { title: '' }
  const scope = { fetch, load, loadItems: load, loadShops: () => go('shops'), loadCities: load, hoiGia: load, document: doc, ...opts.props }
  const state = ['q', 'query', 'items', 'shops', 'attempt', 'n', 'mon', 'tenMon', 'gia', 'unread', 'count', 'cities'].filter((s) => !lines.some((l) => l.includes(`[${s}, set`)))
  const code = [
    'function Page() {',
    ...state.map((s) => `const [${s}, set${s[0]!.toUpperCase()}${s.slice(1)}] = useState('');`),
    ...lines,
    `return <p>${vary.map((v) => `<button onClick={() => set${v[0]!.toUpperCase()}${v.slice(1)}(${v} + 'x')}>${v}</button>`).join('')}</p>;`, '}',
  ]
  const p = await mount(h(run<ComponentType>(code, scope, 'Page')))
  // Máy chậm thì bão cũng nổi chậm: chờ tới khi không có request mới trong 7 lượt liền.
  const settle = async () => {
    for (let still = 0, seen = asked.length; still < 7 && asked.length < STORM; still++) {
      await p.wait(3)
      if (asked.length !== seen) { seen = asked.length; still = -1 }
    }
  }
  await settle()
  return { asked, doc, click: async (v: string) => { await p.click(v); await settle() } }
}

describe('6.2 đếm vòng xoáy', () => {
  test.each([['06-02-p1a', 2, 3], ['06-02-p1b', 5, 1], ['06-02-p1g', 2, 3]] as const)('%s', async (id, times, n) => {
    const q = question(id, 'trace')
    expect((await printed(q.code!, times, { q: 'cap' })).length).toBe(n)
    expect(q.answer).toBe(String(n))
  })
  test('p1g canh [q] thì yên', async () => {
    const code = question('06-02-p1g', 'trace').code!.map((l) => l.replace('[opts]', '[q]'))
    expect((await printed(code, 2, { q: 'cap' })).length).toBe(1)
  })
  test('m4, s5b, p1h thứ tự vẽ rồi mới effect', async () => {
    for (const [id, times] of [['06-02-m4', 0], ['06-02-s5b', 0], ['06-02-p1h', 1]] as const) {
      const q = question(id, 'trace')
      expect((await printed(q.code!, times)).join(', ')).toBe(q.answer)
    }
  })
  test('p1c, s6a chỉ đếm thứ nằm trong mảng', async () => {
    const page = (code: string[], btn: string[]) => ['function P() {', ...code, `return <p>${btn.map((v) => `<button onClick={() => set${v[0]!.toUpperCase()}${v.slice(1)}(${v} + 'x')}>${v}</button>`).join('')}</p>`, '}']
    for (const [id, presses] of [['06-02-p1c', ['q', 'q', 'n', 'n', 'n']], ['06-02-s6a', ['mon', 'mon', 'mon']]] as const) {
      const q = question(id, 'trace')
      const log: string[] = []
      const p = await mount(h(run<ComponentType>(page(q.code!, [...new Set(presses)]), { console: { log: () => void log.push('x') } }, 'P')))
      for (const b of presses) await p.click(b)
      expect(String(log.length)).toBe(q.answer)
    }
  })
  test('p1d bão không dứt; thêm [] thì đúng một', async () => {
    const q = question('06-02-p1d', 'trace')
    expect((await storm(q.code!)).asked.length).toBe(STORM)
    expect((await storm([...q.code!.slice(0, -1), '}, []);'])).asked.length).toBe(1)
  })
  test('p1e, s6f [] thì không hỏi lại khi gõ', async () => {
    for (const id of ['06-02-p1e', '06-02-s6f']) {
      const r = await storm(question(id, 'trace').code!, ['q'])
      await r.click('q')
      expect(r.asked).toEqual(['/api/products?q='])
    }
  })
  test('p1f hai thứ trong mảng', async () => {
    const q = question('06-02-p1f', 'trace')
    const r = await storm(q.code!, ['query', 'attempt'])
    for (const b of ['query', 'attempt', 'attempt']) await r.click(b)
    expect(String(r.asked.length)).toBe(q.answer)
  })
})

describe('6.2 rèn tờ giấy dặn', () => {
  test('p2a đúng thì mỗi chữ một request; sai thì bão hoặc điếc', async () => {
    const go = async (tokens?: string[]) => {
      const r = await storm(fill('06-02-p2a', tokens), ['query', 'n'])
      const first = r.asked.length
      await r.click('query'); await r.click('n')
      return [first, r.asked.length]
    }
    expect(await go()).toEqual([1, 2])
    expect(await go(['query', '[]'])).toEqual([1, 1])
    expect((await go(['query', '[items]']))[0]).toBe(STORM)
  })
  test('p2b một lần; canh shops là xoáy', async () => {
    expect((await storm(fill('06-02-p2b'))).asked.length).toBe(1)
    expect((await storm(fill('06-02-p2b', ['setShops', '[shops]']))).asked.length).toBe(STORM)
  })
  test('p2c, s6b tên tab', async () => {
    for (const [id, v] of [['06-02-p2c', 'count'], ['06-02-s6b', 'unread']] as const) {
      const r = await storm(fill(id), [v])
      const before = r.doc.title
      await r.click(v)
      expect(r.doc.title).toBe(id === '06-02-p2c' ? 'Giỏ: x' : 'x thư')
      expect(before).not.toBe(r.doc.title)
    }
  })
  test('p2d, s5d', async () => {
    const r = await storm(fill('06-02-p2d'), ['query', 'attempt', 'n'])
    for (const b of ['query', 'attempt', 'n']) await r.click(b)
    expect(r.asked.length).toBe(3)
    const s = await storm(fill('06-02-s5d'), ['q'])
    await s.click('q')
    expect(s.asked).toEqual(['', 'x'])
  })
  test('p2e id đổi thì tải món mới', async () => {
    const asked: unknown[] = []
    const code = [...fill('06-02-p2e'), '  return <p>{item}</p>;', '}']
    const load = (id: string) => { asked.push(id); return Promise.resolve(`món ${id}`) }
    const Detail = run<ComponentType<{ id: string }>>(code, { load }, 'Detail')
    const p = await mount(h(Detail, { id: 'cap' }))
    await p.draw(h(Detail, { id: 'hoodie' }))
    await p.wait(1)
    expect(p.text()).toBe('món hoodie')
    expect(asked).toEqual(['cap', 'hoodie'])
  })
  test('p2f cất giỏ mỗi lần đổi', async () => {
    const kept: string[] = []
    const code = ['function P() {', 'const [cart, setCart] = useState([]);', ...fill('06-02-p2f'), "return <button onClick={() => setCart([...cart, 'a'])}>+</button>;", '}']
    const p = await mount(h(run<ComponentType>(code, { localStorage: { setItem: (_: string, v: string) => void kept.push(v) } }, 'P')))
    await p.click('+')
    expect(kept).toEqual(['[]', '["a"]'])
  })
  test('p2g hai effect, hai lịch', async () => {
    const r = await storm(fill('06-02-p2g'), ['q'])
    await r.click('q')
    expect(r.asked).toEqual(['shops', '', 'x'])
  })
  test('p2h canh chữ thì yên, canh hộp thì tải hoài', async () => {
    const go = async (tokens?: string[]) => {
      const load = vi.fn(async () => [])
      const List = run<ComponentType<{ filter: { size: string } }>>([...fill('06-02-p2h', tokens), '  return null;', '}'], { load, setItems: () => {} }, 'List')
      const p = await mount(h(List, { filter: { size: 'M' } }))
      await p.draw(h(List, { filter: { size: 'M' } }))
      const same = load.mock.calls.length
      await p.draw(h(List, { filter: { size: 'L' } }))
      return [same, load.mock.calls.length]
    }
    expect(await go()).toEqual([1, 2])
    expect(await go(['filter.size', 'filter'])).toEqual([2, 3])
  })
})

describe('6.2 tìm chỗ xoáy', () => {
  test.each(['06-02-m7', '06-02-p3a', '06-02-p3e', '06-02-s5e'])('%s xoáy; bản sửa thì dứt', async (id) => {
    const q = question(id, 'spot')
    const [bad, good] = [await storm(q.code), await storm(q.fixedCode)]
    expect(bad.asked.length).toBe(STORM)
    expect(good.asked.length).toBeLessThanOrEqual(2)
  })
  test('p3b, p3c bỏ sót q', async () => {
    for (const id of ['06-02-p3b', '06-02-p3c']) {
      const q = question(id, 'spot')
      for (const [code, n] of [[q.code, 1], [q.fixedCode, 2]] as const) {
        const r = await storm([...code], ['q'])
        await r.click('q')
        expect(r.asked.length).toBe(n)
      }
    }
  })
  test('p3d, s6c gọi mạng ngay trong thân hàm', async () => {
    for (const [id, name] of [['06-02-p3d', 'Shop'], ['06-02-s6c', 'Tin']] as const) {
      const q = question(id, 'spot')
      for (const [code, many] of [[q.code, true], [q.fixedCode, false]] as const) {
        let n = 0
        const load = () => new Promise((r) => { if (++n < STORM) setTimeout(() => r([]), 1) })
        const p = await mount(h(run<ComponentType>([...code], { loadItems: load, loadTin: load, List: () => null }, name)))
        for (let i = 0; i < 7; i++) await p.wait(3)
        expect(n).toBe(many ? STORM : 1)
      }
    }
  })
  test('p3g không mảng thì xoáy, s6d có [] thì một lần', async () => {
    expect((await storm([question('06-02-p3g', 'oral').line])).asked.length).toBe(STORM)
    const r = await storm([question('06-02-s6d', 'oral').line], ['n'])
    await r.click('n')
    expect(r.asked.length).toBe(1)
  })
})
