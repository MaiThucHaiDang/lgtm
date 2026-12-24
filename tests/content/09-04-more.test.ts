import express, { type Request, type Response } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w09/09-04'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
/** Lắp các mảnh vào chỗ trống. */
const fill = (id: string, pieces = question(id, 'forge').accepts[0]!) => {
  let i = 0
  return question(id, 'forge').template.map((l) => l.replace(/▢/g, () => pieces[i++]!))
}

interface Row { id: number; name?: string; shirt?: number; role?: string }
/** Mở server thật với cuốn sổ của màn, gắn code trong đề làm handler, gửi từng body một. */
async function play(code: string[], bodies: unknown[], id = 7) {
  const book: Record<number, Row> = { 7: { id: 7, name: 'Minh', shirt: 10, role: 'member' }, 8: { id: 8, name: 'Hà', shirt: 9, role: 'captain' } }
  const minh = book[7]!
  const taken = (n: number, me?: Row) => Object.values(book).some((p) => p !== me && p.shirt === n)
  const nextId = () => Math.max(...Object.keys(book).map(Number)) + 1
  const app = quietExpress()
  app.use(express.json())
  const named = code[0]!.match(/^function (\w+)/)?.[1]
  app.post('/members/:id', async (req: Request, res: Response) => {
    const own = (name: string) => code.some((l) => new RegExp(`const (${name}\\b|\\{[^}]*\\b${name}\\b)`).test(l))
    const save = (name?: string, shirt?: number) => { Object.assign(minh, { name, shirt }); res.json(minh) }
    const have: Record<string, unknown> = { req, res, book, taken, nextId, save, all: Object.values(book), m: book[Number(req.params.id)], id: nextId(), name: req.body.name, shirt: req.body.shirt, b: req.body }
    const scope = Object.fromEntries(Object.entries(have).filter(([k]) => named || !own(k)))
    if (named) (await runCode(code, scope, named) as (a: Request, b: Response) => void)(req, res)
    else await runCode(code, scope)
    if (!res.headersSent) res.json(minh)
  })
  return withServer(app, async (send) => {
    const got: number[] = []
    let last = ''
    for (const body of bodies) {
      const r = await send(`/members/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      got.push(r.status)
      last = r.text
    }
    return { got, last, minh, book, size: Object.keys(book).length }
  })
}
const SELF = { id: 7, name: 'Minh', shirt: 10, role: 'member' }

describe('9.4 dòng sai và bản sửa', () => {
  test.each([
    ['09-04-p2a', { name: 'An', role: 'captain' }, 'role', 'captain', 'member', [200, 200]],
    ['09-04-p2b', { name: 'An', shirt: 0 }, 'name', 'An', 'Minh', [400, 400]],
    ['09-04-p2f', { name: 'An', role: 'captain' }, 'role', 'captain', 'member', [200, 200]],
    ['09-04-p2g', { shirt: -5 }, 'shirt', -5, 10, [200, 400]],
    ['09-04-p2h', { name: 'An', shirt: 10 }, 'name', 'Minh', 'An', [409, 200]],
    ['09-04-s5e', { name: 'An', role: 'captain' }, 'role', 'captain', 'member', [200, 200]],
    ['09-04-s6b', { name: '', shirt: 5 }, 'shirt', 5, 10, [400, 400]],
  ] as const)('%s', async (id, body, field, bad, good, codes) => {
    const q = question(id, 'spot')
    const [a, b] = [await play(q.code, [body]), await play(q.fixedCode, [body])]
    expect([a.minh[field], b.minh[field]]).toEqual([bad, good])
    expect([a.got[0], b.got[0]]).toEqual(codes)
  })

  test('p2c, p2d: trùng số áo', async () => {
    const go = async (code: string[]) => { const r = await play(code, [{ name: 'An', shirt: 10 }]); return [r.got[0], r.size] }
    const [c, d] = [question('09-04-p2c', 'spot'), question('09-04-p2d', 'spot')]
    expect([await go(c.code), await go(c.fixedCode)]).toEqual([[409, 3], [409, 2]])
    expect([await go(d.code), await go(d.fixedCode)]).toEqual([[500, 2], [409, 2]])
  })

  test('p2e, m8: tạo người mới', async () => {
    const go = async (code: string[]) => { const r = await play(code, [{ name: 'An', shirt: 5, id: 8, role: 'captain' }]); return [r.got[0], JSON.parse(r.last)] }
    const [e, m] = [question('09-04-p2e', 'spot'), question('09-04-m8', 'spot')]
    expect(await go(e.code)).toMatchObject([201, { id: 8 }])
    expect(await go(e.fixedCode)).toEqual([201, { id: 9, name: 'An', shirt: 5 }])
    expect(await go(m.code)).toMatchObject([201, { role: 'captain' }])
    expect(await go(m.fixedCode)).toMatchObject([201, { id: 9, role: 'member' }])
  })
})

describe('9.4 ghép mảnh', () => {
  test('p1a, p1b, s6a: chỉ chép ô trong mẫu', async () => {
    const body = { name: 'An', role: 'captain', id: 99 }
    for (const id of ['09-04-p1a', '09-04-p1b', '09-04-s6a']) expect((await play(fill(id), [body])).minh).toEqual({ ...SELF, name: 'An' })
    expect((await play(fill('09-04-p1b', ["'name'", "'role'"]), [body])).minh.role).toBe('captain')
    expect((await play(fill('09-04-s6a'), [{ phone: '0900' }])).minh).toHaveProperty('phone', '0900')
    expect((await play(fill('09-04-s5c'), [body])).minh).toEqual({ ...SELF, name: 'An' })
  })
  test('p1c: ba lý do, ba con số', async () => {
    const code = fill('09-04-p1c')
    expect((await play(code, [{ name: 'An' }], 50)).got).toEqual([404])
    expect((await play(code, [{ name: '' }, { shirt: 9 }, { shirt: 10 }])).got).toEqual([400, 409, 200])
  })
  test('p1d, p1g: thêm người', async () => {
    const made = await play(fill('09-04-p1d'), [{ name: 'An', shirt: 5, role: 'captain' }])
    expect([made.got, JSON.parse(made.last)]).toEqual([[201], { id: 9, name: 'An', shirt: 5, role: 'member' }])
    const r = await play(fill('09-04-p1g'), [{ name: 'An', shirt: 10 }, { name: 'An', shirt: 5 }])
    expect([r.got, r.size]).toEqual([[409, 201], 3])
  })
  test('p1e: gom ô sai rồi mới lưu', async () => {
    const r = await play(fill('09-04-p1e'), [{ name: '', shirt: 0 }])
    expect([r.got, r.last, r.minh]).toEqual([[400], '["name","shirt"]', SELF])
    expect((await play(fill('09-04-p1e'), [{ name: 'An', shirt: 5 }])).minh).toMatchObject({ name: 'An', shirt: 5, role: 'member' })
  })
  test('p1f: xoá', async () => {
    const r = await play(fill('09-04-p1f'), [{}, {}])
    expect([r.got, r.size]).toEqual([[204, 404], 1])
  })
  test('p1h, s6e: trùng với người khác mới là trùng', async () => {
    expect((await play(fill('09-04-p1h'), [{ shirt: 10 }, { shirt: 9 }])).got).toEqual([200, 409])
    expect((await play(fill('09-04-p1h', ['p.id === m.id', '409']), [{ shirt: 10 }, { shirt: 9 }])).got).toEqual([409, 200])
    expect((await play(fill('09-04-s6e'), [{ shirt: 0 }, { shirt: 9 }])).got).toEqual([400, 409])
  })
})

describe('9.4 đoán kết quả', () => {
  const run = (id: string, bodies: unknown[]) => play(question(id, 'trace').code!, bodies)
  test('p3a, p3b, p3c, p3e: sổ ghi gì', async () => {
    const a = await run('09-04-p3a', [{ shirt: -5, id: 99 }])
    expect([a.got[0], a.last]).toEqual([200, '{"id":99,"name":"Minh","shirt":-5,"role":"member"}'])
    const b = await run('09-04-p3b', [{ name: 'An', shirt: 0 }])
    expect([b.got[0], b.minh]).toEqual([400, { ...SELF, name: 'An' }])
    const c = await run('09-04-p3c', [{ name: 'An' }])
    expect([c.last, c.minh.shirt]).toEqual(['{"id":7,"name":"An","role":"member"}', undefined])
    const e = await run('09-04-p3e', [{ name: 'An', role: 'captain' }])
    expect([e.got[0], e.last]).toEqual([200, '{"id":7,"name":"An","shirt":10,"role":"member"}'])
  })
  test('p3d, p3f, p3g: các con số', async () => {
    const d = await run('09-04-p3d', [{ name: 'An', shirt: 5 }, { name: 'An', shirt: 5 }])
    expect([d.got.join(', '), d.size]).toEqual([question('09-04-p3d', 'trace').answer, 3])
    const f = await run('09-04-p3f', [{}, {}])
    expect(f.got.join(', ')).toBe(question('09-04-p3f', 'trace').answer)
    const g = await run('09-04-p3g', [{ name: '', shirt: 0 }])
    expect([g.got[0], g.last, g.minh]).toEqual([400, '["name","shirt"]', SELF])
  })
  test('s5d, s6c: câu tập', async () => {
    expect((await run('09-04-s5d', [{ name: 'An' }])).minh.shirt).toBe(10)
    const c = await run('09-04-s6c', [{ shirt: 9 }])
    expect([c.got[0], c.minh]).toEqual([409, SELF])
  })
  test('m5, s6f: in ra terminal', async () => {
    const printed: unknown[] = []
    const console = { log: (x: unknown) => void printed.push(x) }
    await runCode(question('09-04-m5', 'trace').code!, { console, req: { body: { name: 'An', role: 'captain' } } })
    await runCode(question('09-04-s6f', 'trace').code!, { console, nextId: () => 9, req: { body: { name: 'An', id: 7 } } })
    expect(printed.map(String)).toEqual([question('09-04-m5', 'trace').answer, question('09-04-s6f', 'trace').answer])
  })
  test('m1: ba cách chép', async () => {
    const body = { name: 'An', role: 'captain' }
    const roles = []
    for (const line of question('09-04-m1', 'parry').options) roles.push((await play([line], [body])).book[7]!.role)
    expect(roles).toEqual(['member', 'captain', 'captain'])
  })
})
