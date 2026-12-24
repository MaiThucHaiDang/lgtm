import express from 'express'
import { act, createContext, useContext, useState, type FC, type ReactNode } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w07/07-05'
import { finder, h, mount, run } from './react-that'
import { quietExpress, runCode, withServer } from './helpers'

const { question, fill } = finder(level)
const sleep = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms) })
const isJsx = (l: string) => l.startsWith('<')

/** Máy chủ giả đếm đơn; `fails` lần đầu thì ném lỗi, như khi nhận 500. */
function bench(fails = 0) {
  const w = { calls: 0, saved: 0, reloads: 0 }
  const send = async () => {
    w.calls += 1
    const bad = w.calls <= fails
    await sleep(70) // đủ lâu để cú bấm thứ hai luôn tới trước khi server trả lời, kể cả khi máy bận
    if (bad) throw new Error('500')
    w.saved += 1
    return { id: w.saved }
  }
  return { w, send }
}
/** Gói code của đề thành trang có đủ state; đề chỉ có hàm thì gắn nút khoá đúng cách. */
function page(code: string[]) {
  if (code[0]!.startsWith('function Page')) return code
  const at = code.findIndex(isJsx)
  const logic = at < 0 ? code : code.slice(0, at)
  const name = logic.join('\n').match(/async function (\w+)|function (\w+)/)
  const fn = name?.[1] ?? name?.[2] ?? 'placeOrder'
  let view = at < 0 ? `<button disabled={sending} onClick={${fn}}>Đặt</button>` : code.slice(at).join('\n')
  if (!view.includes('</button>')) view += 'Đặt</button>'
  const has = (x: string) => logic.some((l) => l.includes(`[${x},`))
  const state = ['sending', 'saving'].filter((x) => !has(x)).map((x) => `const [${x}, set${x[0]!.toUpperCase()}${x.slice(1)}] = useState(false);`)
  return ['function Page() {', ...state, "const [done, setDone] = useState('');", "const [error, setError] = useState('');", ...logic, `return <div><u>{done}{error}</u>${view}</div>;`, '}']
}
interface Opt { fails?: number; name?: string; order?: unknown; note?: unknown; save?: () => void }
async function open(code: string[], opt: Opt = {}) {
  const { w, send } = bench(opt.fails)
  const Page = run<FC>(page(code), { send, sendNote: send, order: opt.order ?? {}, note: opt.note ?? '', name: opt.name ?? 'An', save: opt.save ?? (() => {}) }, 'Page')
  const view = await mount(h(Page))
  /** Một cú bấm thật: nút đang tối thì không gọi được gì. Có preventDefault muộn thì trang tải lại. */
  const press = (i = 0) => act(async () => {
    const b = view.all('button')[i]!
    const p = b.props as unknown as { disabled?: boolean; onClick?: (e: unknown) => unknown }
    if (p.disabled) return
    let stopped = false
    const out = p.onClick?.({ preventDefault: () => { stopped = true } })
    if (code.some((l) => l.includes('preventDefault')) && !stopped) w.reloads += 1
    void Promise.resolve(out).catch(() => {})
  })
  const twice = async (i = 0) => { await press(i); await press(i); await view.wait(180) }
  return { w, view, press, twice, dark: (i = 0) => Boolean((view.all('button')[i]!.props as unknown as { disabled?: boolean }).disabled) }
}
const orders = async (code: string[]) => { const p = await open(code); await p.twice(); return String(p.w.calls) }

