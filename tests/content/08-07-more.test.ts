import { transformSync } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w08/08-07'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const fill = (id: string, tokens?: string[]) => {
  const q = question(id, 'forge')
  const use = tokens ?? q.accepts[0]!
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => use[i++]!))
}

const PAGE = 'https://shop.example/account'
/** Như trình duyệt: cất gì vào cũng hoá thành chữ, chưa cất thì ra null. */
const storage = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: unknown) => void m.set(String(k), String(v)), all: () => JSON.stringify([...m]) }
}
/** fetch của trang: đường ngắn đi theo địa chỉ của trang, và ghi lại mọi lá thư. */
const net = (answer: (u: URL) => Response) => {
  const sent: URL[] = []
  return { sent, fetch: async (u: string) => { const url = new URL(u, PAGE); sent.push(url); return answer(url) } }
}
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status })

describe('8.7 lời gọi API', () => {
  test('p1a, m2, m5: localhost đi tới máy khách', async () => {
    const q = question('08-07-p1a', 'spot')
    const host = async (code: string[]) => {
      const n = net(() => json({ name: 'An' }))
      await runCode(code, { fetch: n.fetch }, 'await loadMe()')
      return n.sent[0]!.host
    }
    expect([await host(q.code), await host(q.fixedCode)]).toEqual(['localhost:3001', 'shop.example'])
    const forged = async (status: number, tokens?: string[]) => { const n = net(() => json({}, status)); await runCode(fill('08-07-m5', tokens), { fetch: n.fetch }); return n.sent[0]!.href }
    expect(await forged(200)).toBe('https://shop.example/api/me')
    await expect(forged(500)).rejects.toThrow('lỗi')
    expect(await forged(500, ["'localhost/api/me'", 'json'])).toBe('https://shop.example/localhost/api/me')
  })
  test('p1b, s5d: tải cả kho, món ở trang sau thì mất', async () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ id: `i${i}` }))
    const n = net((u) => { const id = u.pathname.split('/')[3]; return json(id ? items.find((x) => x.id === id) : items.slice(0, 20)) })
    const q = question('08-07-p1b', 'spot')
    const load = (code: string[], id: string) => runCode(code, { fetch: n.fetch }, `await loadItem('${id}')`)
    expect([await load(q.code, 'i3'), await load(q.code, 'i25'), await load(q.fixedCode, 'i25')]).toEqual([{ id: 'i3' }, undefined, { id: 'i25' }])
    const s = question('08-07-s5d', 'spot')
    const shown: unknown[] = []
    for (const code of [s.code, s.fixedCode]) await runCode(code, { fetch: n.fetch, id: 'i3', show: (x: unknown) => void shown.push(x) })
    expect(shown).toEqual([{ id: 'i3' }, { id: 'i3' }])
    expect(n.sent.slice(-2).map((u) => u.pathname)).toEqual(['/api/items', '/api/items/i3'])
  })
  test('p1g: thẻ a trong app', () => {
    const q = question('08-07-p1g', 'spot')
    const Link = ({ to, children }: { to: string; children?: React.ReactNode }) => createElement('i', { title: to }, children)
    const draw = (code: string[]) => {
      const js = transformSync(`${code.join('\n')}\nreturn_(Shop)`, { loader: 'jsx', jsx: 'transform', jsxFactory: 'h' }).code
      let Shop: React.FC<{ items: object[] }> = () => null
      new Function('h', 'Link', 'useSearchParams', 'return_', js)(createElement, Link, () => [new URLSearchParams('q=ca')], (x: typeof Shop) => { Shop = x })
      return renderToStaticMarkup(createElement(Shop, { items: [{ id: 'cap', name: 'cap' }, { id: 'hood', name: 'hood' }] }))
    }
    expect([draw(q.code), draw(q.fixedCode)]).toEqual(['<a href="/i/cap">cap</a>', '<i title="/i/cap">cap</i>'])
  })
})

