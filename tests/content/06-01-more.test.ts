import type { ComponentType } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w06/06-01'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
type C = ComponentType<Record<string, unknown>>
const cap = { id: 'cap', name: 'Cap', price: 50, about: 'Mũ lưỡi trai', stock: 3 }
const hat = { id: 'hat', name: 'Mũ', price: 70, about: 'Mũ len', stock: 0 }
const scarf = { id: 'scarf', name: 'Scarf <i>limited</i>', price: 90, about: '', stock: 1 }
/** Lấy component tên `name` ra khỏi code trong đề. */
const get = (code: string[], name: string, scope: Record<string, unknown> = {}) => run<C>(code, scope, name)
const seen = () => { const log: string[] = []; return { log, console: { log: (...a: unknown[]) => void log.push(a.join(' ')) } } }
/** Thẻ mẫu: nhận item và onAdd. */
const Card = get(['function Card({ item, onAdd }) {', '  return <button onClick={() => onAdd(item)}>{item.name}</button>;', '}'], 'Card')

describe('6.1 lính nhỏ và tranh học', () => {
  test('một khuôn cho mọi món; dữ liệu đổi thì thẻ đổi; tên có thẻ vẫn là chữ', async () => {
    const One = get(question('06-01-m7', 'spot').fixedCode, 'Card')
    const p = await mount(h('ul', null, ...[cap, hat, scarf].map((item) => h(One, { key: item.id, item }))))
    expect(p.texts('h2')).toEqual(['Cap', 'Mũ', 'Scarf <i>limited</i>'])
    expect(p.all('i')).toEqual([])
    await p.draw(h('ul', null, h(One, { key: 'cap', item: { ...cap, price: 99 } })))
    expect(p.text()).toBe('Cap99')
    const bad = await mount(h(get(question('06-01-m7', 'spot').code, 'Card'), { item: cap }))
    expect(bad.texts('h2')).toEqual(['item.name'])
  })
  test('m5, s5b', async () => {
    const m5 = question('06-01-m5', 'trace')
    expect((await mount(h(get(m5.code!, 'Page')))).text()).toBe(m5.answer)
    const s5b = question('06-01-s5b', 'trace')
    expect((await mount(h(get(s5b.code!, 'Cake'), { name: 'Dừa' }))).text()).toBe(s5b.answer)
  })
  test('s5e rung chuông lúc vẽ; s6a dán sai nhãn', async () => {
    const q = question('06-01-s5e', 'spot')
    for (const [code, n] of [[q.code, 1], [q.fixedCode, 0]] as const) {
      const rung: unknown[] = []
      await mount(h(get(code, 'Cake'), { item: cap, onAdd: (x: unknown) => void rung.push(x) }))
      expect(rung.length).toBe(n)
    }
    const a = question('06-01-s6a', 'spot')
    expect((await mount(h(get(a.code, 'Shelf'), { best: cap }))).errors.join()).toContain("reading 'name'")
    expect((await mount(h(get(a.fixedCode, 'Shelf'), { best: cap }))).text()).toBe('Cap')
  })
  test('s6b, s6c, s5d, s6e', async () => {
    const q = question('06-01-s6b', 'trace')
    const p = await mount(h(get(q.code!, 'Box')))
    for (const label of ['đóng', 'mở', 'đóng']) await p.click(label)
    expect(p.text()).toBe(q.answer)
    const c = await mount(h(get(fill('06-01-s6c'), 'Count')))
    await c.click('Đã bấm 0')
    expect(c.text()).toBe('Đã bấm 1')
    const got: unknown[] = []
    const el = run<React.ReactElement>([], { Card, x: cap, add: (x: unknown) => void got.push(x) }, fill('06-01-s5d').join('\n'))
    await (await mount(el)).click('Cap')
    expect(got).toEqual([cap])
  })
})

describe('6.1 soi khớp', () => {
  const buy = async (code: string[], label: string, props: Record<string, unknown>, scope = {}, name = 'Card') => {
    const p = await mount(h(get(code, name, scope), props))
    if (label) await p.click(label)
    return p
  }
  test('p1a con sửa giá của cha', async () => {
    const q = question('06-01-p1a', 'spot')
    for (const [code, price] of [[q.code, 0], [q.fixedCode, 50]] as const) {
      const item = { ...cap }
      await buy(code, 'Mua', { item, onAdd() {} })
      expect(item.price).toBe(price)
    }
  })
  test('p1b gọi quá sớm', async () => {
    const q = question('06-01-p1b', 'spot')
    for (const [code, n] of [[q.code, 1], [q.fixedCode, 0]] as const) {
      const got: unknown[] = []
      await buy(code, '', { item: cap, onAdd: (x: unknown) => void got.push(x) })
      expect(got.length).toBe(n)
    }
  })
  test('p1c sai tên prop', async () => {
    const q = question('06-01-p1c', 'spot')
    expect((await buy(q.code, '', { items: [cap] }, {}, 'List')).errors.join()).toContain('undefined')
    expect((await buy(q.fixedCode, '', { items: [cap, hat] }, {}, 'List')).text()).toBe('CapMũ')
  })
  test('p1d quên chuông', async () => {
    const q = question('06-01-p1d', 'spot')
    await expect(buy(q.code, 'Cap', { item: cap }, { Card }, 'Shop')).rejects.toThrow('onAdd is not a function')
    expect((await buy(q.fixedCode, 'Cap', { item: cap }, { Card }, 'Shop')).text()).toBe('Giỏ: 1Cap')
  })
  test('p1e dangerouslySetInnerHTML biến chữ thành HTML', async () => {
    const q = question('06-01-p1e', 'spot')
    const bad = await buy(q.code, '', { item: scarf }, {}, 'Name')
    expect(bad.all('b')[0]!.attrs['data-html']).toBe(scarf.name)
    expect((await buy(q.fixedCode, '', { item: scarf }, {}, 'Name')).texts('b')).toEqual([scarf.name])
  })
  test('p1f chép props vào state', async () => {
    const q = question('06-01-p1f', 'spot')
    for (const [code, out] of [[q.code, '50 đ'], [q.fixedCode, '70 đ']] as const) {
      const P = get(code, 'Price')
      const p = await mount(h(P, { item: cap }))
      await p.draw(h(P, { item: { ...cap, price: 70 } }))
      expect(p.text()).toBe(out)
    }
  })
  test('p1g biến thường không vẽ lại', async () => {
    const q = question('06-01-p1g', 'spot')
    expect((await buy(q.code, 'Xem', { item: cap })).text()).toBe('Xem')
    expect((await buy(q.fixedCode, 'Xem', { item: cap })).text()).toBe('XemMũ lưỡi trai')
  })
  test('p1h bỏ qua phiếu', async () => {
    const q = question('06-01-p1h', 'spot')
    expect((await buy(q.code, '', {}, {}, 'List')).texts('h2')).toEqual(['Cap', 'Cap'])
    expect((await buy(q.fixedCode, '', {}, {}, 'List')).texts('h2')).toEqual(['Cap', 'Mũ'])
  })
})

