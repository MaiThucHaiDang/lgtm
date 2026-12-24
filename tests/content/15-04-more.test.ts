import express, { type RequestHandler } from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w15/15-04'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { isJson, notFound, onError, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const ofKind = <K extends QuestionKind>(kind: K) => all.filter((q): q is QuestionOf<K> => q.kind === kind)

const requireAuth: RequestHandler = (req, res, next) => (req.headers.authorization ? next() : void res.status(401).json({}))
/** Cửa nào cũng làm một việc: đọc body nếu cần, ngã nếu database sập, rồi đáp con số của mình. */
const handler = (status: number, needsBody: boolean): RequestHandler => (req, res) => {
  if (needsBody) Object.keys(req.body as object)
  if (req.headers['x-crash']) throw new Error('database sập')
  res.status(status).json({ ok: true })
}

describe('15.4 bản vẽ chạy trên Express thật', () => {
  const orders = ofKind('order')
  test('đủ câu', () => expect(orders).toHaveLength(11))
  test.each(orders.map((q) => [q.id, q] as const))('%s: chạy nguyên văn code trong đề', async (_id, q) => {
    for (const ids of q.validOrders) {
      const app = quietExpress()
      const items = ids.map((id) => q.items.find((i) => i.id === id)!)
      const names = Object.fromEntries(items.flatMap((i) => (i.acts.type === 'route' ? [[/, (\w+)\)$/.exec(i.code)![1]!, handler(i.acts.status, i.acts.needsBody ?? false)]] : [])))
      await runCode(items.map((i) => i.code), { app, express, requireAuth, notFound, onError, ...names })
      await withServer(app, async (send) => {
        for (const r of q.simulate) {
          const body = r.body === 'ok' ? '{"a":1}' : r.body === 'broken' ? '{"a":' : undefined
          const got = await send(r.path, { method: r.method, body, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(r.token ? { Authorization: 'Bearer x' } : {}), ...(r.crash ? { 'x-crash': '1' } : {}) } })
          expect(`${r.label}: ${got.status}`).toBe(`${r.label}: ${r.expect}`)
          expect(isJson(got)).toBe(true)
        }
      })
    }
  })
})

describe('15.4 đoán kết quả', () => {
  test.each(ofKind('trace').map((q) => [q.id, q] as const))('%s', async (_id, q) => {
    const out: string[] = []
    await runCode(q.code!, { console: { log: (...x: unknown[]) => out.push(x.join(' ')) } })
    expect(out.join('\n')).toBe(q.answer)
  })
})