describe('8.7 đăng nhập', () => {
  test('p1c: 401 mà vẫn được cho vào', async () => {
    const q = question('08-07-p1c', 'spot')
    const go = async (code: string[]) => {
      const sessionStorage = storage()
      const did: string[] = []
      const n = net(() => json({ error: { code: 'BAD' } }, 401))
      await runCode(code, { fetch: n.fetch, sessionStorage, navigate: (p: string) => void did.push(p), showError: () => void did.push('báo lỗi') }, "await signIn('')")
      return [did.join(), sessionStorage.getItem('t')]
    }
    expect([await go(q.code), await go(q.fixedCode)]).toEqual([['/account', 'undefined'], ['báo lỗi', null]])
  })
  test('p1f: mật khẩu nằm lại trong ngăn', async () => {
    const q = question('08-07-p1f', 'spot')
    const kept = async (code: string[]) => {
      const ls = storage()
      await runCode(code, { signIn: async () => ({ token: 'abc' }), mail: 'an', pass: 'bi-mat', next: '/', BAD: '', setError: () => {}, navigate: () => {}, safeNext: (x: string) => x, saveSession: (s: unknown) => ls.setItem('s', JSON.stringify(s)) }, 'await onSubmit()')
      return ls.all().includes('bi-mat')
    }
    expect([await kept(q.code), await kept(q.fixedCode)]).toEqual([true, false])
  })
  test('m3: tự phong admin', async () => {
    const q = question('08-07-m3', 'spot')
    const opened = async (code: string[]) => {
      let n = 0
      const localStorage = storage()
      localStorage.setItem('role', 'admin')
      await runCode(code, { sessionStorage: storage(), localStorage, loadMe: async () => ({ role: 'customer' }), showAdmin: () => { n++ } })
      return n
    }
    expect([await opened(q.code), await opened(q.fixedCode)]).toEqual([1, 0])
  })
  test('p1d, p2e: đóng gói, nén rồi vẫn đọc được', () => {
    const q = question('08-07-p1d', 'spot')
    const pack = (code: string[]) => transformSync(`${code.join('\n')}\nexport { ${code.some((l) => l.includes('fillDemo')) ? 'fillDemo' : 'clearForm'} }`, { minify: true, format: 'esm' }).code
    expect([pack(q.code).includes('an-demo'), pack(q.fixedCode).includes('demo')]).toEqual([true, false])
  })
  const users: Record<string, { pass: string }> = { 'an@x.vn': { pass: 'dung' } }
  const passOk = (u: { pass: string }, p: string) => u.pass === p
  const BAD = 'Sai email hoặc mật khẩu'
  type Res = { status: (n: number) => { json: (x: unknown) => void } }
  const no = (res: Res, why: string) => res.status(401).json({ error: why })
  const ask = async (setup: (app: ReturnType<typeof quietExpress>) => void) => {
    const app = quietExpress()
    app.use((await import('express')).default.json())
    setup(app)
    return withServer(app, async (send) => {
      const post = async (email: string, pass: string) => { const r = await send('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, pass }) }); return `${r.status} ${r.text}` }
      return { lạ: await post('la@x.vn', 'x'), sai: await post('an@x.vn', 'x'), đúng: await post('an@x.vn', 'dung') }
    })
  }
  test('p1e, m1, s5c, p3d, p3g: hai kiểu sai một câu', async () => {
    const q = question('08-07-p1e', 'spot')
    const names = ['app', 'users', 'passOk', 'no', 'BAD', 'makeToken']
    const run = (code: string[]) => ask((app) => void new Function(...names, code.join('\n'))(app, users, passOk, no, BAD, () => 've'))
    const forged = (tokens?: string[]) => run(["app.post('/api/login', (req, res) => {", '  const { email, pass } = req.body;', ...fill('08-07-p3d', tokens), '});'])
    const bad = await run(q.code)
    expect(bad.lạ).not.toBe(bad.sai)
    for (const r of [await run(q.fixedCode), await forged()]) {
      expect(r.lạ).toBe(r.sai)
      expect(r.sai).toMatch(/^401 .*Sai email hoặc mật khẩu/)
      expect(r.đúng).toContain('"token":"ve"')
    }
    expect((await forged(['&&', '401'])).sai).toMatch(/^200/)
    expect(q.fixedCode[2]!.trim()).toBe(fill('08-07-s5c')[0])
  })
  test('p3c, s6d', async () => {
    const go = async (ok: boolean) => {
      const did: string[] = []
      await runCode([`await (async () => {`, ...fill('08-07-p3c'), '})();'], {
        login: async () => json({ token: 'abc' }, ok ? 200 : 401), email: '', pass: '', next: 'https://evil.example', BAD,
        setError: (x: string) => void did.push(x), saveToken: (t: string) => void did.push(`cất ${t}`), safeNext: () => '/', navigate: (p: string) => void did.push(p),
      })
      return did
    }
    expect([await go(false), await go(true)]).toEqual([[BAD], ['cất abc', '/']])
    const did: unknown[] = []
    await runCode(fill('08-07-s6d'), { me: { token: 'abc' }, pass: 'bi-mat', next: 'https://evil.example', safeNext: () => '/', saveSession: (x: unknown) => void did.push(x), navigate: (x: unknown) => void did.push(x) })
    expect(did).toEqual([{ token: 'abc' }, '/'])
  })
  test.each(['08-07-m6', '08-07-p3a', '08-07-p3b', '08-07-s5e', '08-07-s6b'])('%s in đúng', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { localStorage: storage(), sessionStorage: storage(), console: { log: (x: unknown) => void out.push(String(x)) } })
    expect(out).toEqual(q.reveal)
    expect(q.answer.replace('chữ ', '')).toBe(out.join(', '))
  })
})
