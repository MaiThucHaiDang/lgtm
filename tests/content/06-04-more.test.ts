import { useState, type ComponentType, type ReactNode } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w06/06-04'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
type C = ComponentType<Record<string, unknown>>
const get = (code: string[], name: string, scope: Record<string, unknown> = {}) => run<C>(code, scope, name)
interface Item { id: string; name: string; price: number; qty: number }
const cap: Item = { id: 'cap', name: 'Cap', price: 10, qty: 2 }
const hat: Item = { id: 'hat', name: 'Mũ', price: 5, qty: 1 }
const sum = (cart: Item[]) => cart.reduce((s, x) => s + x.price * x.qty, 0)

/** Component thấp nhất trong cây chữ mà mọi nơi trong `users` đều là nó hoặc nằm dưới nó. */
function home(tree: string[], users: string[]) {
  const path: string[] = []
  const paths = new Map<string, string[]>()
  for (const line of tree) {
    const name = line.match(/[A-Z]\w+/)![0]
    const depth = Math.round(line.indexOf(name) / 3)
    path.length = depth
    path.push(name)
    paths.set(name, [...path])
  }
  const all = users.map((u) => paths.get(u)!)
  return all[0]!.filter((n) => all.every((p) => p.includes(n))).at(-1)
}

describe('6.4 đặt đồ đúng tầng', () => {
  test.each([
    ['06-04-p1a', ['ProductCard', 'CartSummary']],
    ['06-04-p1b', ['ProductCard']],
    ['06-04-p1c', ['SearchBox', 'App']],
    ['06-04-p1d', ['FilterBar', 'PostList']],
    ['06-04-p1e', ['UserMenu', 'Post']],
    ['06-04-p1f', ['Post']],
    ['06-04-p1g', ['Slot', 'PayBar']],
    ['06-04-p1h', ['Calendar', 'SlotList']],
    ['06-04-s6a', ['DatePicker', 'TicketList']],
  ] as const)('%s', (id, users) => {
    const q = question(id, 'parry')
    expect(home(q.code!, [...users])).toBe(q.answer)
  })
  test('m4 mỗi hũ một state', async () => {
    const q = question('06-04-m4', 'trace')
    const Jar = get(q.code!, 'Jar')
    const p = await mount(h('div', null, h(Jar), h(Jar)))
    await p.click('0', 0); await p.click('1')
    expect(p.texts('button').join(' và ')).toBe(q.answer)
  })
})

