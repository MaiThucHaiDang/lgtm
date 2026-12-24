import type { ComponentType } from 'react'
import { describe, expect, test, vi } from 'vitest'
import level from '../../src/content/worlds/w07/07-03'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
const EMAIL = /^\S+@\S+\.\S+$/
/** Luật do ta tự viết trong bài: có tên thì hết lỗi tên, có email thì hết lỗi email. */
const check = (name: string, email = 'a@b.vn') => ({ ...(name === '' && { name: 'Nhập tên' }), ...(email === '' && { email: 'Nhập email' }) }) as Record<string, string>
const logged = (code: string[], scope = {}) => {
  const out: string[] = []
  run(code, { console: { log: (x: unknown) => out.push(String(x)) }, ...scope })
  return out.join(', ')
}

describe('7.3 thần cho ai qua', () => {
  test('p1c, p1f, s6b chạy thật', () => {
    for (const id of ['07-03-p1c', '07-03-p1f', '07-03-s6b']) expect(logged(question(id, 'trace').code!)).toBe(question(id, 'trace').answer)
  })
  test('p1e, s5c gom lỗi', () => {
    const e = run<object>(question('07-03-p1e', 'trace').code!, { name: 'An', email: 'an@', count: 0, EMAIL }, 'errors')
    expect(Object.keys(e).join(', ')).toBe(question('07-03-p1e', 'trace').answer)
    expect(e).toMatchObject({ email: 'Email sai' })
    expect(logged(question('07-03-s5c', 'trace').code!, { name: '', email: 'a@b.vn' })).toBe('1')
  })
  test('p1g, s5f chưa nộp thì chưa nhắc', async () => {
    const code = question('07-03-p1g', 'trace').code!
    for (const [src, n] of [[code, 0], [code.map((l) => l.replace('useState(false)', 'useState(true)')), 2]] as const) {
      const p = await mount(h(run<ComponentType>(['function P() {', ...src, '}'], {}, 'P')))
      expect(p.all('p').length).toBe(n)
    }
  })
  test('p1h, m3, p3g, p2d: tính lúc vẽ thì hết ngay', async () => {
    const [first, , ...view] = question('07-03-p1h', 'trace').code!
    const P = run<ComponentType<{ name: string; email: string }>>(['function P({ name, email }) {', 'const tried = true;', first!, `return <>${view.join('\n')}</>;`, '}'], { check }, 'P')
    const p = await mount(h(P, { name: '', email: '' }))
    expect(p.all('p').length).toBe(2)
    await p.draw(h(P, { name: 'An', email: '' }))
    expect(p.texts('p')).toEqual(['Nhập email'])
    const F = run<ComponentType>(['function F() {', "const [name, setName] = useState(''); const tried = true;", 'const doiTen = (e) => setName(e.target.value);', ...fill('07-03-p2d'), '}'], { check }, 'F')
    const f = await mount(h(F))
    expect(f.texts('i')).toEqual(['Nhập tên'])
    await f.type('An')
    expect(f.texts('i')).toEqual([''])
  })
})

describe('7.3 rèn ổ khoá', () => {
  test('p2a hai câu hỏi', () => {
    const errorOf = (email: string) => run<{ email?: string }>(['const errors = {};', ...fill('07-03-p2a')], { email, EMAIL }, 'errors').email
    expect(['', 'an@', 'an@example.com'].map(errorOf)).toEqual(['Nhập email', 'Email sai', undefined])
  })
  test('p2c thứ tự khi gửi', () => {
    for (const [errors, placed] of [[{ name: 'x' }, 0], [{}, 1]] as const) {
      const said: string[] = []
      const placeOrder = vi.fn()
      run<(e: unknown) => void>(fill('07-03-p2c'), { errors, placeOrder, setTried: (x: boolean) => said.push(`tried ${x}`) }, 'handleSubmit')({ preventDefault: () => said.push('khoan') })
      expect(said).toEqual(['khoan', 'tried true'])
      expect(placeOrder).toHaveBeenCalledTimes(placed)
    }
  })
  test('p2g, m-PHONE khoá hai đầu', () => {
    const PHONE = run<RegExp>(fill('07-03-p2g'), {}, 'PHONE')
    const other = run<RegExp>(question('07-03-p1f', 'trace').code!.slice(0, 1), {}, 'PHONE')
    expect(PHONE.source).toBe(other.source)
    expect(['0912345678', '0912345678abc', '912345678', ''].map((x) => PHONE.test(x))).toEqual([true, false, false, false])
    expect(/0\d{9}/.test('0912345678abc')).toBe(true)
  })
  test('p2h trim, s6d đếm lỗi', () => {
    const f = run<(n: string, c: number) => object>(fill('07-03-p2h'), {}, 'check')
    expect(f('  ', 0)).toEqual({ name: 'Nhập tên', cart: 'Giỏ trống' })
    expect(f('An', 1)).toEqual({})
    for (const [errors, n] of [[{}, 1], [{ a: 1 }, 0]] as const) {
      const datHang = vi.fn()
      run(['function gui() {', ...fill('07-03-s6d'), '}', 'gui();'], { errors, datHang })
      expect(datHang).toHaveBeenCalledTimes(n)
    }
  })
})

describe('7.3 khe cửa hở', () => {
  test('p3a, s5d lỗi cất trong state thì cũ', async () => {
    const q = question('07-03-p3a', 'spot')
    for (const [code, want] of [[q.code, 'Nhập tên'], [q.fixedCode, '']] as const) {
      const P = run<ComponentType>(['function P() {', "const [name, setName] = useState('');", ...code, 'return <div><input value={name} onChange={(e) => setName(e.target.value)} /><b onClick={submit}>gửi</b><i>{errors.name}</i></div>;', '}'], { check, placeOrder() {} }, 'P')
      const p = await mount(h(P))
      await p.click('gửi')
      expect(p.texts('i')).toEqual(['Nhập tên'])
      await p.type('An')
      expect(p.texts('i')).toEqual([want])
    }
  })
  test('p3b {} vẫn tính là đúng', () => {
    const q = question('07-03-p3b', 'spot')
    for (const [code, n] of [[q.code, 0], [q.fixedCode, 1]] as const) {
      const placeOrder = vi.fn()
      run<(e: unknown) => void>([...code], { check, name: 'An', email: 'a@b.vn', setTried() {}, placeOrder }, 'handleSubmit')({ preventDefault() {} })
      expect(placeOrder).toHaveBeenCalledTimes(n)
    }
  })
  test('p3c thiếu else thì ghi đè', () => {
    const q = question('07-03-p3c', 'spot')
    for (const [code, want] of [[q.code, 'Email sai'], [q.fixedCode, 'Nhập email']] as const) expect(run<{ email: string }>([...code], { email: '', EMAIL }, 'errors').email).toBe(want)
  })
  test('p3d, s6c bật tried sau return', () => {
    for (const [id, name] of [['07-03-p3d', 'handleSubmit'], ['07-03-s6c', 'gui']] as const) {
      const q = question(id, 'spot')
      for (const [code, n] of [[q.code, 0], [q.fixedCode, 1]] as const) {
        const setTried = vi.fn()
        run<(e: unknown) => void>([...code], { countErrors: () => 1, soLoi: 1, setTried, placeOrder() {}, datHang() {} }, name)({ preventDefault() {} })
        expect(setTried).toHaveBeenCalledTimes(n)
      }
    }
  })
})
