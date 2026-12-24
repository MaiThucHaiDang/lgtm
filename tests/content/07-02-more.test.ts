import type { AddressInfo } from 'node:net'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w07/07-02'
import { El, finder, h, mount, run } from './react-that'
import { quietExpress, runCode } from './helpers'
import { act, type FC } from 'react'

const { question, fill } = finder(level)
const isJsx = (l: string) => /^\s*</.test(l)
const STATES = ['name', 'email', 'phone', 'pin', 'done', 'error']
const cap = (x: string) => x[0]!.toUpperCase() + x.slice(1)

/** Gói đoạn code của đề thành một trang có đủ state mà đề coi là đã có. */
function page(code: string[]): string[] {
  if (/^function (Shop|Signup)/.test(code[0]!)) return code.map((l) => l.replace(/^function \w+/, 'function Page'))
  const start = code.findIndex((l) => isJsx(l) || l === 'return (')
  const logic = start < 0 ? code : code.slice(0, start)
  const view = start < 0 ? ['<form onSubmit={handleSubmit}>', '<input name="name" value={name} onChange={typeName} />', '</form>'] : code.slice(start).filter((l) => l !== 'return (' && l !== ');')
  const named = new Set(logic.flatMap((l) => l.match(/^(?:async )?(?:function|const) (\w+)/)?.[1] ?? []))
  const typers = STATES.filter((x) => !named.has(`type${cap(x)}`)).map((x) => `const type${cap(x)} = (e) => set${cap(x)}(e.target.value);`)
  // Đề ghi dở thẻ form thì đóng lại; đề chỉ có ô nhập thì bọc form vào.
  const text = view.join('\n')
  const form = !text.includes('<form') ? `<form onSubmit={handleSubmit}>${text}</form>` : text.includes('</form>') ? text : `${text}<input name="name" value={name} onChange={typeName} /></form>`
  return [
    'function Page() {',
    ...STATES.map((x) => `const [${x}, set${cap(x)}] = useState('');`),
    ...(code.some((l) => l.includes('[cart, setCart]')) ? [] : ['const [cart, setCart] = useState(0);']),
    ...typers,
    ...(named.has('handleSubmit') ? [] : ['const handleSubmit = undefined;']),
    ...logic,
    `return <div><button id="add" onClick={() => setCart(cart + 1)}>+</button><u>{done}{error}</u><b>{cart}</b>${form}</div>;`,
    '}',
  ]
}

/** Trình duyệt tí hon, theo S07 §10: nộp form mà không ai chặn ngay lúc đó thì tải lại và gắn các ô lên URL. */
async function browser(code: string[], scope: Record<string, unknown> = {}) {
  const crashes: string[] = []
  const Page = run<FC>(page(code), { send: async () => { await new Promise((r) => { setTimeout(r, 10) }); return { id: 7 } }, sendTicket: async () => {}, sendOrder: () => {}, save: () => { throw new Error('hỏng') }, ...scope }, 'Page')
  let view = await mount(h(Page))
  let url = '/'
  let reloads = 0
  return {
    get url() { return url },
    get reloads() { return reloads },
    get errors() { return view.errors },
    get warnings() { return view.warnings },
    crashes,
    text: () => view.text(),
    said: () => view.texts('u').join(''),
    cart: () => view.texts('b').join(''),
    /** Chữ đang nằm trong ô, theo đúng thứ React ghi vào DOM. */
    box: (i = 0) => view.all('input')[i]!.value,
    type: async (text: string, i = 0) => {
      const e = view.all('input')[i]!
      const before = e.value
      if (e.props.onChange) await view.type(text, i)
      // Ô có value mà không ai cất chữ: React trả về giá trị cũ.
      else if ('value' in e.props) e.value = before
      else e.value = text
    },
    click: (label: string, i = 0) => view.click(label, i),
    submit: async () => {
      const form = view.all('form')[0]!
      const fields = view.all('input').map((e, i) => [(e as unknown as { name?: string }).name || (e.getAttribute('name') ?? `o${i}`), e.value])
      let stopped = false
      let calm = false
      await act(async () => {
        let out: unknown
        try { out = form.props.onSubmit?.({ preventDefault: () => { stopped = true } }) } catch (err) { crashes.push((err as Error).message) }
        // Trình duyệt quyết định ngay sau phần chạy đồng bộ của hàm, không đợi await.
        calm = stopped
        await out
      })
      if (calm) return
      reloads += 1
      url = `/?${new URLSearchParams(fields as string[][])}`
      await view.unmount()
      view = await mount(h(Page))
    },
  }
}
/** Gõ, bấm Gửi, rồi xem: có tải lại không, trang nói gì, ô còn chữ gì. */
async function send(code: string[], name = 'An', scope: Record<string, unknown> = {}) {
  const b = await browser(code, scope)
  if (name) await b.type(name)
  await b.submit()
  return { reloads: b.reloads, url: b.url, said: b.said(), box: b.box(), crashes: b.crashes }
}
const STAY = (said: string) => ({ reloads: 0, url: '/', said })
const GONE = { reloads: 1, said: '' }