describe('7.5 bấm đúp ra mấy đơn', () => {
  test.each(['07-05-m7', '07-05-p1a', '07-05-p1b', '07-05-p1c', '07-05-p1h', '07-05-p3c', '07-05-s5c', '07-05-s6a'])('%s', async (id) => {
    const q = question(id, 'trace')
    expect(await orders(q.code!)).toBe(q.answer)
  })
  test('p1a: màn hình chỉ thấy đơn số 2', async () => {
    const p = await open(question('07-05-p1a', 'trace').code!)
    await p.twice()
    expect(p.view.texts('u')).toEqual(['Đơn số 2'])
  })
  test('p1d, p1e: lỗi rồi bấm lại', async () => {
    for (const id of ['07-05-p1d', '07-05-p1e']) {
      const q = question(id, 'trace')
      const p = await open(q.code!, { fails: 1 })
      await p.press()
      await p.view.wait(180)
      await p.press()
      await p.view.wait(180)
      expect([id, String(p.w.saved)]).toEqual([id, q.answer])
    }
  })
  test('p1f, m3, p3d: hai tab là hai ổ khoá', async () => {
    const q = question('07-05-p1f', 'trace')
    const tabs = [await open(q.code!), await open(q.code!)]
    for (const t of tabs) await t.twice()
    expect(String(tabs[0]!.w.calls + tabs[1]!.w.calls)).toBe(q.answer)
  })
  test('p3c: đưa Send ra ngoài thì còn một', async () => {
    const out = ['function Send({ tick }) {', 'const [b, setB] = useState(false);', 'const go = async () => { setB(true); tick(); await send(); setB(false); };', 'return (<button disabled={b} onClick={go}>Gửi</button>);', '}']
    const { w, send } = bench()
    const Page = run<FC>([...out, 'function Page() {', 'const [n, setN] = useState(0);', 'return <p>Lần {n} <Send tick={() => setN(n + 1)} /></p>;', '}'], { send }, 'Page')
    const view = await mount(h(Page))
    for (let i = 0; i < 2; i++) await act(async () => { const b = view.all('button')[0]!.props as unknown as { disabled?: boolean; onClick: () => void }; if (!b.disabled) b.onClick() })
    await view.wait(180)
    expect(w.calls).toBe(1)
  })
})

