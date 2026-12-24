import { useCallback, type ReactNode } from 'react'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w16/16-04'
import { finder, h, mount, run } from './react-that'

const { question, fill } = finder(level)
type Any = (props: Record<string, unknown>) => ReactNode
interface Q { data?: unknown[]; err?: Error; reload: () => void }
type UseApi = (path: string) => Q

/** Server giả: mỗi lần gọi ghi lại địa chỉ rồi trả lời theo kịch bản; hết kịch bản thì trả mảng mới. */
function fakeApi(...script: (unknown[] | Error)[]) {
  const calls: unknown[] = []
  const api = (path: unknown) => {
    const next = script[calls.length] ?? ['Sân 1']
    calls.push(path)
    return next instanceof Error ? Promise.reject(next) : Promise.resolve([...next])
  }
  return { calls, api }
}
const Retry: Any = ({ go }) => h('button', { onClick: go as () => void }, 'Thử lại')
const Empty: Any = () => h('i', null, 'Chưa có gì')
const List: Any = ({ items }) => h('ul', null, ...(items as string[]).map((x) => h('li', { key: x }, x)))
const USE_API = question('16-04-p1h', 'trace').code!
const DATA_VIEW = question('16-04-m4', 'parry').code!
const makeUseApi = (api: unknown, code = USE_API) => run<UseApi>(code, { useCallback, api }, 'useApi')
const DataView = run<Any>(DATA_VIEW, { Retry, Empty }, 'DataView')
const face = async (q: Partial<Q>, code = DATA_VIEW) => {
  const View = run<Any>(code, { Retry, Empty }, 'DataView')
  const p = await mount(h(View, { q: { reload() {}, ...q } }, ((list: string[]) => h(List, { items: list })) as never))
  return p.text()
}
/** Trang dựng từ useApi và DataView, như p2c. */
const page = (useApi: UseApi) => run<Any>(fill('16-04-p2c'), { useApi, DataView, List }, 'PitchPage')
const bad = new Error('mất mạng')

describe('16.4 effect chạy mấy lần', () => {
  test.each([
    ['16-04-p1a', ['san', 'san', 'san']],
    ['16-04-p1b', ['san', 'san', 'san']],
    ['16-04-p1c', ['san', 'san', 'ao', 'ao']],
    ['16-04-p1d', ['san', 'san', 'san']],
    ['16-04-p1f', ['san', 'san', 'san']],
    ['16-04-s6a', ['san', 'san']],
  ])('%s', async (id, ks) => {
    const q = question(id, 'trace')
    const { Page, count } = run<{ Page: Any; count: () => number }>(q.code!, { useCallback, api() {} }, '{ Page, count: () => dem }')
    const p = await mount(h(Page, { k: ks[0] }))
    for (const k of ks.slice(1)) await p.draw(h(Page, { k }))
    expect(String(count())).toBe(q.answer)
  })
  test('p1e: kẹp chết thì đổi món vẫn hỏi món cũ', async () => {
    const q = question('16-04-p1e', 'trace')
    const { Page, da } = run<{ Page: Any; da: string[] }>(q.code!, { useCallback }, '{ Page, da }')
    const p = await mount(h(Page, { k: 'san' }))
    await p.draw(h(Page, { k: 'ao' }))
    expect(da.join(', ')).toBe(q.answer)
    expect(p.text()).toBe('ao')
  })
  test('m2, s5c: hai lần viết là hai hàm', () => {
    for (const id of ['16-04-m2', '16-04-s5c']) {
      const q = question(id, 'trace')
      const out: string[] = []
      run(q.code!, { console: { log: (...x: unknown[]) => out.push(x.join(' ')) } })
      expect(out.join(' rồi ')).toBe(q.answer)
    }
  })
  test('p1h, p3d: hỏng, bấm Thử lại, êm: đúng hai lần gọi', async () => {
    const { calls, api } = fakeApi(bad)
    const p = await mount(h(page(makeUseApi(api))))
    expect(p.texts('button')).toEqual(['Thử lại'])
    await p.click('Thử lại')
    expect(p.texts('li')).toEqual(['Sân 1'])
    expect(String(calls.length)).toBe(question('16-04-p1h', 'trace').answer)
  })
  test('p3b, p3c: vẽ lại không gọi thêm, đổi path gọi thêm đúng một lần', async () => {
    const { calls, api } = fakeApi()
    const useApi = makeUseApi(api)
    const P: Any = ({ path }) => { useApi(path as string); return null }
    const p = await mount(h(P, { path: '/co' }))
    await p.draw(h(P, { path: '/co' }))
    await p.draw(h(P, { path: '/co' }))
    expect(calls).toEqual(['/co'])
    await p.draw(h(P, { path: '/cat' }))
    expect(calls).toEqual(['/co', '/cat'])
  })
  test('p2g: dặn theo [data] thì xoay vòng, dặn theo [path] thì một lần', async () => {
    const q = question('16-04-p2g', 'spot')
    const total = async (code: string[]) => {
      let calls = 0
      // Chặn ở 20 để vòng xoáy không chạy mãi trong test.
      const api = () => (++calls < 20 ? Promise.resolve([calls]) : new Promise(() => {}))
      const P = run<Any>(['function P({ path }) {', '  const [data, setData] = useState();', '  const [err, setErr] = useState();', ...code, '  return null;', '}'], { useCallback, api }, 'P')
      const p = await mount(h(P, { path: '/a' }))
      for (let i = 0; i < 25; i++) await p.wait(1)
      return calls
    }
    expect(await total(q.fixedCode)).toBe(1)
    expect(await total(fill('16-04-p2a'))).toBe(1)
    expect(await total(q.code)).toBe(20)
  })
})