describe('6.1 rèn khớp', () => {
  test('p2a, p2b, p2g báo lên đúng cha', async () => {
    const got: unknown[] = []
    const a = await mount(h(get(fill('06-01-p2a'), 'Card'), { item: cap, onAdd: (x: unknown) => void got.push(x) }))
    await a.click('Thêm Cap')
    expect(got).toEqual([cap])
    const Shown = get(['function Card({ item, onAdd }) {', '  return <button onClick={() => onAdd(item)}>{item.name}</button>;', '}'], 'Card')
    const Shop = get(fill('06-01-p2b').map((l) => l.replace('return items.map', 'return [n, ...items.map').replace(/ \/>\);/, ' />)];')), 'Shop', { Card: Shown })
    const b = await mount(h(Shop, { items: [cap, hat] }))
    await b.click('Cap'); await b.click('Mũ')
    expect(b.text()).toBe('2CapMũ')
    const Summary = ({ count }: { count: number }) => h('p', null, `Giỏ ${count}`)
    const List = ({ items, onAdd }: { items: typeof cap[]; onAdd: () => void }) => h('button', { onClick: onAdd }, items.map((x) => x.name).join())
    const g = await mount(h(get(fill('06-01-p2g'), 'App', { Summary, List }), { items: [cap, hat] }))
    await g.click('Cap,Mũ')
    expect(g.text()).toBe('Giỏ 1Cap,Mũ')
  })
  test('p2c, p2d, p2e, p2f, p2h', async () => {
    const c = await mount(h(get(fill('06-01-p2c'), 'Card'), { item: cap }))
    await c.click('Cap')
    expect(c.text()).toBe(cap.about)
    expect((await mount(h(get(fill('06-01-p2d'), 'Name'), { item: scarf }))).texts('h2')).toEqual([scarf.name])
    const Stock = get(fill('06-01-p2e'), 'Stock')
    expect((await mount(h('div', null, h(Stock, { item: cap }), h(Stock, { item: hat })))).texts('p')).toEqual(['3', 'Hết hàng'])
    let closed = 0
    const Box = get(fill('06-01-p2f'), 'Box')
    const f = await mount(h(Box, { onClose: () => { closed++ } }))
    expect(closed).toBe(0)
    await f.click('Đóng')
    expect(closed).toBe(1)
    const typed: string[] = []
    const s = await mount(h(get(fill('06-01-p2h'), 'Search'), { text: 'ca', onType: (x: string) => void typed.push(x) }))
    await s.type('cap')
    expect(typed).toEqual(['cap'])
  })
})

describe('6.1 đoán màn hình', () => {
  test('p3a, p3e', async () => {
    const a = question('06-01-p3a', 'trace')
    const Name = get(a.code!, 'Name')
    expect((await mount(h(Name, { item: run(a.code!, {}, 'scarf') }))).text()).toBe(a.answer)
    const e = question('06-01-p3e', 'trace')
    expect((await mount(h(get(e.code!, 'App')))).text()).toBe(e.answer)
  })
  test('p3b mỗi thẻ một sổ', async () => {
    const q = question('06-01-p3b', 'trace')
    const K = get(q.code!, 'Card')
    const p = await mount(h('ul', null, h(K, { name: 'Cap' }), h(K, { name: 'Mũ' })))
    await p.click('Cap'); await p.click('Mũ'); await p.click('Mũ')
    expect(p.texts('li').join(', ')).toBe(q.answer)
  })
  test('p3c cha vẽ lại thì con vẽ lại', async () => {
    const q = question('06-01-p3c', 'trace')
    const s = seen()
    const p = await mount(h(get(q.code!, 'Mom', { console: s.console })))
    await p.click('1')
    expect(s.log.join(', ')).toBe(q.answer)
  })
  test('p3d con vẽ lại, cha thì không', async () => {
    const q = question('06-01-p3d', 'trace')
    const s = seen()
    const p = await mount(h(get(q.code!, 'Mom', { console: s.console })))
    expect(s.log.join(', ')).toBe('mẹ, con')
    s.log.length = 0
    await p.click('+')
    expect(s.log.join(', ')).toBe(q.answer)
  })
})
