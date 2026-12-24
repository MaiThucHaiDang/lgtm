import { createContext, useContext, type ComponentType, type ReactNode } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w07/07-01'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
const hooks = { createContext, useContext }
/** Dựng đúng những gì đề có: context, useCart và CartProvider, lấy từ hai câu rèn của màn. */
const KIT = [...fill('07-01-p3c'), ...fill('07-01-p3b'),
  'function Badge() { const { cart } = useCart(); return <b>{cart.length}</b>; }',
  "function Add() { const { cart, setCart } = useCart(); return <button onClick={() => setCart([...cart, 'x'])}>Add</button>; }",
  'const Logo = () => null, Header = () => <Badge />, Summary = Badge, List = Add, Card = () => <><Add /><Badge /></>;',
  'const Main = () => <><Add /><i><Badge /></i></>, Vua = CartProvider, So = Badge, Nop = Add;']
async function page(lines: string[], scope: Record<string, unknown> = {}) {
  const jsx = lines.filter((l) => !l.startsWith('//')).join('\n')
  const Page = run<ComponentType<Record<string, unknown>>>([...KIT, `function Page({ open = true }) { const items = [{ id: 1 }, { id: 2 }]; return <>${jsx}</>; }`], { ...hooks, ...scope }, 'Page')
  const p = await mount(h(Page))
  return { p, Page, add: async (n: number, i = 0) => { for (let k = 0; k < n; k++) await p.click(p.all('button')[i]!.textContent, i) }, seen: () => p.texts('b').join(' và ') }
}

describe('7.1 hai vua đếm mấy', () => {
  test.each([['07-01-m3', 2], ['07-01-p1a', 3], ['07-01-p1d', 1], ['07-01-s5c', 1], ['07-01-s6a', 2]] as const)('%s', async (id, n) => {
    const q = question(id, 'trace')
    const r = await page(q.code!)
    await r.add(n)
    expect(r.seen()).toBe(q.answer)
  })
  test('p1b hai nút, một giỏ', async () => {
    const q = question('07-01-p1b', 'trace')
    const r = await page(q.code!)
    await r.add(2, 0); await r.add(2, 1)
    expect(r.seen()).toBe(q.answer)
  })
  test('p1c, s5d đứng ngoài thì vỡ trang', async () => {
    const r = await page(question('07-01-p1c', 'trace').code!.slice(3))
    expect(r.p.errors[0]).toMatch(/cart.*null/)
    expect(r.p.text()).toBe('')
    const q = question('07-01-s5d', 'spot')
    expect((await page([...q.code])).p.errors.length).toBe(1)
    expect((await page([...q.fixedCode])).p.errors).toEqual([])
  })
  test('p1e đóng mở là mất giỏ', async () => {
    const q = question('07-01-p1e', 'trace')
    const r = await page(q.code!)
    await r.add(2)
    expect(r.seen()).toBe('2')
    await r.p.draw(h(r.Page, { open: false })); await r.p.draw(h(r.Page, { open: true }))
    expect(r.seen()).toBe(q.answer)
  })
  test('p1f, s6b value gần nhất thắng', async () => {
    const kit = ["const Theme = createContext('?');", 'const Label = () => <b>{useContext(Theme)}</b>;']
    const q = question('07-01-p1f', 'trace')
    const p = await mount(h(run<ComponentType>([...kit, `const P = () => (${q.code!.join('\n')});`], hooks, 'P')))
    expect(p.texts('b').join(', ')).toBe(q.answer)
    const s = await mount(h(run<ComponentType>([...kit, ...fill('07-01-s6b'), 'const P = () => <ThemeBox mau="tối"><Label /></ThemeBox>;'], hooks, 'P')))
    expect(s.text()).toBe('tối')
  })
  test('p1g, s6f người dựng Provider đứng ngoài nó', async () => {
    const out: unknown[] = []
    const Page = run<ComponentType>([...KIT, ...question('07-01-p1g', 'trace').code!], { ...hooks, console: { log: (x: unknown) => out.push(x) } }, 'Page')
    const p = await mount(h(Page))
    expect(out).toEqual([null])
    expect(p.text()).toBe('0')
  })
  test('p1h đi thẳng qua Layout', async () => {
    const code = question('07-01-p1h', 'trace').code!
    const P = run<ComponentType>([...KIT, ...code.slice(0, 3), `const P = () => (${code.slice(4).join('\n')});`], hooks, 'P')
    const p = await mount(h(P)); await p.click('Add')
    expect(p.texts('b')).toEqual(['1'])
  })
})

describe('7.1 một ngai duy nhất', () => {
  test('m1, m6, p3a, p3f, s6c: sai thì lệch, sửa thì khớp', async () => {
    const q = question('07-01-m6', 'spot')
    for (const [code, want] of [[q.code, '0 và 2'], [q.fixedCode, '2 và 2'], [fill('07-01-p3a').slice(1, -1), '2 và 2']] as const) {
      const r = await page([...code]); await r.add(2)
      expect(r.seen()).toBe(want)
    }
    const s = question('07-01-s6c', 'spot')
    for (const [code, want] of [[s.code, '1 và 0'], [s.fixedCode, '1 và 1']] as const) {
      const r = await page([...code]); await r.add(1)
      expect(r.seen()).toBe(want)
    }
  })
  test('p3d Provider giấu trong Header', async () => {
    const q = question('07-01-p3d', 'spot')
    for (const [code, want] of [[q.code, '0 và 1'], [q.fixedCode, '1 và 1']] as const) {
      const kit = KIT.map((l) => l.replace('Header = () => <Badge />, ', ''))
      const P = run<ComponentType>([...kit, ...code, 'const P = () => <CartProvider><Header /><Main /></CartProvider>;'], hooks, 'P')
      const p = await mount(h(P)); await p.click('Add')
      expect(p.texts('b').join(' và ')).toBe(want)
    }
  })
  test('p3e quên children thì trang trắng', async () => {
    const q = question('07-01-p3e', 'spot')
    for (const [code, want] of [[q.code, ''], [q.fixedCode, 'trang']] as const) {
      const CP = run<ComponentType<{ children?: ReactNode }>>(['const CartContext = createContext(null);', ...code], hooks, 'CartProvider')
      const p = await mount(h(CP, null, 'trang'))
      expect(p.text()).toBe(want)
      expect([...p.errors, ...p.warnings]).toEqual([])
    }
  })
  test('m7, s5b, p3g huy hiệu', async () => {
    for (const code of [fill('07-01-m7'), ['function Badge() {', ...fill('07-01-s5b'), '}']]) {
      const kit = KIT.filter((l) => !l.startsWith('function Badge'))
      const P = run<ComponentType>([...kit, ...code, 'const P = () => <CartProvider><Badge /><Add /></CartProvider>;'], hooks, 'P')
      const p = await mount(h(P)); await p.click('Add')
      expect(p.texts('b')).toEqual(['1'])
    }
  })
})
