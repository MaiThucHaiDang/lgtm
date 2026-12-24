import { useState, type ReactNode } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w06/06-05'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
interface Item { id: string; name: string; size?: string; photo?: string }
const item = (name: string, id = name): Item => ({ id, name })
const [AO, CAP, MU, KHAN] = ['Áo', 'Cap', 'Mũ', 'Khăn'].map((n) => item(n)) as [Item, Item, Item, Item]

/** Thẻ tự nhớ đang mở hay đóng: bấm vào tên thì đổi. */
function Row({ name }: { name: string }) {
  const [open, setOpen] = useState(false)
  return h('li', null, h('button', { onClick: () => setOpen(!open) }, name), open && h('i', null, name))
}
/** Ô nhập tự nhớ chữ đang gõ. */
function Box() {
  const [text, setText] = useState('')
  return h('input', { value: text, onChange: (e: { target: { value: string } }) => setText(e.target.value) })
}
/** Vẽ đoạn `x.map(…)` trong đề với một danh sách. */
const draw = (code: string[], name: string, items: unknown, scope: Record<string, unknown> = {}, tag = 'div'): ReactNode => {
  const src = code.filter((l) => !l.startsWith('//'))
  const jsx = src[0]!.startsWith('<') || src[0]!.startsWith('{') ? ['<>', ...src, '</>'] : src
  return h(tag, null, run<ReactNode>([], { Row, Kid: Row, Box, [name]: items, ...scope }, jsx.join('\n')))
}

/** Mở một thẻ, đổi danh sách, xem thẻ nào đang mở. */
async function after(code: string[], name: string, before: Item[], open: string, ...then: Item[][]) {
  const p = await mount(draw(code, name, before))
  await p.click(open)
  expect(p.texts('i')).toEqual([open])
  for (const next of then) await p.draw(draw(code, name, next))
  return p.texts('i').join(' và ') || 'Không thẻ nào'
}

describe('6.5 mặt nạ nhảy sang ai', () => {
  const three = [AO, CAP, MU]
  test.each([
    ['06-05-m4', 'Áo', three, [[AO, MU]]],
    ['06-05-p1a', 'Cap', three, [[CAP, MU]]],
    ['06-05-p1b', 'Mũ', three, [[CAP, MU]]],
    ['06-05-p1c', 'Cap', three, [[CAP]]],
    ['06-05-p1d', 'Áo', [AO, CAP], [[KHAN, AO, CAP]]],
    ['06-05-p1e', 'Áo', three, [[MU, CAP, AO]]],
    ['06-05-p1f', 'Cap', [AO, CAP], [[AO, CAP, MU]]],
    ['06-05-p1g', 'Cap', three, [[MU], three]],
    ['06-05-p1h', 'Cap', three, [three]],
  ] as const)('%s', async (id, open, before, then) => {
    const q = question(id, 'trace')
    expect(await after(q.code!, 'items', [...before], open, ...then.map((x) => [...x]))).toBe(q.answer)
  })
  test('s5d, s6a', async () => {
    const [an, bi] = [item('An'), item('Bi')]
    expect(await after(question('06-05-s5d', 'trace').code!, 'kids', [an, bi], 'Bi', [bi])).toBe('Bi')
    expect(await after(question('06-05-s6a', 'trace').code!, 'kids', [an, bi], 'An', [bi, an])).toBe('Bi')
  })
  test('m7, s5e, p2f: bản sai lệch, bản sửa giữ đúng', async () => {
    const ProductCard = ({ product }: { product: Item }) => h(Row, { name: product.name })
    for (const [id, name] of [['06-05-m7', 'products'], ['06-05-s5e', 'kids'], ['06-05-p2f', 'items']] as const) {
      const q = question(id, 'spot')
      const go = async (code: string[]) => {
        const p = await mount(draw(code, name, three, { ProductCard }))
        await p.click('Cap')
        await p.draw(draw(code, name, [CAP, MU], { ProductCard }))
        return p.texts('i')
      }
      expect(await go(q.code)).toEqual(id === '06-05-p2f' ? [] : ['Mũ'])
      expect(await go(q.fixedCode)).toEqual(['Cap'])
    }
  })
})