describe('6.4 tìm món để nhầm chỗ', () => {
  test('p2a, m1 giỏ trong thẻ thì phần tổng không thấy', async () => {
    const q = question('06-04-p2a', 'spot')
    const App = ({ Card }: { Card: C }) => {
      const [cart, set] = useState<Item[]>([])
      return h('div', null, h('p', null, cart.length), ...[cap, hat].map((x) => h(Card, { key: x.id, item: x, onAdd: (y: Item) => set([...cart, y]) })))
    }
    for (const [code, total] of [[q.code, '0'], [q.fixedCode, '2']] as const) {
      const p = await mount(h(App, { Card: get(code, 'Card') }))
      await p.click('Thêm Cap'); await p.click('Thêm Mũ')
      expect(p.texts('p')).toEqual([total])
    }
  })
  test('p2b, p2d, p2f, s6b: bản chép không theo kịp', async () => {
    const twice = async (C_: C, one: Record<string, unknown>, two: Record<string, unknown>) => {
      const p = await mount(h(C_, one))
      await p.draw(h(C_, two))
      return p.text()
    }
    const cases = [
      ['06-04-p2b', 'Summary', { sum }, { cart: [cap] }, { cart: [{ ...cap, qty: 3 }] }, '20 đ', '30 đ'],
      ['06-04-p2d', 'Found', {}, { items: ['Cap', 'Mũ'], q: 'C' }, { items: ['Cap', 'Mũ'], q: 'M' }, 'Cap', 'Mũ'],
      ['06-04-s6b', 'Result', {}, { score: 3 }, { score: 8 }, 'Rớt', 'Đậu'],
    ] as const
    for (const [id, name, scope, one, two, stale, fresh] of cases) {
      const q = question(id, 'spot')
      expect(await twice(get(q.code, name, scope), one, two)).toBe(stale)
      expect(await twice(get(q.fixedCode, name, scope), one, two)).toBe(fresh)
    }
    const f = question('06-04-p2f', 'spot')
    const List = ({ items, onPick }: { items: Item[]; onPick: (x: Item) => void }) => items.map((x) => h('button', { key: x.id, onClick: () => onPick(x) }, x.name))
    const Detail = ({ item }: { item?: Item | null }) => h('p', null, item?.price)
    for (const [code, price] of [[f.code, '10'], [f.fixedCode, '99']] as const) {
      const Page = get(code, 'Page', { List, Detail })
      const p = await mount(h(Page, { items: [cap, hat] }))
      await p.click('Cap')
      await p.draw(h(Page, { items: [{ ...cap, price: 99 }, hat] }))
      expect(p.texts('p')).toEqual([price])
    }
  })
  test('p2c một công tắc cho cả danh sách', async () => {
    const q = question('06-04-p2c', 'spot')
    const Fold = ({ open, onFlip, text }: { open: boolean; onFlip: () => void; text: string }) => h('li', null, h('button', { onClick: onFlip }, text), open && h('i', null, text))
    const Shared = ({ item, open, onFlip }: { item: Item; open: boolean; onFlip: () => void }) => h(Fold, { open, onFlip, text: item.name })
    for (const [code, scope, open] of [[q.code, { Card: Shared }, ['Cap', 'Mũ']], [q.fixedCode, { Fold }, ['Cap']]] as const) {
      const p = await mount(h(get(code, 'List', scope), { items: [cap, hat] }))
      await p.click('Cap')
      expect(p.texts('i')).toEqual(open)
    }
  })
  test('p2e, s6e giỏ tính từ danh sách đang hiện thì quên món', async () => {
    const q = question('06-04-p2e', 'spot')
    const List = ({ items, onAdd }: { items: Item[]; onAdd: (x: Item) => void }) => items.map((x) => h('button', { key: x.id, onClick: () => onAdd(x) }, x.name))
    const Summary = ({ cart }: { cart: Item[] }) => h('p', null, cart.length)
    for (const [code, n] of [[q.code, '0'], [q.fixedCode, '1']] as const) {
      const App = get(code, 'App', { List, Summary })
      const p = await mount(h(App, { found: [cap, hat] }))
      await p.click('Cap')
      expect(p.texts('p')).toEqual(['1'])
      await p.draw(h(App, { found: [hat] }))
      expect(p.texts('p')).toEqual([n])
    }
  })
  test('p2g ô tìm giữ chữ riêng thì App không biết', async () => {
    const q = question('06-04-p2g', 'spot')
    const App = ({ Box }: { Box: C }) => {
      const [text, set] = useState('')
      return h('div', null, h(Box, { q: text, onType: set }), h('p', null, text))
    }
    for (const [code, text] of [[q.code, ''], [q.fixedCode, 'cap']] as const) {
      const p = await mount(h(App, { Box: get(code, 'SearchBox') }))
      await p.type('cap')
      expect(p.texts('p')).toEqual([text])
      expect(p.all('input')[0]!.value).toBe('cap')
    }
  })
  test('p2h, m6, s5b, s6f số đếm lưu riêng thì lệch', async () => {
    const q = question('06-04-p2h', 'spot')
    const page = (useCart: () => { cart: unknown[]; count: number; add: (x: unknown) => void; clear: () => void }) => function P(): ReactNode {
      const c = useCart()
      return h('div', null, h('button', { onClick: () => c.add(1) }, 'Thêm'), h('button', { onClick: c.clear }, 'Xoá'), h('p', null, `${c.count} và ${c.cart.length}`))
    }
    const go = async (code: string[]) => {
      const p = await mount(h(page(run(code, {}, 'useCart'))))
      await p.click('Thêm'); await p.click('Thêm'); await p.click('Xoá')
      return p.texts('p')[0]
    }
    expect(await go(q.code)).toBe('2 và 0')
    expect(await go(q.fixedCode)).toBe('0 và 0')
    const s = question('06-04-s6f', 'trace')
    expect(await go(['function useCart() {', 'const [cart, setCart] = useState([]);', 'const [count, setCount] = useState(0);', ...s.code!, 'return { cart, count, add, clear };', '}'])).toBe(s.answer)
    for (const [id, name, setter] of [['06-04-m6', 'App', 'set'], ['06-04-s5b', 'Bag', 'setDs']] as const) {
      const c = question(id, 'spot')
      const poke = (code: string[]) => code.map((l) => l.replace('<p>', `<p onClick={() => ${setter}(['a'])}>`))
      for (const [code, n] of [[c.code, 0], [c.fixedCode, 1]] as const) {
        const p = await mount(h(get(poke(code), name)))
        await p.click(p.texts('p')[0]!)
        expect(p.texts('p')[0]).toContain(String(n))
      }
    }
  })
})

