import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildSync } from 'esbuild'
import { memo, useState, type ComponentType, type ReactNode } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w07/07-04'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
type Any = ComponentType<Record<string, unknown>>
const comp = (code: string[], name: string, scope: Record<string, unknown> = {}) => run<Any>(code, { memo, ...scope }, name)
const NUM = question('07-04-p1b', 'trace').code!.slice(0, 6)
const items = [{ id: 1, name: 'Áo', price: 5 }, { id: 2, name: 'Cap', price: 7 }]

/** Thẻ có nút mở, để xem state còn hay mất. */
const Card = ({ p }: { p: { name: string } }) => {
  const [open, setOpen] = useState(false)
  return h('li', null, h('button', { onClick: () => setOpen(true) }, p.name), open && h('i', null, p.name))
}

describe('7.4 sống lại còn nhớ gì', () => {
  test('p1a, p1b vẽ lại từ cha', async () => {
    for (const [id, draws] of [['07-04-p1a', 1], ['07-04-p1b', 3]] as const) {
      const q = question(id, 'trace')
      const p = await mount(h(comp(q.code!, 'App')))
      await p.click('0'); await p.click('1')
      expect(p.texts('button')[0]).toBe('2')
      for (let i = 0; i < draws; i++) await p.click('Vẽ lại')
      expect(p.texts('button')[0]).toBe(q.answer)
    }
  })
  test('p1c, m6, s6a: cha đứng yên thì nhớ, cha vẽ lại thì quên', async () => {
    const c = question('07-04-p1c', 'trace')
    const p = await mount(h(comp(c.code!, 'App')))
    for (const n of ['0', '1', '2']) await p.click(n)
    expect(p.text()).toBe(c.answer)
    const a = question('07-04-s6a', 'trace')
    const App = comp(a.code!, 'App')
    const s = await mount(h(App))
    for (const n of ['0', '1', '2', '3']) await s.click(n)
    expect(s.text()).toBe('4')
    await s.draw(h(App))
    expect(s.text()).toBe(a.answer)
  })
  test('p1d, p1f, s6b: <Box /> thay ô nhập, box() giữ ô nhập', async () => {
    for (const [id, same] of [['07-04-p1d', false], ['07-04-p1f', true]] as const) {
      const p = await mount(h(comp(question(id, 'trace').code!, 'App')))
      const before = p.all('input')[0]
      await p.type('a')
      expect((p.all('input')[0]!.props as unknown as { value: string }).value).toBe('a')
      expect(p.all('input')[0] === before).toBe(same)
      expect(p.errors).toEqual([])
    }
  })
  test('p1e, p1h: effect [] chạy lại vì là component mới', async () => {
    const go = async (id: string, draws: number) => {
      const log: string[] = []
      const App = comp(question(id, 'trace').code!, 'App', { console: { log: (x: string) => log.push(x) } })
      const p = await mount(h(App))
      for (let i = 0; i < draws; i++) await p.draw(h(App))
      return log
    }
    expect((await go('07-04-p1e', 2)).length).toBe(3)
    expect((await go('07-04-p1h', 1)).join(', ')).toBe(question('07-04-p1h', 'trace').answer)
  })
  test('p1g, s6d: memo trong component', async () => {
    const App = comp([...NUM, ...question('07-04-p1g', 'trace').code!], 'App')
    const p = await mount(h(App))
    await p.click('0'); await p.click('1'); await p.draw(h(App))
    expect(p.text()).toBe('0')
    const q = question('07-04-s6d', 'spot')
    for (const [code, want] of [[q.code, '0'], [q.fixedCode, '1']] as const) {
      const San = comp([...code], 'San', { Vai: comp(NUM, 'Num') })
      const s = await mount(h(San)); await s.click('0'); await s.draw(h(San))
      expect(s.text()).toBe(want)
    }
  })
  test('m2, m3, s5b so hai hàm', () => {
    for (const id of ['07-04-m3', '07-04-s5b']) {
      const out: string[] = []
      run(question(id, 'trace').code!, { console: { log: (x: unknown) => out.push(String(x)) } })
      expect(out.join(', ')).toBe(question(id, 'trace').answer)
    }
  })
})

