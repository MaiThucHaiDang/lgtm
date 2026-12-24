import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { format } from 'node:util'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w05/05-05'
import { run as runDom } from './dom-tiny'
import { quietExpress, runCode } from './helpers'
import { finder } from './react-that'

const { question, fill } = finder(level)
const sleep = (ms: number) => new Promise((r) => { setTimeout(r, ms) })

// Server giở đủ năm trò. Thời gian thu nhỏ 5 lần: 3 giây thành 600 ms, 5 giây thành 1000 ms.
const CONDITIONS = ['normal', 'slow', 'error', 'hang', 'empty'] as const
type Condition = (typeof CONDITIONS)[number]
const shrink = (code: string[]) => code.map((l) => l.replace(/\b(\d)000\b/g, (_, n) => String(Number(n) * 200)))
let base = ''
let close = () => {}
beforeAll(async () => {
  const app = quietExpress()
  app.get('/:how', (q, r) => {
    const how = q.params.how as Condition
    if (how === 'error') r.status(500).json({ error: 'hỏng' })
    else if (how === 'slow') setTimeout(() => r.json(['Cá', 'Rồng']), 600)
    else if (how !== 'hang') r.json(how === 'empty' ? [] : ['Cá', 'Rồng'])
  })
  const s = app.listen(0, '127.0.0.1')
  await new Promise((r) => { s.once('listening', r) })
  base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
  close = () => { s.closeAllConnections(); s.close() }
})
afterAll(() => close())

/** Chạy một bản code ở một điều kiện, trả về những gì bảng đã lần lượt ghi. */
async function board(code: string[], how: Condition) {
  const said: string[] = []
  const scope = {
    KITES: `${base}/${how}`, say: (x: string) => void said.push(x),
    draw: (l: string[]) => void said.push(l.join(', ')), fail: () => void said.push('Hỏng rồi'),
  }
  // Bản nào không hứng lỗi thì trang đứng yên, còn lỗi chỉ hiện trong Console.
  const lines = shrink(code).map((l) => (l === 'load();' ? 'load().catch(() => {});' : l))
  if (!lines.some((l) => l.startsWith('load()'))) lines.push('load().catch(fail);')
  // Chờ load() xong hẳn, không đoán giờ: máy bận vẫn đúng. Chỉ hang mới có thể không bao giờ xong.
  const done = runCode(lines.map((l) => (l.startsWith('load()') ? `await ${l}` : l)), scope)
  await (how === 'hang' ? Promise.race([done, sleep(2000)]) : done)
  return said
}
const WANT: Record<Condition, string> = { normal: 'Cá, Rồng', slow: 'Cá, Rồng', error: 'Hỏng rồi', hang: 'Hỏng rồi', empty: 'Hết diều' }
async function failing(code: string[]) {
  const rows = await Promise.all(CONDITIONS.map(async (c) => {
    const said = await board(code, c)
    return said.at(-1) === WANT[c] && (c !== 'slow' || said[0] === 'Đang tải…') ? [] : [c]
  }))
  return rows.flat().join(' ')
}

describe('5.5 điều kiện lột mặt nạ', () => {
  test.each([['a', 'error'], ['b', 'hang'], ['c', 'empty'], ['d', 'slow'], ['e', 'error hang'], ['f', ''], ['g', 'slow'], ['h', 'error']])('p1%s trượt: %s', async (k, bad) => {
    const q = question(`05-05-p1${k}`, 'parry')
    expect(await failing(q.code!)).toBe(bad)
    if (bad.includes(' ')) expect(q.answer).toBe('Cả error và hang')
    else expect(q.answer.startsWith(bad || 'Không cái nào')).toBe(true)
  })
  test('p1a báo nhầm là trống; m2, s6a treo ở hang', async () => {
    expect((await board(question('05-05-p1a', 'parry').code!, 'error')).at(-1)).toBe('Hết diều')
    const code = ['async function load() {', ...question('05-05-s6a', 'parry').code!, '}', 'load().catch(fail);']
    expect(await failing(code)).toBe('hang')
    expect(await board(code, 'hang')).toEqual(['Đang tải…'])
  })
  test('m4, m5', async () => {
    const wrap = (lines: string[]) => ['async function load() {', ...lines, '  draw(await res.json());', '}']
    expect((await board(wrap(fill('05-05-m4')), 'hang')).at(-1)).toBe('Hỏng rồi')
    const q = question('05-05-m5', 'spot')
    expect(() => new Function(q.code.slice(2, 4).join('\n'))()).toThrow('AbortSignal.after is not a function')
    expect((await board(q.fixedCode, 'normal')).at(-1)).toBe('Cá, Rồng')
  })
  test.each(['05-05-p2a', '05-05-p2c', '05-05-p2g'])('%s: thư lành mà trang sai', async (id) => {
    const q = question(id, 'spot')
    expect((await board(q.code, 'normal')).at(-1)).toBe(id === '05-05-p2c' ? 'Hết diều' : 'Hỏng rồi')
    expect((await board(q.fixedCode, 'normal')).at(-1)).toBe('Cá, Rồng')
  })
  test('s5f, s6b, s5d, s6f', async () => {
    for (const id of ['05-05-s5f', '05-05-s6b']) {
      const q = question(id, 'spot')
      const see = async (code: string[]) => {
        const said: string[] = []
        try {
          await runCode(code, { say: (x: string) => void said.push(x), draw: (l: string[]) => void said.push(l.join()), getKites: async () => ['Cá'], getBox: async () => new Response('["Cá"]') })
        } catch (e) { said.push((e as Error).message) }
        return said.at(-1)
      }
      expect(await see(q.code)).toBe(id === '05-05-s5f' ? 'list.isEmpty is not a function' : 'Hết diều')
      expect(await see(q.fixedCode)).toBe('Cá')
    }
    const said: string[] = []
    await runCode(fill('05-05-s5d'), { list: [], say: (x: string) => void said.push(x) })
    await runCode(fill('05-05-s5d'), { list: ['Cá'], say: (x: string) => void said.push(x) })
    expect(said).toEqual(['Hết diều'])
    let caught = 0
    await runCode(fill('05-05-s6f'), { load: async () => { throw new Error('x') }, fail: () => { caught++ } })
    await sleep(1)
    expect(caught).toBe(1)
  })
})