describe('7.2 gió nổi hay lặng', () => {
  test('chặn kịp và chặn không kịp', async () => {
    const code = (id: string) => question(id, 'trace').code!
    expect(await send(code('07-02-p1a'))).toMatchObject(STAY('Cảm ơn An'))
    expect(await send(code('07-02-p1b'))).toMatchObject({ ...GONE, url: question('07-02-p1b', 'trace').answer })
    expect(await send(code('07-02-p1c'), '')).toMatchObject(GONE)
    expect(await send(code('07-02-p1d'))).toMatchObject(STAY('Đã gửi'))
    expect(await send(code('07-02-p1e'))).toMatchObject(GONE)
    expect(await send(code('07-02-p1f'))).toMatchObject({ ...GONE, crashes: ['hỏng'] })
    expect(await send(code('07-02-s5c'))).toMatchObject(GONE)
    expect(await send(code('07-02-s6a'), '')).toMatchObject(GONE)
  })
  test('p1g mọi ô lên URL', async () => {
    const b = await browser(question('07-02-p1g', 'trace').code!)
    await b.type('An', 0)
    await b.type('a@b.vn', 1)
    await b.submit()
    expect(b.url).toBe(question('07-02-p1g', 'trace').answer)
  })
  test('p1h, s6f giỏ về 0', async () => {
    const b = await browser(question('07-02-p1h', 'trace').code!)
    await b.click('Thêm')
    await b.click('Thêm')
    expect(b.text()).toContain('Giỏ: 2')
    await b.submit()
    expect(b.text()).toContain(question('07-02-p1h', 'trace').answer)
    const f = await browser(question('07-02-s6f', 'parry').code!)
    for (let i = 0; i < 3; i++) await f.click('+')
    expect(f.text()).toContain('Giỏ 3')
    await f.submit()
    expect(f.text()).toContain('Giỏ 0')
  })
  test('p3d mất cả ba state', async () => {
    const b = await browser(question('07-02-p3d', 'trace').code!)
    await b.click('+')
    await b.click('+')
    await b.type('An')
    expect(b.text()).toContain('Giỏ 2.')
    await b.submit()
    expect([b.text().includes('Giỏ 0. '), b.said(), b.box(), b.url]).toEqual([true, '', '', '/?name=An'])
  })
})

describe('7.2 ô nhập soi state', () => {
  test.each([['07-02-m6', 'an'], ['07-02-p3f', '12345'], ['07-02-s6b', '0901']] as const)('%s', async (id, typed) => {
    const q = question(id, 'trace')
    const b = await browser(q.code!)
    await b.type(typed)
    expect(b.box()).toBe(q.answer)
  })
  test('m4: chỉ có value thì React cảnh báo và ô đứng yên', async () => {
    const b = await browser(['<input value={name} />'])
    expect(b.warnings.join()).toContain('without an `onChange` handler')
    await b.type('An')
    expect(b.box()).toBe('')
  })
  test('p2b, s5d ô thiếu onChange', async () => {
    for (const id of ['07-02-p2b', '07-02-s5d']) {
      const q = question(id, 'spot')
      const see = async (code: string[]) => { const b = await browser(code, { handleSubmit() {} }); await b.type('x', 0); await b.type('y', 1); return [b.box(0), b.box(1)] }
      expect([await see(q.code), await see(q.fixedCode)]).toEqual([['x', ''], ['x', 'y']])
    }
  })
  test('p2c, s6e cất cả sự kiện', async () => {
    for (const id of ['07-02-p2c', '07-02-s6e']) {
      const q = question(id, 'spot')
      const see = async (code: string[]) => { const b = await browser(code); await b.type('An'); return b.box() }
      expect([await see(q.code), await see(q.fixedCode)]).toEqual(['[object Object]', 'An'])
    }
  })
  test('p2f gõ email đổi luôn ô tên', async () => {
    const q = question('07-02-p2f', 'spot')
    const see = async (code: string[]) => { const b = await browser(code); await b.type('An', 0); await b.type('a@b', 1); return [b.box(0), b.box(1)] }
    const bad = await see(q.code)
    expect(bad[0]).toBe('a@b')
    expect(await see(q.fixedCode)).toEqual(['An', 'a@b'])
  })
  test('p2h, p3e xoá state sau khi gửi', async () => {
    const q = question('07-02-p2h', 'spot')
    expect(await send(q.code)).toMatchObject({ ...STAY('Cảm ơn An'), box: 'An' })
    expect(await send(q.fixedCode)).toMatchObject({ ...STAY('Cảm ơn An'), box: '' })
    expect(await send(question('07-02-p3e', 'trace').code!)).toMatchObject({ ...STAY('Cảm ơn An'), box: '' })
  })
})