describe('6.5 lột mặt nạ giả', () => {
  const typed = async (one: ReactNode, two: ReactNode, at = 0) => {
    const p = await mount(one)
    await p.type('dở', at)
    await p.draw(two)
    return { typed: p.all('input').map((e) => e.value), p }
  }
  test('p2a xoá dòng đầu', async () => {
    const q = question('06-05-p2a', 'spot')
    const scope = { CartLine: Box, remove() {} }
    const go = (code: string[]) => typed(draw(code, 'cart', [AO, CAP, MU], scope), draw(code, 'cart', [CAP, MU], scope), 1)
    expect((await go(q.code)).typed).toEqual(['', 'dở'])
    expect((await go(q.fixedCode)).typed).toEqual(['dở', ''])
  })
  test('p2b, s6d Math.random() làm mất chữ', async () => {
    const q = question('06-05-p2b', 'spot')
    const go = (code: string[]) => typed(draw(code, 'notes', [AO, CAP], { NoteBox: Box }), draw(code, 'notes', [AO, CAP], { NoteBox: Box }))
    expect((await go(q.code)).typed).toEqual(['', ''])
    expect((await go(q.fixedCode)).typed).toEqual(['dở', ''])
    const line = ['notes.map((note) =>', question('06-05-s6d', 'oral').line, ')']
    expect((await go(line)).typed).toEqual(['', ''])
  })
  test('p2c, p2e, s6b, m6 nhắc thiếu key', async () => {
    const Card = ({ item: x }: { item: Item }) => h('b', null, x.name)
    for (const [id, name] of [['06-05-p2e', 'items'], ['06-05-s6b', 'songs']] as const) {
      const q = question(id, 'spot')
      // React chỉ nhắc một lần cho mỗi loại thẻ cha, nên mỗi câu dùng một thẻ cha riêng.
      expect((await mount(draw(q.code, name, [AO, CAP], { Card }, `x-${id}`))).warnings.join()).toContain('Each child in a list should have a unique "key" prop')
      expect((await mount(draw(q.fixedCode, name, [AO, CAP], { Card }))).warnings).toEqual([])
    }
    const c = question('06-05-p2c', 'spot')
    const list = (code: string[]) => mount(h(run<(p: { items: Item[] }) => ReactNode>(code, {}, 'List'), { items: [AO, CAP] }))
    expect((await list(c.code)).warnings.join()).toContain('unique "key" prop')
    expect((await list(c.fixedCode)).warnings).toEqual([])
  })
  test('p2d, s5f trùng key', async () => {
    const q = question('06-05-p2d', 'spot')
    const items = [item('Hoodie', 'h1'), item('Hoodie', 'h2')]
    const go = (code: string[]) => mount(h(run<(p: { items: Item[] }) => ReactNode>(code, { Row }, 'List'), { items }))
    expect((await go(q.code)).warnings.join()).toContain('two children with the same key')
    expect((await go(q.fixedCode)).warnings).toEqual([])
  })
  test('p2g id tạo lúc vẽ', async () => {
    const q = question('06-05-p2g', 'spot')
    const bad = run<(p: { names: string[] }) => ReactNode>(q.code, { Row: Box }, 'List')
    expect((await typed(h(bad, { names: ['a'] }), h(bad, { names: ['a'] }))).typed).toEqual([''])
    const good = run<(p: { rows: { id: string; n: string }[] }) => ReactNode>(q.fixedCode, { Row: Box }, 'List')
    const rows = [{ id: '1', n: 'a' }]
    expect((await typed(h(good, { rows }), h(good, { rows: [...rows] }))).typed).toEqual(['dở'])
  })
  test('p2h, s6f con không đọc được key', async () => {
    const q = question('06-05-p2h', 'spot')
    const go = (code: string[]) => mount(h('ul', null, h(run<(p: { item: Item }) => ReactNode>(code, {}, 'Row'), { key: 'a', item: AO })))
    const bad = await go(q.code)
    expect(bad.text()).toBe('[] Áo')
    expect(bad.warnings.join()).toContain('`key` is not a prop')
    expect((await go(q.fixedCode)).text()).toBe('[Áo] Áo')
  })
})

