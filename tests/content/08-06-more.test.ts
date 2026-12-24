import type { RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w08/08-06'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

/** Ngăn chứa theo đúng chuẩn Web Storage: giá trị là chuỗi, không có thì null. */
class Box {
  private map = new Map<string, string>()
  setItem(k: string, v: unknown) { this.map.set(k, String(v)) }
  getItem(k: string) { return this.map.get(k) ?? null }
  removeItem(k: string) { this.map.delete(k) }
}
type Fns = Record<string, (x?: unknown) => unknown>
/** Trình duyệt tí hon: localStorage chung, mỗi tab một sessionStorage, F5 là chạy lại code. */
class Chrome {
  local = new Box()
  out: string[] = []
  constructor(private code: string[], private extra: Record<string, unknown> = {}) {}
  tab() {
    const session = new Box()
    const load = (): Fns => {
      const src = this.code.map((l) => l.replace(/^export /, ''))
      const names = src.flatMap((l) => l.match(/^function (\w+)/)?.[1] ?? [])
      const scope = {
        sessionStorage: session, localStorage: this.local, navigate: () => {}, ...this.extra,
        console: { log: (...x: unknown[]) => void this.out.push(x.map(String).join(' ')) },
      }
      return new Function(...Object.keys(scope), `${src.join('\n')}\nreturn { ${names.join(', ')} }`)(...Object.values(scope)) as Fns
    }
    const tab = { page: load(), f5: () => { tab.page = load() } }
    return tab
  }
}
const START = ['function start() {', '  console.log(box.getItem("token") ?? sessionStorage.getItem("t"));', '}']

describe('8.6 còn hay mất', () => {
  test.each(['08-06-s6a', '08-06-p2a'])('%s: đăng nhập, F5', (id) => {
    const q = question(id, 'trace')
    const c = new Chrome(q.code!)
    const t = c.tab()
    t.page.signIn!()
    t.f5()
    t.page.start!()
    expect(c.out).toEqual([q.answer])
  })
  test.each(['08-06-s6b', '08-06-p2b', '08-06-p2c'])('%s: đăng nhập, sang tab mới', (id) => {
    const q = question(id, 'trace')
    const c = new Chrome(q.code!)
    c.tab().page.signIn!()
    c.tab().page.start!()
    expect(c.out).toEqual([q.answer])
  })
  test('p2d đăng xuất chỉ buông tay', () => {
    const q = question('08-06-p2d', 'trace')
    const c = new Chrome(q.code!)
    const t = c.tab()
    t.page.signIn!()
    t.page.signOut!()
    t.f5()
    t.page.start!()
    expect(c.out).toEqual([q.answer])
  })
  test('p2h đăng xuất ở tab 1, F5 ở tab 2', () => {
    const q = question('08-06-p2h', 'trace')
    const c = new Chrome(q.code!)
    const [one, two] = [c.tab(), c.tab()]
    one.page.signIn!()
    one.page.signOut!()
    two.f5()
    two.page.start!()
    expect(c.out).toEqual([q.answer])
  })
  test.each(['08-06-m6', '08-06-s5d', '08-06-p2e'])('%s chạy thẳng', (id) => {
    const q = question(id, 'trace')
    const c = new Chrome(q.code!)
    c.tab()
    expect(c.out).toEqual([q.answer])
  })
  test('p2g token trong storage không tự đi theo thư', async () => {
    const q = question('08-06-p2g', 'trace')
    const app = quietExpress()
    const me: RequestHandler = (req, res) => void res.status(req.headers.authorization ? 200 : 401).end()
    app.get('/api/me', me)
    await withServer(app, async (send) => {
      const out: string[] = []
      const run = new Function('sessionStorage', 'fetch', 'console', `return (async () => { ${q.code!.join('\n')} })()`)
      await run(new Box(), send, { log: (x: unknown) => out.push(String(x)) })
      expect(out).toEqual([q.answer])
      expect((await send('/api/me', { headers: { Authorization: 'Bearer abc' } })).status).toBe(200)
    })
  })
})

describe('8.6 soi ngăn kho', () => {
  test('s5f, p3d: đăng xuất bỏ nhầm nhãn, nhầm chỗ', () => {
    const left = (code: string[], key: string) => {
      const c = new Chrome([...(code[0]!.startsWith('const box') ? [] : ['const box = sessionStorage;']), ...code, ...START])
      const t = c.tab()
      t.page.signIn!('abc')
      t.page.signOut!()
      t.f5()
      t.page.start!()
      return [key, c.out[0]]
    }
    for (const id of ['08-06-s5f', '08-06-p3d']) {
      const q = question(id, 'spot')
      expect(left(q.code, id)).toEqual([id, 'abc'])
      expect(left(q.fixedCode, id)).toEqual([id, 'null'])
    }
  })
  test('p3b localStorage sống qua đóng tab', () => {
    const q = question('08-06-p3b', 'spot')
    const next = (code: string[]) => {
      const c = new Chrome([...code, ...START])
      c.tab().page.saveToken!('abc')
      c.tab().page.start!()
      return c.out[0]
    }
    expect([next(q.code), next(q.fixedCode)]).toEqual(['abc', 'null'])
  })
  test('p3a quên đọc ngăn lúc khởi động', () => {
    const q = question('08-06-p3a', 'spot')
    // useState ở lần vẽ đầu: gọi hàm khởi tạo nếu được đưa hàm.
    const useState = (x: unknown) => [typeof x === 'function' ? (x as () => unknown)() : x, () => {}]
    const after = (code: string[]) => {
      const t = new Chrome(code, { useState }).tab()
      ;(t.page.useToken!() as { signIn: (v: string) => void }).signIn('abc')
      t.f5()
      return (t.page.useToken!() as { token: unknown }).token
    }
    expect([after(q.code), after(q.fixedCode)]).toEqual([null, 'abc'])
  })
  test('s6c mật khẩu nằm lại trong ngăn', async () => {
    const q = question('08-06-s6c', 'spot')
    const kept = async (code: string[]) => {
      const box = new Box()
      await new Function('box', 'login', 'email', 'pw', `${code.join('\n')}\nreturn onSubmit()`)(box, async () => 'abc', 'an@example.com', 'bi-mat')
      return [box.getItem('token'), box.getItem('pw')]
    }
    expect([await kept(q.code), await kept(q.fixedCode)]).toEqual([['abc', 'bi-mat'], ['abc', null]])
  })
  test('p3c cờ HttpOnly trong thư trả lời của Express', async () => {
    const q = question('08-06-p3c', 'spot')
    const header = async (code: string[]) => {
      const app = quietExpress()
      app.get('/', new Function('WEEK', 'sid', `return (req, res) => { ${code.join('\n')} res.end() }`)(604800000, 'abc') as RequestHandler)
      const server = app.listen(0, '127.0.0.1')
      await new Promise((r) => server.once('listening', r))
      const got = (await fetch(`http://127.0.0.1:${(server.address() as { port: number }).port}/`)).headers.get('set-cookie')!
      server.close()
      return [/HttpOnly/.test(got), /SameSite=Lax/.test(got)]
    }
    expect([await header(q.code), await header(q.fixedCode)]).toEqual([[false, true], [true, true]])
  })
})
