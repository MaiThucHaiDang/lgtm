import { execFile } from 'node:child_process'
import type { AddressInfo } from 'node:net'
import { promisify } from 'node:util'
import express from 'express'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w10/10-03'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { onError, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const ofKind = <K extends QuestionKind>(kind: K) => all.filter((q): q is QuestionOf<K> => q.kind === kind)
const question = <K extends QuestionKind>(id: string, kind: K) => ofKind(kind).find((q) => q.id === id)!

/** Đề có khi chỉ trích phần ruột của route. */
const whole = (code: string[]) => (code.some((l) => l.startsWith('app.post')) ? code : ["app.post('/rides', (req, res) => {", 'const { name, bikes } = req.body;', ...code, '});'])
const RIGHT = [
  "if (typeof name !== 'string' || name.length < 1 || name.length > 12) return res.sendStatus(400);",
  'if (!Number.isInteger(bikes) || bikes < 1) return res.sendStatus(400);',
  'rides.push({ name, bikes });', 'res.sendStatus(201);',
]
async function build(code: string[]) {
  const rides: unknown[] = []
  const app = quietExpress()
  app.use(express.json())
  await runCode(whole(code), { app, rides })
  app.use(onError)
  return { app, rides }
}
async function post(code: string[], body: string) {
  const { app, rides } = await build(code)
  const r = await withServer(app, (send) => send('/rides', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }))
  return { status: r.status, text: r.text, rides: rides.length }
}
const valid = async (body: string) => (await post(RIGHT, body)).status === 201
const HA = (bikes: string) => `{"name": "Hà", "bikes": ${bikes}}`

describe('10.3 rèn món độc', () => {
  const forges = ofKind('forge').filter((q) => q.template.some((l) => l.startsWith('curl')))
  test('đủ câu', () => expect(forges).toHaveLength(9))
  test.each(forges.map((q) => [q.id, q] as const))('%s: chỉ đáp án mới lọt qua lỗ', async (_id, q) => {
    const cut = q.template.indexOf('// bạn gửi:')
    const server = q.template.slice(1, cut)
    const json = q.template.slice(cut + 1).join('\n').match(/'(\{[\s\S]*\})'/)![1]!
    const holes: string[] = []
    for (const t of q.tokens.filter((x) => x !== '--json')) {
      const body = json.replace('▢', () => t)
      const got = (await post(server, body)).status
      const ok = await valid(body)
      if (ok) expect(got).toBe(201)
      else if (got !== 400) holes.push(t)
    }
    expect(holes).toEqual([q.accepts[0]!.at(-1)])
    if (q.id === '10-03-p1f') expect((await post(server, '{"bikes": 2}')).status).toBe(500)
  })
  test('p1e: chạy bằng curl thật', async () => {
    const q = question('10-03-p1e', 'forge')
    const cut = q.template.indexOf('// bạn gửi:')
    const { app, rides } = await build([...q.template.slice(1, cut - 1), 'rides.push({ name, bikes });', q.template[cut - 1]!])
    const server = app.listen(0, '127.0.0.1')
    await new Promise((r) => server.once('listening', r))
    let i = 0
    const cmd = q.template.slice(cut + 1).join('\n').replace(/▢/g, () => q.accepts[0]![i++]!)
      .replace('localhost:3001', `127.0.0.1:${(server.address() as AddressInfo).port}`)
      .replace('curl ', "curl -s -o /dev/null -w '%{http_code}' ")
    try {
      expect((await promisify(execFile)('bash', ['-c', cmd])).stdout).toBe('201')
      expect(rides).toEqual([{ name: 'Hà', bikes: -2 }])
    } finally {
      server.close()
    }
  })
})