describe('7.2 tìm dòng và rèn', () => {
  test('m7, p2d, p2e, s6c', async () => {
    for (const [id, name] of [['07-02-m7', 'An'], ['07-02-p2d', ''], ['07-02-p2e', 'An'], ['07-02-s6c', 'An']] as const) {
      const q = question(id, 'spot')
      expect([id, (await send(q.code, name)).reloads, (await send(q.fixedCode, name)).reloads]).toEqual([id, 1, 0])
    }
  })
  test('p2a gọi hàm ngay lúc vẽ', async () => {
    const q = question('07-02-p2a', 'spot')
    expect((await browser(q.code)).errors.join()).toContain('preventDefault')
    expect((await browser(q.fixedCode)).errors).toEqual([])
  })
  test('s5f: ba cách trao hàm', async () => {
    const [ok, now, text] = question('07-02-s5f', 'parry').options
    const Form = (line: string) => browser(['function Signup() {', 'const handleSubmit = (e) => e.preventDefault();', `return ${line}</form>;`, '}'])
    expect((await Form(ok!)).errors).toEqual([])
    expect((await Form(now!)).errors).toHaveLength(1)
    const t = await Form(text!)
    expect([...t.errors, ...t.warnings].join()).toContain('onSubmit')
  })
  test('p2g email trong URL thì server thấy trong req.url', async () => {
    const q = question('07-02-p2g', 'spot')
    const seen: string[] = []
    const app = quietExpress()
    app.use((r, res) => { seen.push(`${r.method} ${r.url}`); res.end() })
    const s = app.listen(0, '127.0.0.1')
    await new Promise((r) => s.once('listening', r))
    const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
    for (const code of [q.code, q.fixedCode]) {
      await runCode([...code, 'await handleSubmit({ preventDefault() {} });'], { email: 'a@b.vn', setDone() {}, fetch: (p: string, i?: RequestInit) => fetch(base + p, i) })
    }
    s.closeAllConnections()
    s.close()
    expect(seen).toEqual(['GET /orders?email=a@b.vn', 'POST /orders'])
  })
  test('m3, p3a, p3b, p3c, s5b, s6d', async () => {
    const m3 = fill('07-02-m3')
    expect(await send(m3)).toMatchObject(STAY('Cảm ơn!'))
    expect(await send(fill('07-02-p3a'))).toMatchObject(STAY('Cảm ơn An'))
    expect(await send(fill('07-02-p3a'), '')).toMatchObject(STAY(''))
    expect(await send(fill('07-02-s6d'), '')).toMatchObject(STAY(''))
    const typed = async (code: string[]) => { const b = await browser(code); await b.type('An'); return b.box() }
    expect(await typed(fill('07-02-p3b'))).toBe('An')
    expect(await typed(fill('07-02-s5b'))).toBe('An')
    expect(await typed([...fill('07-02-p3c'), '<input value={email}', '  onChange={typeEmail} />'])).toBe('An')
  })
  test('m2 dấu @ thành %40', () => {
    expect(`/?${new URLSearchParams([['name', 'An'], ['email', 'an@example.com']])}`).toBe('/?name=An&email=an%40example.com')
    expect(El).toBeDefined()
  })
})