describe('16.4 chung khuôn, riêng bột', () => {
  test('p1g', async () => {
    const q = question('16-04-p1g', 'trace')
    const Quay = run<Any>(q.code!, {}, 'Quay')
    const p = await mount(h('div', null, h(Quay), h(Quay)))
    await p.click('0', 0)
    await p.click('1', 0)
    expect(p.texts('button').join(' và ')).toBe(q.answer)
  })
  test('p2e: hook vừa đúc đếm được', async () => {
    const useGhe = run<() => { n: number; them: () => void }>(fill('16-04-p2e'), {}, 'useGhe')
    const P: Any = () => { const { n, them } = useGhe(); return h('button', { onClick: them }, String(n)) }
    const p = await mount(h(P))
    await p.click('0')
    expect(p.text()).toBe('1')
  })
  test('p3a, s5f, m3: một nơi lỗi, nơi kia vẫn êm; p3e: cùng địa chỉ vẫn gọi hai lần', async () => {
    const one = fakeApi(bad)
    const Page = page(makeUseApi(one.api))
    const p = await mount(h('div', null, h(Page), h(Page)))
    expect(p.text()).toBe('Thử lạiSân 1')
    expect(one.calls).toEqual(['/pitches', '/pitches'])
  })
})

describe('16.4 luật gọi hook', () => {
  const draw2 = async (code: string[], a: boolean, b: boolean) => {
    const useApi = makeUseApi(fakeApi().api)
    const useMau = () => run<() => string>(['const f = () => useState("đỏ")[0];'], {}, 'f')()
    const Page = run<Any>(code, { useApi, useMau, Show: () => h('b', null, 'êm') }, 'Page')
    const p = await mount(h(Page, { mo: a }))
    if (p.errors.length) return 'vỡ ngay'
    await p.draw(h(Page, { mo: b }))
    return p.errors[0] ?? p.text()
  }
  test('p2f, p3f, s6b: chỉ vỡ khi số hook đổi giữa hai lần vẽ', async () => {
    for (const id of ['16-04-p2f', '16-04-s6b']) {
      const q = question(id, 'spot')
      expect(await draw2(q.code, false, true)).toContain('Rendered more hooks')
      expect(await draw2(q.code, true, true)).toBe('êm')
      expect(await draw2(q.code, false, false)).toBe('êm')
      expect(await draw2(q.fixedCode, false, true)).toBe('êm')
    }
  })
  test('m8, p2d: gọi hook lúc bấm nút thì React báo lỗi', async () => {
    const callHook = makeUseApi(fakeApi().api)
    const P: Any = () => h('button', { onClick: () => { callHook('/a') } }, 'bấm')
    const p = await mount(h(P))
    await expect(p.click('bấm')).rejects.toThrow()
  })
})