describe('7.5 server nhìn mã', () => {
  const post = async (code: string[], keys: string[]) => {
    const app = quietExpress()
    app.use(express.json())
    await runCode(code, { app })
    return withServer(app, async (send) => {
      const got: string[] = []
      for (const key of keys) got.push((await send('/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) })).text)
      return got
    })
  }
  test('p1g, p3g, s6b', async () => {
    const same = await post(question('07-05-p1g', 'trace').code!, ['K1', 'K1', 'K1'])
    expect([same, new Set(same).size]).toEqual([Array(3).fill('{"id":1}'), Number(question('07-05-p1g', 'trace').answer)])
    const two = await post(question('07-05-p3g', 'trace').code!, ['K1', 'K1', 'K2'])
    expect(two).toEqual(['{"id":1}', '{"id":1}', '{"id":2}'])
    expect(question('07-05-p3g', 'trace').answer).toBe('2')
    const q = question('07-05-s6b', 'trace')
    expect(String(await runCode([...q.code!, "for (const k of ['K1', 'K1', 'K2', 'K1']) receive(k);"], {}, 'seen.size'))).toBe(q.answer)
  })
  test('s6e', async () => {
    const server = ['const seen = new Map();', "app.post('/orders', (req, res) => {", 'const { key } = req.body; const order = { id: seen.size + 1 };', ...fill('07-05-s6e'), 'res.json(order);', '});']
    expect(await post(server, ['K1', 'K1', 'K2'])).toEqual(['{"id":1}', '{"id":1}', '{"id":2}'])
  })
  test('p2g mã mới mỗi lần gửi lại thì server không nhận ra', async () => {
    const q = question('07-05-p2g', 'spot')
    const go = async (code: string[]) => {
      const seen = new Set<string>()
      let tries = 0
      // Hai lần đầu server đã lưu nhưng thư trả lời bị rớt.
      const send = async (b: { key: string }) => { seen.add(b.key); tries += 1; return tries === 3 }
      await runCode([...code, 'await sendOrder({ item: 1 });'], { post: send, crypto })
      return seen.size
    }
    expect([await go(q.code), await go(q.fixedCode)]).toEqual([3, 1])
  })
})

describe('7.5 tìm dòng sai', () => {
  test('m8: có công tắc mà không nối vào nút', async () => {
    const q = question('07-05-m8', 'spot')
    expect([await orders(q.code), await orders(q.fixedCode)]).toEqual(['2', '1'])
  })
  test('p2a: thiếu tên thì nút tối mãi', async () => {
    const q = question('07-05-p2a', 'spot')
    const see = async (code: string[]) => { const p = await open(code, { name: '' }); await p.press(); await p.view.wait(20); return [p.dark(), p.w.calls, p.view.texts('u')[0]] }
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([[true, 0, 'Thiếu'], [false, 0, 'Thiếu']])
  })
  test('s6c: lỗi xong nút tối mãi', async () => {
    const q = question('07-05-s6c', 'spot')
    const see = async (code: string[]) => { const p = await open([...code, '<button disabled={saving} onClick={save}>Lưu</button>'], { fails: 1 }); await p.press(); await p.view.wait(180); return p.dark() }
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([true, false])
  })
  test('p2f: chặn tải lại sau await là muộn', async () => {
    const q = question('07-05-p2f', 'spot')
    const see = async (code: string[]) => { const p = await open(code); await p.press(); await p.view.wait(180); return p.w.reloads }
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([1, 0])
  })
  test('p2h: nút Đặt nhìn nhầm công tắc của nút Lưu', async () => {
    const q = question('07-05-p2h', 'spot')
    const see = async (code: string[]) => {
      const js = [...code.slice(0, 4), 'const save = () => setSaving(true);', 'const placeOrder = async () => { setSending(true); await send(); setSending(false); };', ...code.slice(4)]
      const at = js.findIndex(isJsx)
      const p = await open([...js.slice(0, at), `<b>${js.slice(at).join('\n')}</b>`])
      await p.press(1)
      await p.press(1)
      await p.view.wait(180)
      await p.press(0)
      return [p.w.calls, p.dark(1)]
    }
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([[2, true], [1, false]])
  })
  test('m5, p2b, s6d: hai Provider là hai cái giỏ', async () => {
    const Cart = createContext<{ n: number; add: () => void }>({ n: -1, add() {} })
    const CartProvider = ({ children }: { children?: ReactNode }) => { const [n, setN] = useState(0); return h(Cart.Provider, { value: { n, add: () => setN((x) => x + 1) } }, children) }
    const Header = () => h('i', null, String(useContext(Cart).n))
    const Shop = () => { const c = useContext(Cart); return h('p', null, h('button', { onClick: c.add }, 'Thêm'), h('b', null, String(c.n))) }
    const see = async (code: string[]) => {
      const p = await mount(h(run<FC>(['function Page() {', `return (${code.join('\n')});`, '}'], { CartProvider, Header, Shop, ProductList: Shop, Checkout: () => null }, 'Page')))
      await p.click('Thêm')
      await p.click('Thêm')
      return [p.texts('i')[0], p.texts('b')[0]]
    }
    for (const id of ['07-05-p2b', '07-05-s6d']) {
      const q = question(id, 'spot')
      expect([await see(q.code), await see(q.fixedCode)]).toEqual([['0', '2'], ['2', '2']])
    }
  })
  test('p2d: Card khai báo bên trong thì mất trạng thái mở', async () => {
    const q = question('07-05-p2d', 'spot')
    const see = async (code: string[]) => {
      const Cart = createContext<{ cart: number; add: () => void }>({ cart: 0, add() {} })
      const renderCard = (p: { id: string }, isOpen: boolean, setOpen: (x: boolean) => void, add: () => void) =>
        h('div', null, h('button', { onClick: () => setOpen(true) }, `mở ${p.id}`), h('button', { onClick: add }, `thêm ${p.id}`), h('i', null, isOpen ? 'mở' : 'đóng'))
      const List = run<FC<{ items: { id: string }[] }>>(code, { useCart: () => useContext(Cart), renderCard }, 'ProductList')
      const items = [{ id: 'áo' }, { id: 'nón' }]
      const App = () => { const [cart, setCart] = useState(0); return h(Cart.Provider, { value: { cart, add: () => setCart((x) => x + 1) } }, h(List, { items })) }
      const p = await mount(h(App))
      await p.click('mở áo')
      const before = p.texts('i')[0]
      await p.click('thêm nón')
      return [before, p.texts('i')[0]]
    }
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([['mở', 'đóng'], ['mở', 'mở']])
  })
})

describe('7.5 rèn', () => {
  test('m2, p3a, p3b, s5b', async () => {
    expect(await orders(fill('07-05-m2'))).toBe('1')
    const a = await open(fill('07-05-p3a'))
    await a.twice()
    expect([a.w.calls, a.w.reloads, a.dark()]).toEqual([1, 0, false])
    const wrong = await open(fill('07-05-p3a', ['preventDefault', 'true', 'catch']))
    await wrong.press()
    await wrong.view.wait(180)
    expect(wrong.dark()).toBe(true)
    const B = run<FC<{ sending: boolean }>>(['function Page({ sending }) {', `return (${fill('07-05-p3b').join('\n')});`, '}'], {}, 'Page')
    const v = await mount(h('p', null, h(B, { sending: true }), h(B, { sending: false })))
    expect(v.texts('button')).toEqual(['Đang gửi…', 'Đặt'])
    expect(v.all('button').map((b) => (b.props as unknown as { disabled: boolean }).disabled)).toEqual([true, false])
    const s = await open(['async function placeOrder() {', ...fill('07-05-s5b'), '}'], { fails: 1 })
    await s.press()
    await s.view.wait(180)
    expect(s.dark()).toBe(false)
  })
})
