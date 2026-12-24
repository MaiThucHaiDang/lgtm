import type { ComponentType } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w06/06-03'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)

/** Bấm nút duy nhất trong component `times` lần, trả về trang và những gì Console in ra. */
async function press(code: string[], times: number) {
  const log: string[] = []
  const name = code[0]!.match(/function (\w+)/)![1]!
  const p = await mount(h(run<ComponentType>(code, { console: { log: (x: unknown) => void log.push(String(x)) } }, name)))
  for (let i = 0; i < times; i++) await p.click(p.all('button')[0]!.textContent)
  return { p, log, text: () => p.all('button')[0]!.textContent }
}

/** Chạy hàm trong đề với state `old`; xem hàm set nhận gì. */
function act(code: string[], name: string, setter: string, state: string, old: unknown, ...args: unknown[]) {
  const got: unknown[] = []
  const before = JSON.stringify(old)
  const f = run<(...a: unknown[]) => void>(code, { [state]: old, [setter]: (x: unknown) => void got.push(x) }, name)
  f(...args)
  return { next: got[0], same: got[0] === old, dirty: JSON.stringify(old) !== before }
}

describe('6.3 đòn nào xuyên qua tượng', () => {
  test.each([['06-03-p1a', 1], ['06-03-p1b', 2], ['06-03-p1c', 1], ['06-03-p1f', 1], ['06-03-p1g', 1], ['06-03-p1h', 1], ['06-03-s6a', 2], ['06-03-s6b', 1]] as const)('%s', async (id, times) => {
    const q = question(id, 'trace')
    const r = await press(q.code!, times)
    expect(r.text()).toBe(q.answer)
    expect(r.p.warnings).toEqual([])
    expect(r.p.errors).toEqual([])
  })
  test('p1d sửa lén rồi lộ ra khi gõ chữ', async () => {
    const q = question('06-03-p1d', 'trace')
    const { p } = await press(q.code!, 1)
    expect(p.texts('p')).toEqual(['Giỏ: 0'])
    await p.type('a')
    expect(p.texts('p')).toEqual([q.answer])
  })
  test('p1e n vẫn là ảnh cũ', async () => {
    const q = question('06-03-p1e', 'trace')
    const r = await press(q.code!, 1)
    expect(r.log).toEqual([q.answer])
    expect(r.text()).toBe('1')
  })
  test('viết bằng công thức thì cộng dồn', async () => {
    const code = question('06-03-p1f', 'trace').code!.map((l) => l.replace('setN(n + 1)', 'setN((x) => x + 1)'))
    expect((await press(code, 1)).text()).toBe('3')
  })
})

describe('6.3 sửa lén và làm mới', () => {
  const cart = () => [{ id: 1, price: 9, qty: 1 }, { id: 2, price: 5, qty: 1 }]
  const cases = [
    ['06-03-m7', 'add', 'setCart', 'cart', () => ({ n: 0 }), []],
    ['06-03-p2a', 'addToCart', 'setCart', 'cart', () => ({}), [{ id: 'cap' }]],
    ['06-03-p2b', 'addNote', 'setNotes', 'notes', () => ['a'], ['b']],
    ['06-03-p2c', 'sortByPrice', 'setItems', 'items', cart, []],
    ['06-03-p2d', 'remove', 'setCart', 'cart', cart, [1]],
    ['06-03-p2h', 'clearAll', 'setCart', 'cart', cart, []],
    ['06-03-s5e', 'like', 'setPost', 'post', () => ({ tim: 0 }), []],
    ['06-03-s6c', 'flip', 'setSongs', 'songs', () => ['a', 'b'], []],
  ] as const
  test.each(cases)('%s đưa lại object cũ; bản sửa đưa object mới, cùng nội dung', (id, name, set, state, make, args) => {
    const q = question(id, 'spot')
    const bad = act(q.code, name, set, state, make(), ...args)
    const good = act(q.fixedCode, name, set, state, make(), ...args)
    expect([bad.same, bad.dirty]).toEqual([true, true])
    expect([good.same, good.dirty]).toEqual([false, false])
    expect(good.next).toEqual(bad.next)
  })
  test.each([
    ['06-03-p2e', 'plusOne', 'setCart', 'cart', cart, 2],
    ['06-03-p2f', 'setCity', 'setUser', 'user', () => ({ name: 'An', address: { road: 'A', city: 'Vinh' } }), 'Huế'],
  ] as const)('%s object mới nhưng ruột cũ bị sửa', (id, name, set, state, make, arg) => {
    const q = question(id, 'spot')
    const bad = act(q.code, name, set, state, make(), arg)
    const good = act(q.fixedCode, name, set, state, make(), arg)
    expect([bad.same, bad.dirty]).toEqual([false, true])
    expect([good.same, good.dirty]).toEqual([false, false])
    expect(good.next).toEqual(bad.next)
  })
  test('p2g gán vào const', async () => {
    const q = question('06-03-p2g', 'spot')
    const page = (code: string[]) => ['function P() {', ...code, '  return <button onClick={() => add(1)}>{cart.length}</button>;', '}']
    await expect(press(page(q.code), 1)).rejects.toThrow('Assignment to constant variable')
    expect((await press(page(q.fixedCode), 1)).text()).toBe('1')
  })
  test('sửa đúng thì trang vẽ lại thật', async () => {
    const page = (code: string[]) => ['function P() {', '  const [cart, setCart] = useState([{ id: 1 }, { id: 2 }]);', ...code, '  return <button onClick={() => remove(1)}>{cart.length}</button>;', '}']
    const q = question('06-03-p2d', 'spot')
    expect((await press(page(q.code), 1)).text()).toBe('2')
    expect((await press(page(q.fixedCode), 1)).text()).toBe('1')
  })
})