describe('6.4 dọn lại ngôi nhà', () => {
  test('p3a, m5 một chữ q cho hai con', async () => {
    const SearchBox = ({ q, onType }: { q: string; onType: (x: string) => void }) => h('input', { value: q, onChange: (e: { target: { value: string } }) => onType(e.target.value) })
    const List = ({ items }: { items: string[] }) => h('p', null, items.join())
    const p = await mount(h(get(fill('06-04-p3a'), 'App', { SearchBox, List }), { items: ['Cap', 'Mũ'] }))
    expect(p.text()).toBe('Cap,Mũ')
    await p.type('M')
    expect(p.text()).toBe('Mũ')
  })
  test('p3b, s5f, p3f tổng', async () => {
    expect((await mount(h(get(fill('06-04-p3b'), 'Summary'), { cart: [cap, hat] }))).text()).toBe('25 đ')
    const s = question('06-04-s5f', 'trace')
    expect(String(run(s.code!, { cart: [cap, hat] }, 'total'))).toBe(s.answer)
    expect(run([question('06-04-p3f', 'oral').line], { cart: [cap, hat] }, 'total')).toBe(25)
  })
  test('p3c, s6c mỗi lúc một thẻ', async () => {
    const Card = ({ item, faq, open, onOpen }: { item?: Item; faq?: Item; open: boolean; onOpen: () => void }) => {
      const x = (item ?? faq)!
      return h('li', null, h('button', { onClick: onOpen }, x.name), open && h('i', null, x.name))
    }
    const faq = fill('06-04-s6c')
    const Faqs = ['function List({ items: faqs }) {', ...faq.slice(0, 2), `return ${faq.slice(2).join('\n')}`, '}']
    for (const code of [fill('06-04-p3c'), Faqs]) {
      const p = await mount(h(get(code, 'List', { Card, Faq: Card }), { items: [cap, hat] }))
      await p.click('Cap'); await p.click('Mũ')
      expect(p.texts('i')).toEqual(['Mũ'])
    }
  })
  test('p3d, p3e', async () => {
    const Detail = ({ item, onPick }: { item?: Item; onPick: (id: string) => void }) => h('p', null, h('button', { onClick: () => onPick('cap') }, 'chọn'), item?.price)
    const Page = get(fill('06-04-p3d'), 'Page', { Detail })
    const d = await mount(h(Page, { items: [cap] }))
    await d.click('chọn')
    await d.draw(h(Page, { items: [{ ...cap, price: 99 }] }))
    expect(d.text()).toBe('chọn99')
    const locked = async (cart: Item[], tokens?: string[]) => (await mount(h(get(fill('06-04-p3e', tokens), 'Order'), { cart, onOrder() {} }))).all('button')[0]!.hasAttribute('disabled')
    expect([await locked([]), await locked([cap])]).toEqual([true, false])
    expect(await locked([cap], ['length', '0', 'cart'])).toBe(true)
  })
  test('s5d, s6d, p3g', async () => {
    const [a, b, jsx] = fill('06-04-s5d')
    const Summary = ({ cart, count }: { cart: unknown[]; count: number }) => h('p', null, `${cart.length} ${count}`)
    expect((await mount(h(get(['function P() {', a!, b!, `return ${jsx}`, '}'], 'P', { Summary })))).text()).toBe('0 0')
    expect(run([question('06-04-s6d', 'oral').line], { cart: [1, 2] }, 'count')).toBe(2)
    const page = ['function P() {', question('06-04-p3g', 'oral').line, 'const onAdd = (x) => setCart([...cart, x]);', 'return <div><p>{cart.length}</p><Card item="a" onAdd={onAdd} /><Card item="b" onAdd={onAdd} /></div>;', '}']
    const Card = ({ item, onAdd }: { item: string; onAdd: (x: string) => void }) => h('button', { onClick: () => onAdd(item) }, item)
    const p = await mount(h(get(page, 'P', { Card })))
    await p.click('a'); await p.click('b')
    expect(p.texts('p')).toEqual(['2'])
  })
})
