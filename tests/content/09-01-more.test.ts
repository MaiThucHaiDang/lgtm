import express from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w09/09-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

interface Ball { id: number; color: string }
const red = (...ids: number[]): Ball[] => ids.map((id) => ({ id, color: 'red' }))

type Hit = [method: string, path: string, body?: object]
/** Kệ bóng với bốn việc robot làm sẵn; chạy nguyên văn route trong đề rồi gửi lần lượt từng phiếu. */
async function shop(code: string[], balls: Ball[], hits: Hit[]) {
  const app = quietExpress()
  app.use(express.json())
  const scope: Record<string, unknown> = {
    app, balls,
    add: (b: object) => { const ball = { id: Math.max(0, ...balls.map((x) => x.id)) + 1, ...b } as Ball; balls.push(ball); return ball },
    find: (id: string) => balls.find((b) => b.id === Number(id)),
    edit: (id: string, b: object) => Object.assign(balls.find((x) => x.id === Number(id))!, b),
    remove: (id: string) => { const i = balls.findIndex((b) => b.id === Number(id)); if (i >= 0) balls.splice(i, 1); return i >= 0 },
  }
  if (code.some((l) => l.startsWith('const balls'))) delete scope.balls
  await runCode(code, scope)
  return withServer(app, async (send) => {
    const out: [number, string][] = []
    for (const [method, path, body] of hits) {
      const r = await send(path, body ? { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : { method })
      out.push([r.status, r.text])
    }
    return out
  })
}
const POST: Hit = ['POST', '/balls', { color: 'blue' }]
const PATCH: Hit = ['PATCH', '/balls/7', { color: 'blue' }]
const DEL: Hit = ['DELETE', '/balls/7']
const LIST: Hit = ['GET', '/balls']
const codes = (r: [number, string][]) => r.map(([s]) => s)

describe('9.1 tìm dòng sai', () => {
  // [câu, kệ, phiếu, bản sai trả gì, bản đúng trả gì]
  const blue = (id: number) => JSON.stringify({ id, color: 'blue' })
  const cases: [string, number[], Hit, [number, string], [number, string]][] = [
    ['09-01-m6', [7], POST, [200, blue(8)], [201, blue(8)]],
    ['09-01-p2a', [7], DEL, [200, '{"ok":true}'], [204, '']],
    ['09-01-p2b', [], LIST, [404, ''], [200, '[]']],
    ['09-01-p2c', [7], POST, [204, ''], [201, blue(8)]],
    ['09-01-p2e', [7], ['GET', '/balls/99'], [200, '[]'], [404, '']],
    ['09-01-p2f', [7], PATCH, [200, blue(8)], [200, blue(7)]],
    ['09-01-s5e', [7], DEL, [201, ''], [204, '']],
    ['09-01-s6a', [7], PATCH, [201, blue(7)], [200, blue(7)]],
  ]
  test.each(cases)('%s', async (id, shelf, hit, wrong, right) => {
    const q = question(id, 'spot')
    expect(await shop(q.code, red(...shelf), [hit])).toEqual([wrong])
    expect(await shop(q.fixedCode, red(...shelf), [hit])).toEqual([right])
  })
  test('09-01-p2d: route GET không nhận POST', async () => {
    const q = question('09-01-p2d', 'spot')
    expect(codes(await shop(q.code, [], [POST]))).toEqual([404])
    expect(codes(await shop(q.fixedCode, [], [POST]))).toEqual([201])
  })
  test('09-01-p2g và 09-01-s6c: bài test trên kệ trống', async () => {
    const send = async () => Response.json([])
    const p2g = question('09-01-p2g', 'spot')
    await expect(runCode(p2g.code, { send, expect, url: '/balls' })).rejects.toThrow()
    await runCode(p2g.fixedCode, { send, expect, url: '/balls' })
    const s6c = question('09-01-s6c', 'forge')
    const fill = (ts: string[]) => { let i = 0; return s6c.template.map((l) => l.replace('▢', () => ts[i++]!)) }
    for (const a of s6c.tokens) for (const b of s6c.tokens) {
      if (a === b) continue
      const ok = await runCode(fill([a, b]), { send, expect, url: '/balls' }).then(() => true, () => false)
      expect([a, b, ok]).toEqual([a, b, s6c.accepts.some((x) => x.join() === [a, b].join())])
    }
  })
})

describe('9.1 đoán kết quả', () => {
  test.each<[string, number[], Hit[], [number, string][]]>([
    ['09-01-m8', [7], [PATCH], [[200, '{"id":7,"color":"blue"}']]],
    ['09-01-p3b', [7], [DEL], [[204, '']]],
    ['09-01-p3d', [1, 2], [['GET', '/balls?color=purple']], [[200, '[]']]],
    ['09-01-s5d', [], [LIST], [[200, '[]']]],
    ['09-01-s6e', [1, 2], [['GET', '/balls?color=blue']], [[200, '[]']]],
  ])('%s', async (id, shelf, hits, want) => {
    expect(await shop(question(id, 'trace').code!, red(...shelf), hits)).toEqual(want)
  })
  test.each<[string, number[], Hit[]]>([
    ['09-01-p3a', [7], [DEL, DEL]],
    ['09-01-p3c', [], [LIST, POST, LIST]],
    ['09-01-p3e', [7], [PATCH]],
    ['09-01-p3g', [1, 2], [POST, ['GET', '/balls/3']]],
    ['09-01-s6b', [1], [POST]],
  ])('%s: dãy số', async (id, shelf, hits) => {
    const q = question(id, 'trace')
    expect(codes(await shop(q.code!, red(...shelf), hits)).join(', ')).toBe(q.answer)
  })
  test('09-01-p3f: app phía khách, server đúng chuẩn', async () => {
    const q = question('09-01-p3f', 'trace')
    let shelf = red(7)
    const send = async (method: string) => {
      if (method === 'GET') return Response.json(shelf)
      shelf = []
      return new Response(null, { status: 204 })
    }
    const printed: unknown[] = []
    await runCode(q.code!, { send, console: { log: (x: unknown) => void printed.push(x) } })
    expect(printed).toEqual(['Đã bỏ', []])
  })
})

describe('9.1 các câu còn lại', () => {
  test('ráp code: chỉ đáp án khai báo là đúng', async () => {
    for (const [id, hit, want] of [['09-01-m4', POST, [201, '{"id":8,"color":"blue"}', 2]], ['09-01-s5c', DEL, [204, '', 0]]] as const) {
      const q = question(id, 'forge')
      for (const a of q.tokens) for (const b of q.tokens) {
        if (a === b) continue
        let i = 0
        const shelf = red(7)
        const got = await shop(q.template.map((l) => l.replace(/▢/g, () => [a, b][i++]!)), shelf, [hit]).then((r) => [...r[0]!, shelf.length], () => null)
        expect([id, a, b, JSON.stringify(got) === JSON.stringify(want)]).toEqual([id, a, b, q.accepts.some((x) => x.join() === [a, b].join())])
      }
    }
  })
  test('09-01-p1e: chỉ mở link GET là mất bóng', async () => {
    const shelf = red(1, 7)
    expect(codes(await shop(question('09-01-p1e', 'parry').code!, shelf, [['GET', '/balls/7/delete']]))).toEqual([204])
    expect(shelf).toEqual(red(1))
  })
  test('09-01-p1f, 09-01-s6d: đọc JSON từ thư 204 thì nổ lỗi', async () => {
    const send = async () => new Response(null, { status: 204 })
    await expect(runCode(question('09-01-p1f', 'parry').code!, { send, url: '/balls/7' })).rejects.toThrow(SyntaxError)
  })
  test('09-01-p1g, 09-01-s4a, 09-01-s4b: kệ trống là 200 và [], một quả không có là 404', async () => {
    const code = [...question('09-01-p2b', 'spot').fixedCode, ...question('09-01-p2e', 'spot').fixedCode]
    expect(await shop(code, [], [LIST, ['GET', '/balls/7']])).toEqual([[200, '[]'], [404, '']])
  })
})
