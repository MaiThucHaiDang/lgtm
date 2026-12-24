import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { useState, type ComponentType, type ReactNode } from 'react'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w06/06-07'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
const dir = mkdtempSync(join(tmpdir(), 'hydra-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

/** Hai luật hook mà bộ lint của slide bật, chạy thật trên code trong đề. */
function lint(name: string, body: string[]) {
  const code = body.some((l) => l.startsWith('function')) ? body : ['function P({ q, artist, id, songs, page }) {', 'const [a, setSongs] = useState([]);', ...body, 'return a;', '}']
  const file = join(dir, `${name}.jsx`)
  writeFileSync(file, `import { useEffect, useState } from 'react';\n${code.join('\n')}\n`)
  const r = spawnSync(resolve('node_modules/.bin/oxlint'), ['-A', 'all', '--react-plugin', '-D', 'react/exhaustive-deps', '-D', 'react/rules-of-hooks', file], { encoding: 'utf8', cwd: dir })
  return r.stdout + r.stderr
}
const says = (name: string, body: string[]) => /missing dependenc/i.test(lint(name, body))

describe('6.7 lint thấy gì, không thấy gì', () => {
  test('p1a, m4: mảng ghi thiếu thì kêu, ghi đủ thì im', () => {
    const code = question('06-07-p1a', 'parry').code!
    expect(says('thieu', code)).toBe(true)
    expect(says('du', [...code.slice(0, -1), '}, [artist]);'])).toBe(false)
  })
  test('m3, s6a, p1f: không có mảng, set nằm trong hàm con thì im', () => {
    expect(lint('khong-mang', question('06-07-s6a', 'parry').code!)).not.toContain('exhaustive-deps')
  })
  test('p1c, p1d, p1e: ba bug lint không thấy', () => {
    expect(says('ban-thua', ['const [mins, setMins] = useState(0);', ...question('06-07-p1c', 'parry').code!.slice(1)])).toBe(false)
    expect(says('tai-cho', ['function P() {', 'const [list, setList] = useState([]);', ...question('06-07-p1d', 'parry').code!, 'return add;', '}'])).toBe(false)
    expect(says('moi-the', question('06-07-p1e', 'parry').code!)).toBe(false)
  })
  test('p2h: eslint-disable bịt miệng lint', () => {
    const q = question('06-07-p2h', 'spot')
    expect(says('bit', q.code)).toBe(false)
    expect(says('mo', q.code.filter((l) => !l.includes('eslint')))).toBe(true)
    expect(says('sua', q.fixedCode)).toBe(false)
  })
})

describe('6.7 git giữ đề', () => {
  test('p3b, s6b, s6e, m6, p1b', () => {
    const git = (...a: string[]) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' })
    git('init', '-q')
    for (const d of ['checks', 'src']) { mkdirSync(join(dir, d)); writeFileSync(join(dir, d, 'a.js'), 'một\n') }
    git('add', 'checks', 'src'); git('commit', '-qm', 'starter')
    const [look, back] = fill('06-07-p3b').map((l) => l.split(' ').slice(1))
    expect(`git ${look!.join(' ')}`).toBe(question('06-07-p3g', 'oral').line)
    expect(fill('06-07-s6b')[0]).toBe(question('06-07-p3g', 'oral').line)
    expect(git(...look!)).toBe('')
    writeFileSync(join(dir, 'src', 'a.js'), 'hai\n')
    expect(git(...look!)).toBe('')
    writeFileSync(join(dir, 'checks', 'a.js'), 'hai\n')
    expect(git(...look!)).toContain('checks/a.js')
    git(...back!)
    expect(git(...look!)).toBe('')
    expect(git('diff', '--stat')).toContain('src/a.js')
  })
})

describe('6.7 các đầu rắn', () => {
  const box = (lines: string[], view: string) => ['function P(props) {', 'const { q, page, messages, songs, artist, spy } = props;', ...lines, `return ${view};`, '}']
  test('m1, m7, p1d, s5a: sửa tại chỗ thì đứng yên', async () => {
    const go = async (body: string[], init: string, view: string) => {
      const P = run<ComponentType>(box([`const [list, setList] = useState(${init}); const liked = list, setLiked = setList; const id = 7; const [, poke] = useState(0);`, ...body], `<p><button onClick={() => add(7)}>+</button><button onClick={() => poke(1)}>khác</button>{${view}}</p>`), {}, 'P')
      const p = await mount(h(P)); await p.click('+')
      const first = p.text().at(-1)
      await p.click('khác')
      return [first, p.text().at(-1)]
    }
    expect(await go(question('06-07-p1d', 'parry').code!, '[]', 'list.length')).toEqual(['0', '1'])
    expect(await go(['function add() {', ...fill('06-07-m7'), '}'], 'new Set()', 'list.size')).toEqual(['1', '1'])
  })
  test('m2, p2c, s5b: key theo số thứ tự nhảy', async () => {
    const SongRow = ({ song, name }: { song?: { name: string }; name?: string }) => {
      const [open, setOpen] = useState(false)
      const label = song?.name ?? name!
      return h('li', null, h('button', { onClick: () => setOpen(true) }, label), open && h('i', null, label))
    }
    const [a, b, c] = ['A', 'B', 'C'].map((name) => ({ id: name, name }))
    for (const [id, list] of [['06-07-p2c', 'songs'], ['06-07-s5b', 'kids']] as const) {
      const q = question(id, 'spot')
      for (const [code, open] of [[q.code, 'A'], [q.fixedCode, 'C']] as const) {
        const src = code[0]!.startsWith('{') ? ['<ul>', ...code, '</ul>'] : [...code]
        const draw = (xs: unknown) => run<ReactNode>([], { SongRow, Kid: SongRow, [list]: xs }, src.join('\n'))
        const p = await mount(draw([a, b, c])); await p.click('C'); await p.draw(draw([c, b, a]))
        expect(p.texts('i')).toEqual([open])
      }
    }
  })
  test('m5, s6d, s5d in ra', () => {
    for (const id of ['06-07-m5', '06-07-s6d', '06-07-s5d']) {
      const q = question(id, 'trace')
      const out: string[] = []
      run(q.code!, { console: { log: (...x: unknown[]) => out.push(x.join(' ')) } })
      expect(out.join(', ')).toBe(q.answer)
    }
  })
  test('p1c: trang đúng dù có bản thừa', async () => {
    const P = run<ComponentType<{ songs: number[] }>>(box(question('06-07-p1c', 'parry').code!, '<p>{mins}</p>'), { sumMinutes: (x: number[]) => x.reduce((m, n) => m + n, 0) }, 'P')
    const p = await mount(h(P, { songs: [1, 2] }))
    await p.draw(h(P, { songs: [1, 2, 3] }))
    expect(p.text()).toBe('6')
  })
  test('p1e: mỗi thẻ một request', async () => {
    let n = 0
    const Row = run<ComponentType<{ id: number }>>(question('06-07-p1e', 'parry').code!, { loadSong: async () => { n++; return { name: 'x' } } }, 'SongRow')
    await mount(h('ul', null, ...Array.from({ length: 30 }, (_, i) => h(Row, { key: i, id: i }))))
    expect(n).toBe(30)
  })
  test('p2a, p3d: huỷ hụt và huỷ thật', async () => {
    const q = question('06-07-p2a', 'spot')
    const go = async (code: string[]) => {
      const gone: string[] = []
      const findSongs = (k: string, s: AbortSignal) => { s.addEventListener('abort', () => gone.push(k)); return new Promise((_, no) => { s.addEventListener('abort', () => setTimeout(() => no(new DOMException('', 'AbortError')), 0)) }).catch((e) => { if (code.length < 8) return []; throw e }) }
      const P = run<ComponentType<{ q: string }>>(box(['const [, setSongs] = useState([]); const [error, setError] = useState("");', ...code], '<p>{error}</p>'), { findSongs }, 'P')
      const p = await mount(h(P, { q: 's' })); await p.draw(h(P, { q: 'sc' })); await p.wait(5)
      expect(p.text()).toBe('')
      return gone
    }
    expect(await go(q.code)).toEqual([])
    expect(await go(q.fixedCode)).toEqual(['s'])
    expect(await go(fill('06-07-p3d'))).toEqual(['s'])
  })
  test('p2b: canh songs thì xoáy', async () => {
    const q = question('06-07-p2b', 'spot')
    for (const [code, many] of [[q.code, 5], [q.fixedCode, 1]] as const) {
      let n = 0
      const loadPage = () => new Promise((r) => { if (++n < 5) setTimeout(() => r(['x']), 1) })
      const P = run<ComponentType<{ page: number }>>(['function P({ page }) {', 'const [songs, setSongs] = useState([]);', ...code, 'return songs.length;', '}'], { loadPage }, 'P')
      const p = await mount(h(P, { page: 1 }))
      for (let i = 0; i < 8; i++) await p.wait(3)
      expect(n).toBe(many)
    }
  })
  test('p2d, p3f: hai bài cùng hát', async () => {
    const q = question('06-07-p2d', 'spot')
    const songs = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }]
    const Bad = run<ComponentType<{ song: unknown }>>([...q.code], {}, 'SongRow')
    const p = await mount(h('div', null, ...songs.map((s) => h(Bad, { key: s.id, song: s }))))
    await p.click('A: Nghe'); await p.click('B: Nghe')
    expect(p.texts('button')).toEqual(['A: Hát', 'B: Hát'])
    const SongRow = run<ComponentType>([...q.fixedCode], {}, 'SongRow')
    const row = question('06-07-p3f', 'oral').line.replace(' />', ' onPlay={setNowId} />')
    const App = run<ComponentType>(['function App() {', 'const [nowId, setNowId] = useState(0);', `return <div>{songs.map((s) => ${row})}</div>;`, '}'], { SongRow, songs }, 'App')
    const good = await mount(h(App))
    await good.click('A: Nghe'); await good.click('B: Nghe')
    expect(good.texts('button')).toEqual(['A: Nghe', 'B: Hát'])
  })
  test('p2e: 500 bị giấu thành rỗng', async () => {
    const q = question('06-07-p2e', 'spot')
    for (const [code, want] of [[q.code, 'rỗng'], [q.fixedCode, 'Lỗi tải']] as const) {
      let seen = ''
      run([...code], { fetch: async () => ({ ok: false, status: 500 }), setSongs: () => { seen = 'rỗng' }, setError: (e: string) => { seen = e } })
      await new Promise((r) => setTimeout(r, 3))
      expect(seen).toBe(want)
    }
  })
  test('p2f, s5e: số chép một lần thì cũ', async () => {
    const q = question('06-07-p2f', 'spot')
    for (const [code, want] of [[q.code, '1'], [q.fixedCode, '2'], [fill('06-07-s5e'), '2']] as const) {
      const Bell = run<ComponentType<{ messages: number[] }>>([...code], {}, 'Bell')
      const p = await mount(h(Bell, { messages: [1] })); await p.draw(h(Bell, { messages: [1, 2] }))
      expect(p.text().at(-1)).toBe(want)
    }
  })
  test('p2g: đồng hồ kẹt ở 1', async () => {
    const q = question('06-07-p2g', 'spot')
    for (const [code, want] of [[q.code, '1'], [q.fixedCode, '3']] as const) {
      let tick = () => {}
      const P = run<ComponentType>(box([...code], '<p>{sec}</p>'), { setInterval: (f: () => void) => { tick = f; return 1 }, clearInterval: () => {} }, 'P')
      const p = await mount(h(P))
      for (let i = 0; i < 3; i++) await p.draw(h(P, (tick(), {})))
      expect(p.text()).toBe(want)
    }
  })
  test('s6c: nhắc tên hàm thì không tắt', async () => {
    const q = question('06-07-s6c', 'spot')
    for (const [code, want] of [[q.code, 0], [q.fixedCode, 1]] as const) {
      let off = 0
      const P = run<ComponentType>(box([...code], 'null'), { startClock: () => () => { off++ } }, 'P')
      const p = await mount(h(P)); await p.unmount()
      expect(off).toBe(want)
    }
  })
  test('p3a: nới test', () => {
    const rows = Array.from({ length: 10 })
    expect(() => expect(rows.length).toBe(1)).toThrow()
    expect(rows.length).toBeGreaterThan(0)
  })
})
