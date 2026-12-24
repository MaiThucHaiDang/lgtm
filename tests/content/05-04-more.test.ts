import { runInNewContext } from 'node:vm'
import { transformSync } from 'esbuild'
import * as React from 'react'
import type { ReactElement } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w05/05-04'
import { Page, run as runDom } from './dom-tiny'
import { quietExpress, withServer } from './helpers'
import { finder, run } from './react-that'

const { question, fill } = finder(level)
const { renderToString } = await import('react-dom/server')
const { hydrateRoot, createRoot } = await import('react-dom/client')
const html = (e: ReactElement) => renderToString(e)
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
const ITEMS = [{ id: 1, name: 'Mũ' }, { id: 2, name: 'Scarf <i>limited</i>' }]

/** Chữ khách nhìn thấy sau khi trình duyệt đọc đoạn HTML. */
const seen = (h: string) => { const p = new Page(h); return { text: p.body.textContent, italics: p.querySelectorAll('i, b').length } }

/** Dựng cây node thật từ HTML của server để React hydrate lên. */
const doc = globalThis.document as unknown as { createElement: (t: string) => Tree; createTextNode: (t: string) => Tree }
interface Tree { appendChild: (c: Tree) => Tree; childNodes: Tree[]; textContent: string; props: Record<string, () => void>; attributes?: unknown[] }
function rooted(source: string) {
  const top = doc.createElement('div')
  const stack = [top]
  for (const m of source.matchAll(/<!--(.*?)-->|<\/(\w+)>|<(\w+)[^>]*>|[^<]+/g)) {
    if (m[1] !== undefined) {
      const c = doc.createTextNode(m[1]) as unknown as { nodeType: number; nodeName: string; data: string }
      c.nodeType = 8; c.nodeName = '#comment'; c.data = m[1]
      stack.at(-1)!.appendChild(c as unknown as Tree)
    } else if (m[2]) stack.pop()
    else if (m[3]) { const e = doc.createElement(m[3]); e.attributes = []; stack.at(-1)!.appendChild(e); stack.push(e) }
    else stack.at(-1)!.appendChild(doc.createTextNode(m[0].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')))
  }
  return top
}
async function start(source: string, how: (root: never) => void) {
  const root = rooted(source)
  const before = root.childNodes[0]
  const complaints: string[] = []
  const said = console.error
  console.error = (...a: unknown[]) => void complaints.push(a.map(String).join(' '))
  try { await React.act(async () => how(root as never)) } finally { console.error = said }
  return { root, same: root.childNodes[0] === before, complaints }
}

describe('5.4 server dựng', () => {
  test.each(['05-04-m3', '05-04-m6', '05-04-p3a', '05-04-p3b', '05-04-s5d', '05-04-s6a', '05-04-s6f'])('%s in đúng', (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    run(q.code!, { renderToString: html, addToCart: () => {}, console: { log: (x: unknown) => void out.push(String(x)) } })
    expect(out).toEqual([q.answer])
  })
  test('p2a, p3d: /ssr trên Express thật', async () => {
    const page = async (code: string[]) => {
      const app = quietExpress()
      new Function('app', 'items', 'esc', code.join('\n'))(app, ITEMS, esc)
      return withServer(app, (send) => send('/ssr'))
    }
    const q = question('05-04-p2a', 'spot')
    const [bad, good, forged] = [await page(q.code), await page(q.fixedCode), await page(fill('05-04-p3d'))]
    expect(seen(bad.text)).toEqual({ text: 'MũScarf limited', italics: 1 })
    for (const r of [good, forged]) {
      expect(r.type).toContain('text/html')
      expect(seen(r.text)).toEqual({ text: 'MũScarf <i>limited</i>', italics: 0 })
    }
  })
  test('m8, s5c, p2c, p2d', async () => {
    const m8 = question('05-04-m8', 'spot')
    const card = (code: string[]) => seen(new Function('esc', `${code.join('\n')}\nreturn card({ name: 'a<b', note: '<i>x</i>' })`)(esc) as string).italics
    expect([card(m8.code), card(m8.fixedCode)]).toEqual([1, 0])
    expect(new Function('esc', 'p', `${fill('05-04-s5c').join('\n')}\nreturn row`)(esc, { name: '<i>' })).toBe('<li>&lt;i></li>')
    const p2c = question('05-04-p2c', 'spot')
    const show = (code: string[]) => seen(new Function('name', `${code.join('\n')}\nreturn html`)('Mũ <b') as string).text
    expect([show(p2c.code), show(p2c.fixedCode)]).toEqual(['Mũ &lt;b', 'Mũ <b'])
    const p2d = question('05-04-p2d', 'spot')
    const shown = async (code: string[]) => {
      const app = quietExpress()
      new Function('app', 'items', 'esc', code.slice(0, 5).join('\n'))(app, ITEMS, esc)
      const [, item] = JSON.parse((await withServer(app, (send) => send('/api/items'))).text) as { name: string }[]
      const li = { textContent: '' }
      new Function('li', 'item', code[6]!)(li, item)
      return li.textContent
    }
    expect([await shown(p2d.code), await shown(p2d.fixedCode)]).toEqual(['Scarf &lt;i>limited&lt;/i>', 'Scarf <i>limited</i>'])
  })
  test('p2e: server không có window', () => {
    const q = question('05-04-p2e', 'spot')
    const js = (code: string[]) => transformSync(`${code.join('\n')}\nShop({ items: [] })`, { loader: 'jsx' }).code
    const sandbox = { React: { createElement: () => 'thẻ' } }
    expect(() => runInNewContext(js(q.code), { ...sandbox })).toThrow('window is not defined')
    expect(runInNewContext(js(q.fixedCode), { ...sandbox })).toBe('thẻ')
  })
  test('p2g: effect không chạy ở server', () => {
    const q = question('05-04-p2g', 'spot')
    let calls = 0
    const scope = { renderToString: html, items: ITEMS, loadItems: async () => { calls++; return ITEMS } }
    expect(run(q.code, scope, 'renderToString(<Shop />)')).toBe('<ul></ul>')
    expect(calls).toBe(0)
    expect(run(q.fixedCode, scope, 'renderToString(<Shop items={items} />)')).toContain('<li>Mũ</li>')
  })
})

describe('5.4 trình duyệt dựng', () => {
  test('m1, m4, p2b, s5f', () => {
    const show = (code: string[], item: string) => {
      const { page } = runDom(['<ul id="list"></ul>', `const list = document.querySelector('#list');`, ...code], { items: [{ name: item }], item: { name: item }, dino: { name: item } })
      return page.querySelectorAll('li i').length
    }
    const name = 'Scarf <i>limited</i>'
    expect(show(fill('05-04-m4'), name)).toBe(0)
    for (const id of ['05-04-p2b', '05-04-s5f']) {
      const q = question(id, 'spot')
      expect([show(q.code, name), show(q.fixedCode, name)]).toEqual([1, 0])
    }
    expect(new Page(question('05-04-m1', 'parry').code![0]!).querySelectorAll('li')).toHaveLength(0)
  })
})

describe('5.4 hydration', () => {
  const Buy = (onClick: () => void) => React.createElement('button', { onClick }, 'Mua')
  test('m5, p1e, p1f, p2f, s3a, s5b: giữ thẻ, gắn việc', async () => {
    let bought = 0
    const el = Buy(() => { bought++ })
    const source = html(el)
    expect(rooted(source).childNodes[0]!.props).toEqual({})
    const kept = await start(source, (r) => { hydrateRoot(r, el) })
    expect([kept.same, kept.complaints]).toEqual([true, []])
    kept.root.childNodes[0]!.props.onClick!()
    expect(bought).toBe(1)
    expect((await start(source, (r) => { createRoot(r).render(el) })).same).toBe(false)
  })
  test('p2f, p3e, s6c chạy nguyên văn', async () => {
    const Shop = ({ items = ITEMS }: { items?: typeof ITEMS }) => React.createElement('ul', null, items.map((p) => React.createElement('li', { key: p.id }, p.name)))
    const source = html(React.createElement(Shop))
    const same = async (code: string[]) => (await start(source, (root) => {
      const js = code.filter((l) => !l.startsWith('const root') && !l.includes('getElementById'))
      run(js, { root, Shop, Rex: Shop, items: ITEMS, hydrateRoot, createRoot, renderToString: html })
    })).same
    const q = question('05-04-p2f', 'spot')
    expect([await same(q.code), await same(q.fixedCode), await same(fill('05-04-p3e')), await same(fill('05-04-s6c'))]).toEqual([false, true, true, true])
  })
  test('p3c: vẽ, gửi, vẽ, gắn', async () => {
    const q = question('05-04-p3c', 'trace')
    const out: string[] = []
    await start('<button>Mua</button>', (root) => run(q.code!, { root, hydrateRoot, renderToString: html, console: { log: (x: unknown) => void out.push(String(x)) } }))
    expect(out.join(', ')).toBe(q.answer)
  })
  test('p2h, s6b: hai nơi ra hai kết quả', async () => {
    for (const [id, name, given] of [['05-04-p2h', 'Banner', { lucky: 7 }], ['05-04-s6b', 'Tag', { now: 7 }]] as const) {
      const q = question(id, 'spot')
      let n = 0
      const scope = { Math: { random: () => ++n }, Date: { now: () => ++n } }
      const check = async (code: string[], props: object) => {
        const C = run<React.FC<object>>(code, scope, name)
        const el = React.createElement(C, { name: 'Rex', ...props } as object)
        return (await start(html(el), (r) => { hydrateRoot(r, el, { onRecoverableError: (e) => console.error(e) }) })).complaints.join(' ')
      }
      expect(await check(q.code, {})).toMatch(/hydrat/i)
      expect(await check(q.fixedCode, given)).toBe('')
    }
  })
})
