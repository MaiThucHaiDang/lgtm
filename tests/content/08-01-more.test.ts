import { transformSync } from 'esbuild'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w08/08-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const fill = (id: string) => {
  const q = question(id, 'forge')
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => q.accepts[0]![i++]!))
}

interface El { tag: unknown; props: Record<string, unknown>; kids: unknown[] }
const h = (tag: unknown, props: Record<string, unknown> | null, ...kids: unknown[]): El => ({ tag, props: props ?? {}, kids })
/** Chạy nguyên văn code trong đề, trả về giá trị của `out`. */
function run(code: string[], scope: Record<string, unknown> = {}, out = 'undefined') {
  const js = transformSync(`${code.join('\n')}\nreturn_(${out})`, { loader: 'jsx', jsxFactory: 'h', jsxFragment: '"F"' }).code
  let got: unknown
  const names = { h, return_: (x: unknown) => { got = x }, ...scope }
  new Function(...Object.keys(names), js)(...Object.values(names))
  return got
}
const flat = (x: unknown): El[] => {
  if (!x || typeof x !== 'object') return []
  if (Array.isArray(x)) return x.flatMap(flat)
  const e = x as El
  return [e, ...flat(e.kids)]
}

/** Khớp bản vẽ /products/:id với một địa chỉ, như router làm: giá trị luôn là chữ. */
function match(pattern: string, path: string): Record<string, string> | null {
  const [a, b] = [pattern.split('/'), path.split('/')]
  if (a.length !== b.length) return null
  const out: Record<string, string> = {}
  for (const [i, part] of a.entries()) {
    if (part.startsWith(':')) out[part.slice(1)] = b[i]!
    else if (part !== b[i]) return null
  }
  return out
}

/** Shop tí hon: tải lại thì state về rỗng và có thêm một document. */
class Shop {
  documents = 1
  cart: string[] = []
  constructor(items = 0) { this.cart = Array.from({ length: items }, () => 'x') }
  reload() { this.documents++; this.cart = [] }
  scope = {
    Link: 'Link',
    addToCart: (id: string) => void this.cart.push(id),
    navigate: () => {}, useNavigate: () => () => {}, placeOrder: async () => ({ id: 7 }), setNote: () => {},
    window: { location: this.location() },
  }
  private location() {
    const reload = () => this.reload()
    return { reload, set href(_: string) { reload() } }
  }
  /** Bấm một cửa. */
  click(e: El) { if (e.tag === 'a') this.reload() }
}
const walk = (code: string[], items: number) => {
  const shop = new Shop(items)
  for (const line of code) {
    if (line.startsWith('<')) shop.click(run([], shop.scope, line) as El)
    else run([line], shop.scope)
  }
  return shop
}
const loses = (e: El) => e.tag === 'a' && String(e.props.href).startsWith('/')

describe('8.1 đi qua từng cánh cửa', () => {
  test.each([['08-01-p1a', 2], ['08-01-p1b', 2], ['08-01-p1c', 1], ['08-01-s6a', 3]] as const)('%s số món còn lại', (id, items) => {
    const q = question(id, 'trace')
    expect(String(walk(q.code!, items).cart.length)).toBe(q.answer)
  })
  test('p1d số lần tải document', () => {
    const q = question('08-01-p1d', 'trace')
    expect(String(walk(q.code!, 0).documents)).toBe(q.answer)
  })
  test('p1e location.href cũng là tải lại', () => {
    const q = question('08-01-p1e', 'trace')
    const shop = new Shop(3)
    ;(run(q.code!, shop.scope, 'openCart') as () => void)()
    expect(String(shop.cart.length)).toBe(q.answer)
  })
  test.each([['08-01-m4', '/products/hoodie'], ['08-01-s5c', '/products/mug'], ['08-01-p1h', '/products/cap']] as const)('%s đọc tấm biển', (id, path) => {
    const q = question(id, 'trace')
    const pattern = q.code![0]!.match(/path="(.+)"/)![1]!
    const out: string[] = []
    ;(run(q.code!, { useParams: () => match(pattern, path), console: { log: (x: unknown) => out.push(String(x)) } }, 'ProductPage') as () => void)()
    expect(out).toEqual([q.answer])
  })
  test.each(['08-01-p1g', '08-01-s6b'])('%s số và chữ', (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    run(q.code!, { console: { log: (x: unknown) => out.push(String(x)) } })
    expect(out).toEqual([q.answer])
  })
})