describe('7.4 đưa phượng ra ngoài', () => {
  const html = async (n: ReactNode) => { const p = await mount(n); expect(p.errors).toEqual([]); return p }
  test('p2a, p2h: danh sách đúng, không nhắc key', async () => {
    for (const id of ['07-04-p2a', '07-04-p2h']) {
      const p = await html(h(comp(fill(id), 'List'), { items }))
      expect(p.texts('li')).toEqual(['Áo', 'Cap'])
      expect(p.warnings).toEqual([])
    }
  })
  test('p2b gõ liền mạch', async () => {
    const p = await html(h(comp(fill('07-04-p2b'), 'Form')))
    const box = p.all('input')[0]
    await p.type('a'); await p.type('an')
    expect(p.all('input')[0]).toBe(box)
    expect((box!.props as unknown as { value: string }).value).toBe('an')
  })
  test('p2c, s5d, m7, s5e đưa qua props', async () => {
    expect((await html(h(comp(fill('07-04-p2c'), 'Cart'), { items }))).text()).toBe('12 đ')
    expect((await html(h(comp(fill('07-04-s5d'), 'San')))).text()).toBe('40 ghế')
    const bought: unknown[] = []
    const code = fill('07-04-m7')
    const List = comp([...code.slice(0, 4), 'function List({ items }) {', `return items.map((p) => ${code[5]});`, '}'], 'List', { addToCart: (p: unknown) => bought.push(p) })
    const p = await html(h(List, { items })); await p.click('Cap')
    expect(bought).toEqual([items[1]])
    const lost = comp(['function Row({ p }) {', ...code.slice(1, 4)], 'Row')
    const q = await mount(h(lost, { p: items[0] }))
    expect(() => (q.all('li')[0]!.props.onClick as (e: unknown) => void)({})).toThrow('add is not defined')
  })
  test('p2d memo ở ngoài giữ state', async () => {
    const List = comp(fill('07-04-p2d'), 'List', { Card })
    const p = await html(h(List, { items })); await p.click('Cap'); await p.draw(h(List, { items: [...items] }))
    expect(p.texts('i')).toEqual(['Cap'])
  })
  test('p2e chọn vai có sẵn', async () => {
    const go = async (tokens?: string[]) => {
      const Home = comp(NUM, 'Num')
      const App = comp(['function App({ tab }) {', ...fill('07-04-p2e', tokens), '}'], 'App', { Home, Cart: () => 'giỏ' })
      const p = await mount(h(App, { tab: 'home' })); await p.click('0'); await p.draw(h(App, { tab: 'home' }))
      const home = p.text(); await p.draw(h(App, { tab: 'cart' }))
      return [home, p.text()]
    }
    expect(await go()).toEqual(['1', 'giỏ'])
    expect((await go(['() => <Home />', 'Cart']))[0]).toBe('0')
  })
  test('p2f, s6c children', async () => {
    const p = await html(h(comp(fill('07-04-p2f'), 'App', { CartList: () => '2 món' })))
    expect(p.text()).toBe('Giỏ2 món')
    expect((await html(h(comp(fill('07-04-s6c'), 'Khung'), null, 'tranh'))).text()).toBe('tranh')
  })
  test('p2g, s5f hai file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'phuong-'))
    try {
      const code = fill('07-04-p2g')
      const cut = code.indexOf('// List.jsx')
      writeFileSync(join(dir, 'Card.jsx'), code.slice(0, cut).join('\n'))
      writeFileSync(join(dir, 'List.jsx'), `${code.slice(cut).join('\n')}\nexport default Card;`)
      const js = buildSync({ entryPoints: [join(dir, 'List.jsx')], bundle: true, write: false, format: 'cjs', jsx: 'transform' }).outputFiles[0]!.text
      expect(js).toContain('function Card({ p })')
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})

describe('7.4 tổ phượng nấp ở đâu', () => {
  test('m5, m1, m8, p3a, p3b, s5a, s5c: bản sai dựng lại, bản sửa giữ', async () => {
    for (const [id, name] of [['07-04-m5', 'List'], ['07-04-p3a', 'Cart'], ['07-04-p3b', 'List'], ['07-04-s5a', 'San']] as const) {
      const q = question(id, 'spot')
      for (const [code, same] of [[q.code, false], [q.fixedCode, true]] as const) {
        const C = comp([...code], name, { Card })
        const p = await mount(h(C, { items }))
        const node = p.box.firstChild!.nodeName === 'UL' ? p.all('li')[1] : p.box.firstChild
        await p.draw(h(C, { items: [...items] }))
        const now = p.box.firstChild!.nodeName === 'UL' ? p.all('li')[1] : p.box.firstChild
        expect(now === node).toBe(same)
        expect(p.errors).toEqual([])
      }
    }
  })
  test('p3c xưởng đúc component', async () => {
    const makeField = (label: string) => ({ value, onText }: { value: string; onText: (t: string) => void }) => h('label', null, label, h('input', { value, onChange: (e: { target: { value: string } }) => onText(e.target.value) }))
    const q = question('07-04-p3c', 'spot')
    for (const [code, same] of [[q.code, false], [q.fixedCode, true]] as const) {
      const p = await mount(h(comp([...code], 'Form', { makeField })))
      const box = p.all('input')[0]; await p.type('a')
      expect(p.all('input')[0] === box).toBe(same)
    }
  })
  test('p3e, s6f key đúng không cứu được; p3f để ngoài thì nhớ', async () => {
    const inner = ['function Card({ p }) {', 'const [open, setOpen] = useState(false);', 'return <li><button onClick={() => setOpen(true)}>{p.name}</button>{open && <i>{p.name}</i>}</li>;', '}']
    const list = ['return items.map((p) => <Card key={p.id} p={p} />);', '}']
    for (const [code, want] of [[['function List({ items }) {', ...inner, ...list], []], [[...inner, 'function List({ items }) {', ...list], ['Áo']]] as const) {
      const List = comp([...code], 'List')
      const p = await mount(h(List, { items })); await p.click('Áo'); await p.draw(h(List, { items: [...items] }))
      expect(p.texts('i')).toEqual(want)
      expect(p.texts('button')).toEqual(['Áo', 'Cap'])
    }
  })
  test('p3g, s6e dòng mũi tên trong thân component', async () => {
    const page = [`function Checkout() {`, "const [t, setT] = useState('');", question('07-04-p3g', 'oral').line, 'return <Field value={t} onChange={(e) => setT(e.target.value)} />;', '}']
    for (const [code, same] of [[page, false], [[page[2]!, page[0]!, page[1]!, ...page.slice(3)], true]] as const) {
      const p = await mount(h(comp([...code], 'Checkout')))
      const box = p.all('input')[0]; await p.type('a')
      expect(p.all('input')[0] === box).toBe(same)
    }
  })
})
