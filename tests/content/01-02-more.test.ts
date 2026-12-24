import type { AddressInfo } from 'node:net'
import { createServer } from 'node:http'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w01/01-02'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const forged = (id: string) => {
  const q = question(id, 'forge')
  let i = 0
  return q.template.join('\n').replace(/▢/g, () => q.accepts[0]![i++]!)
}
const same = (a: string, b: string) => new URL(a).origin === new URL(b).origin

describe('1.2 đoán kết quả', () => {
  test.each(['01-02-m3', '01-02-s5d', '01-02-s6e', '01-02-p3b', '01-02-p3d', '01-02-p3e', '01-02-p3f'])('%s', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (...x: unknown[]) => void out.push(x.join(' ')) } })
    // console.log in null là «null», còn join thì bỏ trống.
    expect(out.map((l) => (l.endsWith('| ') ? `${l}null` : l))).toEqual([q.answer])
  })
  test.each([
    ['01-02-m8', '/san?gio=18&loai=co'],
    ['01-02-s6b', '/sach?mau=do#trang12'],
    ['01-02-p3a', '/san?gio=18#gia'],
    ['01-02-p3c', '/books?page=2'],
    ['01-02-p3g', '/san/7?gio=18#gia'],
  ])('%s server thấy gì', async (id, path) => {
    const q = question(id, 'trace')
    const out: string[] = []
    const app = quietExpress()
    await runCode(q.code!, { app, console: { log: (...x: unknown[]) => void out.push(x.join(' ')) } })
    await withServer(app, (send) => send(path))
    expect(out).toEqual([q.answer])
  })
})

describe('1.2 origin', () => {
  test.each([['01-02-p2a', false], ['01-02-p2b', false], ['01-02-p2c', true]] as const)('%s', (id, want) => {
    const [a, b] = question(id, 'parry').code!
    expect(same(a!, b!)).toBe(want)
  })
  test('p2d, p2f, p2g, s6a, s5e', () => {
    expect(same('https://www.san.vn', 'https://san.vn')).toBe(false)
    expect(same('http://localhost:5173', 'http://localhost:5173/api/san')).toBe(true)
    expect(same('http://localhost:3001', 'http://127.0.0.1:3001')).toBe(false)
    expect(same('https://a.vn/x', 'https://a.vn:443/y')).toBe(true)
    expect(same('https://san.vn', 'https://san.vn:80')).toBe(false)
  })
  test('p2e, p2h chỉ một phương án cùng origin', () => {
    for (const [id, home] of [['01-02-p2e', 'https://shop.vn/ao?mau=do'], ['01-02-p2h', 'https://san.vn']] as const) {
      const q = question(id, 'parry')
      expect(q.options.filter((o) => same(o, home))).toEqual([q.answer])
    }
  })
})

describe('1.2 chém đốt', () => {
  const url = (code: string[]) => new URL(code.join(''))
  test('p1a https tới server http thì gãy, http thì được', async () => {
    const q = question('01-02-p1a', 'spot')
    await withLocal(async (port) => {
      const go = (code: string[]) => fetch(code.join('').replace(':3001', `:${port}`)).then((r) => r.status, () => 'gãy')
      expect([await go(q.code), await go(q.fixedCode)]).toEqual(['gãy', 200])
    })
  })
  test('p1c thiếu dấu ? thì 404', async () => {
    const q = question('01-02-p1c', 'spot')
    const app = quietExpress()
    app.get('/books', (req, res) => void res.json(req.query.page))
    const go = (code: string[]) => withServer(app, async (send) => (await send(code[3]!)).status)
    expect([await go(q.code), await go(q.fixedCode)]).toEqual([404, 200])
  })
  test('p1d, m7 dấu # nuốt query', () => {
    const q = question('01-02-p1d', 'spot')
    expect([url(q.code).searchParams.get('page'), url(q.fixedCode).searchParams.get('page')]).toEqual([null, '2'])
    expect(new URL('http://a.vn/san#page=2').search).toBe('')
    expect(new URL(`http://a.vn${question('01-02-m7', 'parry').answer.replace('Đổi thành ', '')}`).searchParams.get('page')).toBe('2')
  })
  test('p1g dấu & trong tên', () => {
    const q = question('01-02-p1g', 'spot')
    const get = (code: string[]) => new URL(`http://a.vn${code.join('')}`).searchParams
    expect([get(q.code).get('ten'), get(q.fixedCode).get('ten'), get(q.fixedCode).get('trang')]).toEqual(['Ca', 'Ca&Rau', '1'])
    expect(encodeURIComponent('Ca&Rau')).toBe('Ca%26Rau')
  })
  test('p1h, s5b, s5f, s5a, m1 tên của từng đốt', () => {
    const u = url(question('01-02-p1h', 'spot').code)
    expect([u.protocol, u.hostname, u.port, u.pathname, u.search, u.hash]).toEqual(['http:', 'localhost', '8000', '/pitch.html', '?date=24', '#gia'])
    expect(url(question('01-02-s5b', 'spot').code).search).toBe('?mau=do')
    expect(new URL('http://san.vn:8000/san/7').hostname).toBe(question('01-02-s5a', 'parry').answer)
    expect(new URL('http://a.vn/san/7?gio=18#gia').hash).toBe(question('01-02-s5f', 'parry').answer)
  })
  test('s6c cổng không ai mở thì bị từ chối', async () => {
    const q = question('01-02-s6c', 'spot')
    let closed = 0
    await withLocal(async (port) => { closed = port })
    const err = await fetch(q.code.join('').replace(':3100', `:${closed}`)).catch((e) => e.cause.code)
    expect(err).toBe('ECONNREFUSED')
  })
  test('m2, s5c, s6d ghép ra địa chỉ đúng', () => {
    expect(new URL(forged('01-02-m2')).pathname).toBe('/api/pitches/7')
    expect([new URL(forged('01-02-s5c')).port, new URL(forged('01-02-s5c')).search]).toEqual(['8000', '?gio=18'])
    expect(Object.fromEntries(new URL(`http://a.vn${forged('01-02-s6d')}`).searchParams)).toEqual({ mau: 'do', page: '2' })
  })
})

async function withLocal(run: (port: number) => Promise<void>) {
  const server = createServer((_req, res) => void res.end('ok')).listen(0)
  await new Promise((r) => server.once('listening', r))
  await run((server.address() as AddressInfo).port).finally(() => { server.closeAllConnections(); server.close() })
}
