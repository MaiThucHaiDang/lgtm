import { transformSync } from 'esbuild'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w08/08-02'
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

type Init = string | Record<string, string> | URLSearchParams
/** Thanh địa chỉ và lịch sử tí hon, đúng nghĩa của useSearchParams trong React Router: mặc định thêm mục, replace thì viết đè, và thay cả query. */
class Bar {
  stack: string[]
  constructor(...stack: string[]) { this.stack = stack }
  get now() { return this.stack.at(-1)! }
  back() { this.stack.pop() }
  hook = () => {
    const [path, query] = this.now.split('?')
    const set = (next: Init, opt?: { replace?: boolean }) => {
      if (opt?.replace) this.stack.pop()
      this.stack.push(`${path}?${new URLSearchParams(next)}`)
    }
    return [new URLSearchParams(query), set] as const
  }
}
function run(code: string[], scope: Record<string, unknown>, out = 'undefined') {
  const js = transformSync(`${code.join('\n')}\nreturn_(${out})`, { loader: 'jsx', jsxFactory: 'h' }).code
  let got: unknown
  const h = (tag: unknown, props: unknown) => ({ tag, props })
  const names = { h, List: 'List', useState: (x: unknown) => [x, () => {}], return_: (x: unknown) => { got = x }, ...scope }
  new Function(...Object.keys(names), js)(...Object.values(names))
  return got
}

describe('8.2 lần theo dấu lịch sử', () => {
  test.each(all.filter((q) => q.kind === 'trace').map((q) => q.id))('%s in đúng', (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    run(q.code!, { console: { log: (x: unknown) => void out.push(String(x)) } })
    expect(out).toEqual([q.answer])
  })
  test('m1 path và query của một địa chỉ', () => {
    const u = new URL('/pitches/7?date=2026-12-24', 'https://shop.example')
    expect([u.pathname, u.search]).toEqual([question('08-02-m1', 'parry').answer, '?date=2026-12-24'])
  })
})

describe('8.2 vẽ lại bản đồ', () => {
  test('s5e, p3a: cất ở useState thì link và Back đều mất', () => {
    const seen = (code: string[], url: string) => {
      const got: unknown[] = []
      ;(run(code, { useSearchParams: new Bar(url).hook, useProducts: (x: unknown) => { got.push(x); return [] } }, 'Shop') as () => unknown)()
      return got[0]
    }
    const s = question('08-02-s5e', 'spot')
    expect([seen(s.code, '/?q=cap'), seen(s.fixedCode, '/?q=cap'), seen(s.fixedCode, '/')]).toEqual(['', 'cap', ''])
    const p = question('08-02-p3a', 'spot')
    expect([seen(p.code, '/?size=M'), seen(p.fixedCode, '/?size=M'), seen(p.fixedCode, '/')]).toEqual(['all', 'M', 'all'])
  })

  /** Gõ từng chữ, mỗi lần gõ là một lần vẽ lại; trả về lịch sử. */
  const type = (word: string, press: (bar: Bar, text: string) => void) => {
    const bar = new Bar('/', '/search')
    for (let i = 1; i <= word.length; i++) press(bar, word.slice(0, i))
    return bar
  }
  test('p3b, s6c, m4: thiếu replace thì mỗi phím một mục', () => {
    const box = (code: string[]) => type('cap', (bar, value) => {
      const el = (run(code, { useSearchParams: bar.hook }, 'SearchBox') as () => { props: { onChange: (e: unknown) => void } })()
      el.props.onChange({ target: { value } })
    })
    const plain = (code: string[]) => type('hoodie', (bar, text) => (run(code, { useSearchParams: bar.hook }, 'onType') as (t: string) => void)(text))
    const p = question('08-02-p3b', 'spot')
    expect(box(p.code).stack).toEqual(['/', '/search', '/search?q=c', '/search?q=ca', '/search?q=cap'])
    const good = box(p.fixedCode)
    expect(good.stack).toEqual(['/', '/search?q=cap'])
    good.back()
    expect(good.now).toBe('/')
    const s = question('08-02-s6c', 'spot')
    expect([plain(s.code).stack.length - 2, plain(s.fixedCode).stack.length - 2]).toEqual([6, 0])
    expect(plain(fill('08-02-p3e')).stack).toEqual(['/', '/search?q=hoodie'])
  })
  test('s5d, p3g một dòng setParams có replace', () => {
    for (const line of [fill('08-02-s5d')[0]!, question('08-02-p3g', 'oral').line]) {
      const bar = new Bar('/', '/search')
      run([line], { setParams: bar.hook()[1], q: 'cap' })
      expect(bar.stack).toEqual(['/', '/search?q=cap'])
    }
  })
  test('p3c số điện thoại lộ trên link', () => {
    const q = question('08-02-p3c', 'spot')
    const url = (code: string[]) => (run(code, {}, 'toUrl') as (v: unknown, f: unknown) => string)({ q: 'cap', sort: 'price', page: '1' }, { phone: '0900' })
    expect(url(q.code)).toContain('phone=0900')
    expect(url(q.fixedCode)).toBe('/products?q=cap&sort=price&page=1')
  })
  test('p3d, s6d sang trang 2 mà giữ chữ đang tìm', () => {
    const go = (code: string[], call: string) => {
      const bar = new Bar('/?q=cap')
      const [params, setParams] = bar.hook()
      run([...code, call], call ? { useSearchParams: bar.hook } : { params, setParams })
      return bar.now
    }
    const q = question('08-02-p3d', 'spot')
    expect([go(q.code, 'goPage(2)'), go(q.fixedCode, 'goPage(2)')]).toEqual(['/?page=2', '/?q=cap&page=2'])
    expect(go(fill('08-02-s6d'), '')).toBe('/?q=cap&page=2')
  })
  test('p3f path cho một món, query cho cách xếp', () => {
    expect(run(fill('08-02-p3f'), { p: { id: 'cap' } }, '[one, list]')).toEqual(['/products/cap', '/products?sort=price'])
  })
})