describe('6.5 dán tên', () => {
  test('p3a lọc rồi vẽ, thẻ mở vẫn đúng', async () => {
    const Card = ({ item: x }: { item: Item }) => h(Row, { name: x.name })
    const list = (q: string) => draw(fill('06-05-p3a'), 'products', [AO, CAP, MU], { q, Card })
    const p = await mount(list(''))
    await p.click('Cap')
    await p.draw(list('a'))
    expect([p.texts('button'), p.texts('i')]).toEqual([['Cap'], ['Cap']])
  })
  test('p3b hai cỡ một món', async () => {
    const cart = [{ ...AO, size: 'M' }, { ...AO, size: 'L' }]
    for (const tokens of question('06-05-p3b', 'forge').accepts) {
      const one = draw(fill('06-05-p3b', tokens), 'cart', cart, { Line: Box })
      const p = await mount(one)
      await p.type('dở', 1)
      await p.draw(draw(fill('06-05-p3b', tokens), 'cart', cart.slice(1), { Line: Box }))
      expect(p.warnings).toEqual([])
      expect(p.all('input').map((e) => e.value)).toEqual(['dở'])
    }
  })
  test('p3c đổi key thì form làm lại', async () => {
    const go = async (tokens?: string[]) => {
      const form = (id: string) => draw(fill('06-05-p3c', tokens), 'user', { id }, { EditForm: Box })
      const p = await mount(form('an'))
      await p.type('dở')
      await p.draw(form('bi'))
      return p.all('input')[0]!.value
    }
    expect(await go()).toBe('')
    expect(await go(['value', 'user.id'])).toBe('dở')
  })
  test('p3d, s6c id mới lúc thêm; length thì trùng', () => {
    let jobs: { id: string | number }[] = []
    const add = (tokens?: string[]) => run<(t: string) => void>(fill('06-05-p3d', tokens), { jobs, setJobs: (x: typeof jobs) => { jobs = x } }, 'add')('a')
    add(); add()
    expect(new Set(jobs.map((j) => j.id)).size).toBe(2)
    jobs = []
    for (let i = 0; i < 3; i++) add(['jobs.length', 'id'])
    jobs = jobs.slice(1)
    add(['jobs.length', 'id'])
    expect(new Set(jobs.map((j) => j.id)).size).toBe(2)
    let kids: object[] = []
    run<(n: string) => void>(fill('06-05-s6c'), { kids, setKids: (x: object[]) => { kids = x } }, 'join')('An')
    expect(kids).toEqual([{ id: expect.any(String), name: 'An' }])
  })
  test('p3e, s5b, p3f, p3g', async () => {
    const e = await mount(draw(fill('06-05-p3e'), 'items', [{ ...AO, photo: 'a.png' }, { ...CAP, photo: 'a.png' }]))
    expect([e.warnings, e.texts('b')]).toEqual([[], ['Áo', 'Cap']])
    expect(await after(fill('06-05-s5b'), 'kids', [AO, CAP], 'Cap', [CAP])).toBe('Cap')
    const ProductCard = ({ product }: { product: Item }) => h(Row, { name: product.name })
    const f = ['products.map((product) =>', question('06-05-p3f', 'oral').line, ')']
    const p = await mount(draw(f, 'products', [AO, CAP], { ProductCard, onAdd() {} }))
    await p.click('Cap')
    await p.draw(draw(f, 'products', [CAP], { ProductCard, onAdd() {} }))
    expect([p.texts('i'), p.warnings]).toEqual([['Cap'], []])
    const Named = ({ item: x }: { item: Item }) => h(Row, { name: x.name })
    const g = [question('06-05-p3g', 'oral').line]
    const r = await mount(draw(g, 'items', [AO, CAP, MU], { Row: Named }))
    await r.click('Cap')
    await r.draw(draw(g, 'items', [CAP, MU], { Row: Named }))
    expect([r.texts('i'), r.warnings]).toEqual([['Mũ'], []])
  })
})