describe('10.3 đoán kết quả', () => {
  test.each([
    ['10-03-m4', HA('-2')], ['10-03-p2a', '{"name": "Hà"}'], ['10-03-p2c', '{"bikes": 2}'], ['10-03-p2g', HA('"2"')],
    ['10-03-p2h', '{"name": "Hà Đạp Xe 12", "bikes": 1}'], ['10-03-s5e', HA('0')], ['10-03-s6b', HA('"hai"')], ['10-03-s6c', '{"bikes": 1}'],
  ])('%s: mã trả lời', async (id, body) => {
    const q = question(id, 'trace')
    expect(String((await post(q.code!, body)).status)).toBe(q.answer)
  })
  test('p2b, p2f: nội dung trả lời', async () => {
    const b = question('10-03-p2b', 'trace')
    expect((await post(b.code!, '{"bikes": "3"}')).text).toBe(b.answer)
    const f = question('10-03-p2f', 'trace')
    expect((await post(f.code!, '{"bikes": -5}')).text).toBe(`{"total":${f.answer}}`)
  })
  test('p2d: đáp 400 mà sổ vẫn có rác', async () => {
    const q = question('10-03-p2d', 'trace')
    const r = await post(q.code!, HA('-2'))
    expect([r.status, `${r.rides} lượt`]).toEqual([400, q.answer])
  })
  test('p2e: T1 xanh, T2 đỏ', async () => {
    const { code } = question('10-03-p2e', 'trace')
    expect([(await post(code!, HA('2'))).status, (await post(code!, HA('-2'))).status]).toEqual([201, 201])
  })
  test('tên 12 ký tự được nhận, 13 thì không', async () => {
    const { code } = question('10-03-p2h', 'trace')
    expect('Hà Đạp Xe 12').toHaveLength(12)
    expect((await post(code!, JSON.stringify({ name: 'a'.repeat(13), bikes: 1 }))).status).toBe(400)
  })
})

/** Bài test trong đề có xanh không, khi chạy với server này. */
async function green(testCode: string[], server: string[]) {
  let body: () => Promise<void> = async () => {}
  const send = async (x: unknown) => post(server, JSON.stringify(x))
  const lines = testCode[0]!.startsWith('test(') ? testCode : ["test('x', async () => {", ...testCode, '});']
  await runCode(lines, { test: (_n: string, f: () => Promise<void>) => { body = f }, send, expect })
  return body().then(() => true, () => false)
}
const BLIND = ['rides.push({ name, bikes });', 'res.sendStatus(201);']

describe('10.3 tìm dòng sai', () => {
  test.each([
    ['10-03-p3a', HA('-2'), 201], ['10-03-p3b', HA('-2'), 400], ['10-03-p3d', HA('"ba"'), 201],
    ['10-03-p3e', '{"name": "Siêu Nhân Đạp Xe Số Một", "bikes": 1}', 201], ['10-03-p3f', '{"bikes": 1}', 500], ['10-03-s6d', HA('-2'), 201],
  ])('%s: bản sai để lọt, bản sửa từ chối và sổ sạch', async (id, poison, before) => {
    const q = question(id, 'spot')
    const bad = await post(q.code, poison)
    expect(bad.status).toBe(before)
    if (id === '10-03-p3b') expect(bad.rides).toBe(1)
    const good = await post(q.fixedCode, poison)
    expect([good.status, good.rides]).toEqual([400, 0])
    expect((await post(q.fixedCode, HA('2'))).status).toBe(201)
  })
  test('p3a, p3d: món trong đề đã được chặn từ trước', async () => {
    expect((await post(question('10-03-p3a', 'spot').code, HA('0'))).status).toBe(400)
    expect((await post(question('10-03-p3d', 'spot').code, '{"name": "Hà"}')).status).toBe(400)
  })
  test.each(['10-03-p3c', '10-03-p3g', '10-03-s6e'])('%s: test cũ xanh dù server hở, test sửa bắt được', async (id) => {
    const q = question(id, 'spot')
    expect(await green(q.code, BLIND)).toBe(true)
    expect(await green(q.fixedCode, BLIND)).toBe(false)
    expect(await green(q.fixedCode, RIGHT)).toBe(true)
  })
})

test('10.3 test thật thà xanh cả khi server hở, test món độc thì đỏ', async () => {
  for (const id of ['10-03-m8', '10-03-s5c']) expect(await green(question(id, 'parry').code!, BLIND)).toBe(true)
  const q = question('10-03-s5d', 'forge')
  let i = 0
  const code = q.template.map((l) => l.replace('▢', () => q.accepts[0]![i++]!))
  expect(await green(code, BLIND)).toBe(false)
  expect(await green(code, RIGHT)).toBe(true)
})

test('10.3 những phép so sánh đã nói trong phần học', async () => {
  expect(await runCode([], {}, `[undefined < 1, "ba" < 1, "2" + 1, (7).length, Number.isInteger("2"), Number.isInteger(1.5), Number.isInteger(undefined), "Hà" > 12]`))
    .toEqual([false, false, '21', undefined, false, false, false, false])
  await expect(runCode([], {}, 'undefined.length')).rejects.toThrow(TypeError)
})
