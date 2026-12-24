import { transformSync } from 'esbuild'
import { createElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w08/08-05'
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

const HOME = 'https://shop.example'
/** Chạy nguyên văn code trong đề, trả về giá trị của biểu thức `out`; JSX được dịch như lúc build. */
function run(code: string[], scope: Record<string, unknown>, out = 'undefined') {
  const js = transformSync(`${code.join('\n')}\nreturn_(${out})`, { loader: 'jsx', jsx: 'transform', jsxFactory: 'h', jsxFragment: 'F' }).code
  let got: unknown
  const all = { h: createElement, F: Fragment, return_: (x: unknown) => { got = x }, ...scope }
  new Function(...Object.keys(all), js)(...Object.values(all))
  return got
}
function printed(code: string[]) {
  const out: string[] = []
  run(code, { ...(code.some((l) => l.startsWith('const HOME')) ? {} : { HOME }), console: { log: (x: unknown) => void out.push(String(x)) } })
  return out
}

describe('8.5 soi tờ giấy hẹn', () => {
  test.each(['08-05-s6a', '08-05-s6b', '08-05-p1a', '08-05-p1b', '08-05-p1c', '08-05-p1d', '08-05-p1f', '08-05-p1g'])('%s in đúng', (id) => {
    const q = question(id, 'trace')
    expect(printed(q.code!).join(', rồi ')).toBe(q.answer)
  })

  const code = question('08-05-s6a', 'trace').code!.slice(0, 5)
  const safeNext = run(code, { HOME }, 'safeNext') as (n: string) => string
  test('p1e chỉ một tờ ở trong nhà; mọi kiểu lạ về /', () => {
    const q = question('08-05-p1e', 'parry')
    for (const o of q.options) expect(safeNext(o)).toBe(o === q.answer ? o : '/')
    for (const o of ['https://evil.example', '/\\evil.example', 'javascript:alert(1)']) expect(safeNext(o)).toBe('/')
  })
  test('p3b rèn ra đúng safeNext', () => {
    const made = run(fill('08-05-p3b'), { HOME }, 'safeNext') as (n: string) => string
    expect(['/a?b=1', '//evil.example', 'https://evil.example'].map(made)).toEqual(['/a?b=1', '/', '/'])
  })
  test('m3, s5e next trên địa chỉ mở gói ra đúng', () => {
    const next = (u: string) => new URL(u, HOME).searchParams.get('next')
    expect(next('/login?next=%2Forders%2F7')).toBe(question('08-05-m3', 'parry').answer)
    expect(next('/login?next=/account')).toBe('/account')
  })

  const submit = async (lines: string[], next: string) => {
    const went: unknown[][] = []
    const onSubmit = run(lines, { signIn: async () => {}, email: '', password: '', safeNext, params: new URLSearchParams({ next }), navigate: (...a: unknown[]) => void went.push(a) }, 'onSubmit') as (e: unknown) => Promise<void>
    await onSubmit({ preventDefault() {} })
    return went
  }
  test('p2a, s6d, p3c: chưa kiểm thì ra nhà lạ, kiểm rồi thì về /', async () => {
    const q = question('08-05-p2a', 'spot')
    expect(await submit(q.code, 'https://evil.example')).toEqual([['https://evil.example', { replace: true }]])
    expect(await submit(q.fixedCode, 'https://evil.example')).toEqual([['/', { replace: true }]])
    expect(await submit(q.fixedCode, '/account')).toEqual([['/account', { replace: true }]])
    const wrap = (l: string[]) => ['async function onSubmit() {', ...l, '}']
    expect(await submit(wrap(fill('08-05-s6d')), '//evil.example')).toEqual([['/']])
    expect(await submit(wrap(fill('08-05-p3c')), '//evil.example')).toEqual([['/', { replace: true }]])
    expect(await submit(wrap([question('08-05-p3g', 'oral').line]), 'https://evil.example')).toEqual([['https://evil.example']])
  })
})

/** Router tí hon: đủ Routes, Route lồng nhau, Outlet, Navigate và sổ lịch sử, theo đúng nghĩa trong slide. */
interface Went { to: string; replace: boolean }
class Browser {
  stack = ['/']
  path = () => new URL(this.stack.at(-1)!, HOME).pathname
  go(to: string, replace = false) { if (replace) this.stack.pop(); this.stack.push(to) }
  back() { this.stack.pop() }
}
type Props = { path?: string; element?: ReactNode; children?: ReactNode }
const kids = (n: ReactNode): ReactElement<Props>[] => (Array.isArray(n) ? n : [n]).flat().filter((x) => isValidElement(x)) as ReactElement<Props>[]
function find(routes: ReactElement<Props>[], path: string): ReactNode[] | null {
  for (const r of routes) {
    if (r.props.path === path) return [r.props.element]
    const inner = r.props.children ? find(kids(r.props.children), path) : null
    if (inner) return [r.props.element, ...inner]
  }
  return null
}
const GUARD = question('08-05-p2g', 'spot').fixedCode
function app(guard: string[], user: unknown, table: string[], b = new Browser(), more: Record<string, unknown> = {}) {
  let went: Went | null = null
  let rest: ReactNode[] = []
  const box = (name: string) => () => createElement('p', null, name)
  const Outlet = () => rest.shift() ?? null
  const Navigate = (p: { to: string; replace?: boolean }) => { went = { to: p.to, replace: !!p.replace }; return null }
  const scope: Record<string, unknown> = {
    useUser: () => user, useLocation: () => ({ pathname: b.path() }), Outlet, Navigate, Routes: Fragment, Route: () => null,
    AccountPage: box('Account'), LoginPage: box('Login'), MyOrdersPage: box('Orders'), OrdersPage: box('Orders'), Link: 'a', ...more,
  }
  const name = guard[0]!.match(/function (\w+)/)![1]!
  scope[name] = run(guard, scope, name)
  const jsx = table[0] === '<Routes>' ? table : ['<Routes>', ...table, '</Routes>']
  const root = run([], scope, jsx.join('\n')) as ReactElement<Props>
  const load = () => {
    for (let i = 0; i < 4; i++) {
      went = null
      const chain = find(kids(root.props.children), b.path())
      rest = chain ? chain.slice(1) : []
      const html = chain ? renderToStaticMarkup(createElement(Fragment, null, chain[0])) : '404'
      const w = went as Went | null
      if (!w || w.to === b.stack.at(-1)) return html
      b.go(w.to, w.replace)
    }
    return 'vòng'
  }
  return { b, load, visit: (p: string) => { b.go(p); return load() }, back: () => { b.back(); return load() } }
}
const TABLE = question('08-05-p2c', 'spot').fixedCode
const an = { role: 'customer' }

describe('8.5 chú gác', () => {
  test('m1 không guard thì trang mở; m2 guard đưa tới /login kèm next', () => {
    expect(app(GUARD, null, ['<Route path="/account"', '  element={<AccountPage />} />']).visit('/account')).toContain('Account')
    const a = app(GUARD, null, TABLE)
    expect(a.visit('/account')).toContain('Login')
    expect(a.b.stack).toEqual(['/', question('08-05-m2', 'parry').answer])
    expect(app(GUARD, an, TABLE).visit('/account')).toContain('Account')
  })

  test('p2d, m4, s3a: thiếu replace thì Back kẹt', () => {
    const q = question('08-05-p2d', 'spot')
    const bad = app(q.code, null, TABLE)
    bad.visit('/account')
    expect(bad.b.stack).toEqual(['/', '/account', '/login?next=%2Faccount'])
    expect(bad.back()).toContain('Login')
    const good = app(q.fixedCode, null, TABLE)
    good.visit('/account')
    good.back()
    expect(good.b.stack).toEqual(['/'])
  })

  test('p2e hỏi ngược', () => {
    const q = question('08-05-p2e', 'spot')
    const go = (g: string[]) => [null, an].map((u) => /Account/.test(app(g, u, TABLE).visit('/account')))
    expect(go(q.code)).toEqual([true, false])
    expect(go(q.fixedCode)).toEqual([false, true])
  })

  test('p2f role trong localStorage thì khách tự sửa được', () => {
    const q = question('08-05-p2f', 'spot')
    const table = ['<Route element={<RequireStaff />}>', '<Route path="/admin" element={<AccountPage />} />', '</Route>']
    const go = (g: string[]) => /Account/.test(app(g, an, table, undefined, { localStorage: { getItem: () => 'staff' } }).visit('/admin'))
    expect([go(q.code), go(q.fixedCode)]).toEqual([true, false])
  })

  test('p2g quên next', () => {
    const q = question('08-05-p2g', 'spot')
    const go = (g: string[]) => { const a = app(g, null, TABLE); a.visit('/account'); return a.b.stack.at(-1) }
    expect([go(q.code), go(q.fixedCode)]).toEqual(['/login', '/login?next=%2Faccount'])
  })

  test('p2c, s5d route nằm ngoài vùng canh; p2h canh nhầm trang đăng nhập', () => {
    for (const id of ['08-05-p2c', '08-05-s5d']) {
      const q = question(id, 'spot')
      const open = (t: string[]) => /Orders/.test(app(GUARD, null, t).visit('/my-orders'))
      expect([open(q.code), open(q.fixedCode)]).toEqual([true, false])
    }
    const q = question('08-05-p2h', 'spot')
    const guard = question('08-05-p2e', 'spot').fixedCode
    const login = (t: string[]) => /Login/.test(app(guard, null, t).visit('/login'))
    expect([login(q.code), login(q.fixedCode)]).toEqual([false, true])
  })

  test('p2b, s6c đuổi trong useEffect thì trang đã vẽ và request đã gửi', () => {
    for (const id of ['08-05-p2b', '08-05-s6c']) {
      const q = question(id, 'spot')
      const log: string[] = []
      const effects: (() => void)[] = []
      const name = q.code[0]!.match(/function (\w+)/)![1]!
      const Page = run(q.code, {
        useUser: () => null, useApi: (p: string) => void log.push(p), useEffect: (f: () => void) => void effects.push(f),
        navigate: (p: string) => void log.push(p), Account: () => { log.push('vẽ'); return null }, Orders: () => { log.push('vẽ'); return null },
      }, name) as () => ReactNode
      renderToStaticMarkup(createElement(Page))
      effects.forEach((f) => f())
      expect(log.slice(-2)).toEqual(['vẽ', '/login'])
      if (id === '08-05-p2b') expect(log[0]).toBe('/api/me')
    }
    // Guard bọc ngoài: trang không hề được dựng.
    let built = 0
    app(question('08-05-p2b', 'spot').fixedCode, null, TABLE, undefined, { AccountPage: () => { built++; return null } }).visit('/account')
    expect(built).toBe(0)
  })

  test('rèn: s5c, p3a, p3d', () => {
    const guard = ['function RequireUser() {', '  const user = useUser();', "  const q = encodeURIComponent('/account');", ...fill('08-05-p3a'), '}']
    const table = ['<Route path="/login" element={<LoginPage />} />', ...fill('08-05-p3d')]
    const a = app(guard, null, table)
    expect(a.visit('/account')).toContain('Login')
    expect(a.b.stack).toEqual(['/', '/login?next=%2Faccount'])
    expect(app(guard, an, table).visit('/account')).toContain('Account')
    expect(run([], { Navigate: 'nav' }, fill('08-05-s5c').join('\n'))).toMatchObject({ props: { to: '/login', replace: true } })
  })
})