describe('5.5 sai ngầm', () => {
  test.each(['05-05-m6', '05-05-p3e', '05-05-s5c', '05-05-s6c'])('%s in đúng', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => void out.push(format(x)) } })
    expect(out.join(', ')).toBe(q.answer)
  })
  test('p2b, p2h', async () => {
    const b = question('05-05-p2b', 'spot')
    const total = async (code: string[]) => {
      const said: string[] = []
      await runCode(code, { say: (x: string) => void said.push(x), priceOf: async () => 5 }, "await showTotal(['a', 'b'])")
      return said[0]
    }
    expect([await total(b.code), await total(b.fixedCode)]).toEqual(['0 đ', '10 đ'])
    const h = question('05-05-p2h', 'spot')
    const most = async (code: string[]) => {
      let now = 0
      let top = 0
      const priceOf = async (k: number) => { top = Math.max(top, ++now); await sleep(5); now--; return k * 2 }
      expect(await runCode(code, { priceOf }, 'await prices([1, 2, 3, 4])')).toEqual([2, 4, 6, 8])
      return top
    }
    expect([await most(h.code), await most(h.fixedCode)]).toEqual([1, 4])
  })
  test('p2d', () => {
    const q = question('05-05-p2d', 'spot')
    const italics = (code: string[]) => runDom(['<ul id="b"></ul>', "const board = document.querySelector('#b');", ...code, "draw([{ name: 'Scarf <i>limited</i>' }]);"]).page.querySelectorAll('i').length
    expect([italics(q.code), italics(q.fixedCode)]).toEqual([1, 0])
  })
  test('p2f: hỏng hai lần liền', async () => {
    const q = question('05-05-p2f', 'spot')
    const see = async (code: string[]) => {
      const said: string[] = []
      const retry = { hidden: true, onclick: (): unknown => null }
      const load = async () => { said.push('Đang tải…'); throw new Error('500') }
      await runCode(code, { retry, load, say: (x: string) => void said.push(x) })
      await sleep(1)
      await Promise.resolve(retry.onclick()).catch(() => {})
      return [retry.hidden, said.at(-1)]
    }
    expect([await see(q.code), await see(q.fixedCode)]).toEqual([[false, 'Đang tải…'], [false, 'Hỏng rồi']])
  })
})

describe('5.5 @ts-check', () => {
  test('gạch tên bịa, bỏ qua việc làm sai', () => {
    const p2e = question('05-05-p2e', 'spot')
    const free = ['/** @type {any} */ var KITES = 0;', '/** @type {any} */ var say = 0;', '/** @type {any} */ var draw = 0;', '/** @type {any} */ var fail = 0;']
    const files: Record<string, string[]> = {
      p3d: question('05-05-p3d', 'trace').code!, hidden: [...p2e.code, ...free], bare: [...p2e.code.filter((l) => !l.includes('ignore')), ...free], fixed: [...p2e.fixedCode, ...free],
      p1a: ['// @ts-check', ...question('05-05-p1a', 'parry').code!, ...free], p1b: ['// @ts-check', ...question('05-05-p1b', 'parry').code!, ...free],
      p2a: ['// @ts-check', ...question('05-05-p2a', 'spot').code, ...free], m5: ['// @ts-check', ...question('05-05-m5', 'spot').code, ...free],
      p2b: ['// @ts-check', '/** @type {any} */ const priceOf = 0;', ...question('05-05-p2b', 'spot').code.map((l, i) => (i ? l : `/** @param {any[]} kites */ ${l}`)), ...free],
    }
    const dir = mkdtempSync(join(tmpdir(), 'tscheck-'))
    for (const [k, code] of Object.entries(files)) writeFileSync(join(dir, `${k}.js`), `${code.join('\n')}\nexport {};\n`)
    const tsc = join(createRequire(import.meta.url).resolve('typescript/package.json'), '../bin/tsc')
    let out = ''
    try {
      out = execFileSync(process.execPath, [tsc, '--noEmit', '--allowJs', '--strict', 'false', '--target', 'esnext', '--module', 'esnext', '--lib', 'esnext,dom,dom.iterable', '--types', '', '--pretty', 'false', ...Object.keys(files).map((k) => join(dir, `${k}.js`))], { cwd: dir, encoding: 'utf8' })
    } catch (e) { out = (e as { stdout: string }).stdout }
    rmSync(dir, { recursive: true })
    const lines = (k: string) => [...out.matchAll(new RegExp(`${k}\\.js\\((\\d+),`, 'g'))].map((m) => Number(m[1]))
    expect({ p3d: lines('p3d'), hidden: lines('hidden'), bare: lines('bare'), fixed: lines('fixed'), p1a: lines('p1a'), p1b: lines('p1b'), p2a: lines('p2a'), p2b: lines('p2b'), m5: lines('m5') })
      .toEqual({ p3d: [6], hidden: [], bare: [4], fixed: [], p1a: [], p1b: [5], p2a: [4], p2b: [], m5: [5] })
    expect(out).toContain("'timeout' does not exist in type 'RequestInit'")
  }, 60_000)
})