describe('16.4 ba mặt của DataView', () => {
  test('m4, m5, s3a, s6f, p3g', async () => {
    expect(await face({})).toBe(question('16-04-m4', 'parry').answer)
    expect(await face({ data: [] })).toBe(question('16-04-m5', 'parry').answer)
    expect(await face({ err: bad })).toBe('Thử lại')
    expect(await face({ data: ['A', 'B'] })).toBe('AB')
  })
  test('p2b: ba điều kiện vừa đúc cho đúng ba mặt', async () => {
    const code = ['function DataView({ q, children }) {', '  const { data, err, reload } = q;', ...fill('16-04-p2b'), '}']
    expect([await face({}, code), await face({ data: [] }, code), await face({ err: bad }, code), await face({ data: ['A'] }, code)]).toEqual(['Đang tải…', 'Chưa có gì', 'Thử lại', 'A'])
  })
  test('p2h: bản sai nói dối là trống', async () => {
    const q = question('16-04-p2h', 'spot')
    expect(await face({ err: bad }, q.code)).toBe('Chưa có gì')
    expect(await face({ err: bad }, q.fixedCode)).toBe('Thử lại')
  })
  test('s5d: bản sai không có nút, bản sửa có nút', async () => {
    const q = question('16-04-s5d', 'spot')
    const wrap = (c: string[]) => ['function DataView({ q, children }) {', ...c, '}']
    expect(await face({ err: bad }, wrap(q.code))).toBe('Hỏng rồi')
    expect(await face({ err: bad }, wrap(q.fixedCode))).toBe('Thử lại')
  })
  test('p2c, s5e: trang ráp xong hiện danh sách', async () => {
    const p = await mount(h(page(makeUseApi(fakeApi(['A', 'B']).api))))
    expect(p.texts('li')).toEqual(['A', 'B'])
    const code = ['function P() {', fill('16-04-s5e')[0]!, 'return (', ...fill('16-04-s5e').slice(1), '</DataView>', ');', '}']
    const p2 = await mount(h(run<Any>(code, { useApi: makeUseApi(fakeApi(['A', 'B']).api), DataView, List }, 'P')))
    expect(p2.texts('li')).toEqual(['A', 'B'])
  })
  test('p2d, s6e: thêm xong phải reload thì sân mới mới hiện', async () => {
    const db = ['A']
    const api = () => Promise.resolve([...db])
    const send = async (_: string, p: string) => { db.push(p) }
    const build = (lines: string[]) => run<Any>(['function P({ path }) {', ...lines, "return <button onClick={() => add('B')}>{(data ?? []).join('')}</button>;", '}'], { useApi: makeUseApi(api), send }, 'P')
    const good = fill('16-04-p2d')
    const p = await mount(h(build(good), { path: '/pitches' }))
    await p.click('A')
    expect(p.text()).toBe('AB')
    db.length = 1
    const old = await mount(h(build(good.filter((l) => l.trim() !== 'reload();')), { path: '/pitches' }))
    await old.click('A')
    expect(old.text()).toBe('A')
  })
  test('s6c: reload không ngoặc thì chờ bấm, có ngoặc thì gọi ngay lúc vẽ', async () => {
    const count = async (tokens?: string[]) => {
      let n = 0
      await mount(run<ReactNode>([], { reload: () => { n++ } }, fill('16-04-s6c', tokens).join('\n')))
      return n
    }
    expect(await count()).toBe(0)
    expect(await count(['reload()', 'Thử lại'])).toBe(1)
  })
})