describe('6.3 đúc tượng mới', () => {
  const forge = (id: string, set: string, scope: Record<string, unknown>) => {
    let got: unknown
    const before = JSON.stringify(scope)
    run(fill(id), { ...scope, [set]: (x: unknown) => { got = x } })
    expect(JSON.stringify(scope)).toBe(before)
    return got
  }
  test('p3a … p3e, s5d, s6d', () => {
    let got: unknown
    run<(x: string) => void>(fill('06-03-p3a'), { cart: ['a'], setCart: (x: unknown) => { got = x } }, 'add')('b')
    expect(got).toEqual(['a', 'b'])
    expect(forge('06-03-p3b', 'setCart', { cart: [{ id: 1, qty: 1 }, { id: 2, qty: 1 }], id: 2 })).toEqual([{ id: 1, qty: 1 }, { id: 2, qty: 2 }])
    expect(forge('06-03-p3c', 'setCart', { cart: [{ id: 1 }, { id: 2 }], id: 2 })).toEqual([{ id: 1 }])
    expect(forge('06-03-p3d', 'setCart', { cart: { a: 1 }, item: { id: 'b' } })).toEqual({ a: 1, b: { id: 'b' } })
    expect(forge('06-03-p3e', 'setUser', { user: { name: 'An', address: { road: 'A', city: 'Vinh' } }, city: 'Huế' })).toEqual({ name: 'An', address: { road: 'A', city: 'Huế' } })
    expect(forge('06-03-s5d', 'setNotes', { notes: ['a'], tin: 'b' })).toEqual(['a', 'b'])
    expect(forge('06-03-s6d', 'setJobs', { jobs: [{ id: 1 }, { id: 2 }], id: 1 })).toEqual([{ id: 1, done: true }, { id: 2 }])
  })
  test('m2, s5b, s6f, m4, m6', () => {
    const says = (code: string[]) => { const out: string[] = []; run(code, { console: { log: (x: unknown) => void out.push(String(x)) } }); return out.join() }
    for (const id of ['06-03-m2', '06-03-s5b']) expect(says(question(id, 'trace').code!)).toBe(question(id, 'trace').answer)
    const user = { address: { city: 'Vinh' } }
    const moi = { ...user }
    moi.address.city = 'Huế'
    expect(user.address.city).toBe('Huế')
    const made = question('06-03-m4', 'parry').options.map((o) => {
      const cart = ['áo']
      const r = run<unknown>([], { cart }, o.startsWith('const') ? 'cart' : o)
      return [r !== cart && Array.isArray(r) && r.includes('mũ'), cart.length]
    })
    expect(made).toEqual([[true, 1], [false, 2], [false, 2], [false, 1]])
    expect(run([], { cart: [{ id: 7 }, { id: 8 }] }, question('06-03-m6', 'parry').answer)).toEqual([{ id: 8 }])
  })
  test('p3f, p3g, s6e đúng như lời giải', () => {
    const set: unknown[] = []
    const cart = Object.assign(['a'], { items: [] as string[] })
    const scope = { cart, item: 'b', id: 'a', setCart: (x: unknown) => void set.push(x) }
    run([question('06-03-p3f', 'oral').line], scope)
    run([question('06-03-p3g', 'oral').line], scope)
    run([question('06-03-s6e', 'oral').line], { ...scope, cart: [{ id: 'a' }, { id: 'c' }] })
    expect(set[0]).toEqual(['a', 'b'])
    expect(set[1]).toBe(cart)
    expect(set[2]).toEqual([{ id: 'c' }])
  })
})