describe('8.1 vạch mặt Cửa Quên', () => {
  test.each(['08-01-m8', '08-01-s5e'])('%s chỉ đúng dòng đó tải lại app', (id) => {
    const q = question(id, 'spot')
    const bad = (code: string[]) => code.flatMap((l, i) => (loses(run([], { Link: 'Link' }, l) as El) ? [i + 1] : []))
    expect(bad(q.code)).toEqual(q.answerLines)
    expect(bad(q.fixedCode)).toEqual([])
  })
  test('p2a, p2b, p2c: số cửa làm mất giỏ trên trang', () => {
    const p = { id: 'cap', name: 'Cap', price: 90 }
    const scope = { Link: 'Link', Button: 'Button', useParams: () => ({ id: 'cap' }), useProduct: () => p }
    const count = (code: string[]) => {
      const name = code[0]!.match(/^function (\w+)/)?.[1]
      const el = name ? (run(code, scope, name) as (x: unknown) => El)({ p }) : run([], scope, code.join('\n'))
      return flat(el).filter(loses).length
    }
    for (const id of ['08-01-p2a', '08-01-p2b', '08-01-p2c']) {
      const q = question(id, 'spot')
      expect([id, count(q.code), count(q.fixedCode)]).toEqual([id, 1, 0])
    }
  })
  test('p2d, p2e, s6c: món vừa thêm có còn không', async () => {
    const left = async (code: string[], go: (page: unknown, shop: Shop) => unknown) => {
      const shop = new Shop(1)
      const name = code[0]!.match(/function (\w+)/)![1]!
      const scope: Record<string, unknown> = { ...shop.scope, cart: ['x'], setCart: (c: string[]) => { shop.cart = c } }
      delete scope[name]
      await go(run(code, scope, name), shop)
      return shop.cart.length
    }
    const buy = (page: unknown, shop: Shop) => {
      const el = (page as (x: unknown) => El)({ p: { id: 'cap' }, addToCart: shop.scope.addToCart })
      ;(el.props.onClick as () => void)()
    }
    const both = async (id: string, go: (page: unknown, shop: Shop) => unknown) => {
      const q = question(id, 'spot')
      return [await left(q.code, go), await left(q.fixedCode, go)]
    }
    expect(await both('08-01-p2d', buy)).toEqual([0, 2])
    expect(await both('08-01-p2e', (f) => (f as (id: string) => void)('mug'))).toEqual([0, 2])
    expect(await both('08-01-s6c', (f) => (f as () => Promise<void>)())).toEqual([0, 1])
  })
  test('p2f, p2h: trang món đọc biển', () => {
    const PRODUCTS = [{ id: 'cap' }, { id: 'hoodie' }]
    const shown = (code: string[], path: string) => {
      const pattern = code.join('\n').match(/path="(.+)"/)![1]!
      const body = code.slice(code.findIndex((l) => l.startsWith('function')))
      const el = (run(body, { NotFound: 'NotFound', Product: 'Product', useParams: () => match(pattern, path), useProduct: (id: string) => PRODUCTS.find((p) => p.id === id) }, 'ProductPage') as () => El)()
      return el.tag === 'Product' ? (el.props.p as { id: string }).id : 'không có'
    }
    const f = question('08-01-p2f', 'spot')
    expect([shown(f.code, '/products/hoodie'), shown(f.fixedCode, '/products/hoodie'), shown(f.fixedCode, '/products/may')]).toEqual(['cap', 'hoodie', 'không có'])
    const g = question('08-01-p2h', 'spot')
    expect([shown(g.code, '/products/cap'), shown(g.fixedCode, '/products/cap')]).toEqual(['không có', 'cap'])
  })
  test('p2g so chữ với số', () => {
    const q = question('08-01-p2g', 'spot')
    const say = (code: string[]) => (run(code, {}, 'findOrder') as (o: unknown, p: unknown) => string)([{ id: 7 }, { id: 8 }], match('/orders/:id', '/orders/7'))
    expect([say(q.code), say(q.fixedCode)]).toEqual(['Không có đơn này', 'Đơn 7'])
  })
})

describe('8.1 đúc lại chìa', () => {
  test('p3a, s5b ra Link với đúng địa chỉ', () => {
    const el = run([], { Link: 'Link', p: { id: 'cap', name: 'Cap' } }, fill('08-01-p3a').join('\n')) as El
    expect([el.tag, el.props.to]).toEqual(['Link', '/products/cap'])
    expect(run([], { Link: 'Link' }, fill('08-01-s5b')[0]!)).toMatchObject({ tag: 'Link', props: { to: '/cart' } })
  })
  test('p3b tìm món hoặc báo không có', () => {
    const page = (path: string) => (run(['function Page() {', ...fill('08-01-p3b'), 'return p.id;', '}'], { NotFound: 'NotFound', products: [{ id: 'cap' }], useParams: () => match('/products/:id', path) }, 'Page') as () => unknown)()
    expect(page('/products/cap')).toBe('cap')
    expect(page('/products/may')).toMatchObject({ tag: 'NotFound' })
  })
  test('p3c đi bằng navigate sau khi đặt xong', async () => {
    const went: string[] = []
    await (run(fill('08-01-p3c'), { useNavigate: () => (to: string) => void went.push(to), placeOrder: async () => ({ id: 7 }) }, 'onSubmit') as () => Promise<void>)()
    expect(went).toEqual(['/orders/7'])
  })
  test('p3d, s6d bảng route', () => {
    const routes = flat(run([], { Route: 'Route', ShopPage: 'ShopPage', ProductPage: 'ProductPage' }, `[${fill('08-01-p3d').join('\n').replace('/>\n<', '/>,\n<')}]`))
    const open = (path: string) => (routes.find((r) => match(String(r.props.path), path))?.props.element as El | undefined)?.tag
    expect(['/', '/products/cap', '/products/mon-thu-101', '/x/y/z'].map(open)).toEqual(['ShopPage', 'ProductPage', 'ProductPage', undefined])
    const s = fill('08-01-s6d')
    const params = match(s[0]!.match(/path="(.+)"/)![1]!, '/orders/7')
    expect(run([s[2]!], { useParams: () => params }, 'id')).toBe('7')
  })
})
