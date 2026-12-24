import { format } from 'node:util'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w02/02-04'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const ofKind = <K extends QuestionKind>(kind: K) => all.filter((q): q is QuestionOf<K> => q.kind === kind)

/** Chạy nguyên văn code trong đề. Lỗi không ai hứng thì ghi tên lỗi, như người chơi thấy. */
async function printed(code: string[]) {
  const out: string[] = []
  try {
    await runCode(code, { console: { log: (...xs: unknown[]) => void out.push(format(...xs)) } })
  } catch (e) {
    out.push((e as Error).name)
  }
  return out.join(', ')
}
const value = (expression: string, scope: Record<string, unknown> = {}) => runCode([], scope, expression)
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}

test.each(ofKind('trace').map((q) => [q.id, q] as const))('%s in đúng như đáp án', async (_id, q) => {
  expect(await printed(q.code!)).toBe(q.answer)
})

const spots: Record<string, [string, string]> = {
  '02-04-s5d': ['0', '2'],
  '02-04-s6b': ['2', '0'],
  '02-04-p2a': ['2 0', '0 0'],
  '02-04-p2b': ['0, 0', '3, 0'],
  '02-04-p2c': ['20', '10'],
  '02-04-p2d': ['TypeError', 'Hà tới lấy'],
  '02-04-p2e': ['chưa chọn đá', 'đã nhận'],
  '02-04-p2f': ['NaN', '18000'],
  '02-04-p2g': ['Chào null', 'Chào bạn'],
  '02-04-p2h': ['TypeError', '0'],
}
test.each(ofKind('spot').map((q) => [q.id, q] as const))('%s bản sai hỏng, bản sửa đúng', async (id, q) => {
  expect([await printed(q.code), await printed(q.fixedCode)]).toEqual(spots[id])
})

const forged: Record<string, string> = {
  '02-04-s5f': '1 0', '02-04-s6c': '1', '02-04-p3a': '0 khách', '02-04-p3b': '15000', '02-04-p3c': '0 1, 2', '02-04-p3d': 'tới lấy',
}
test.each(ofKind('forge').map((q) => [q.id, q] as const))('%s chỉ đúng một cách ghép', async (id, q) => {
  const good: string[][] = []
  for (const a of q.tokens) for (const b of q.tokens) if (a !== b && (await printed(fill(q.template, [a, b]))) === forged[id]) good.push([a, b])
  expect(good).toEqual(q.accepts)
})

describe('2.4 câu hỏi nhanh', () => {
  test("nhóm “không” có 0, '', null, undefined, NaN, false; '0' và [] là “có”", async () => {
    for (const x of ['false', '0', "''", 'null', 'undefined', 'NaN']) expect(await value(`Boolean(${x})`), x).toBe(false)
    for (const x of ["'0'", '[]', "'không'"]) expect(await value(`Boolean(${x})`), x).toBe(true)
  })
  test('m2, m6, p3e ?? giữ 0, chuỗi rỗng, false; || thì không', async () => {
    for (const x of ['0', "''", 'false']) expect([await value(`${x} ?? 9`), await value(`${x} || 9`)]).toEqual([await value(x), 9])
    expect([await value('null ?? 9'), await value('undefined ?? 9')]).toEqual([9, 9])
  })
  test('m5 lời dặn sẵn chỉ dùng cho undefined', async () => {
    const pha = (co: unknown = 'vừa') => co
    expect([pha(), pha(''), pha(null), pha(0)]).toEqual(['vừa', '', null, 0])
  })
  test('m7, p3f chép sau thì thắng, bản cũ còn nguyên', async () => {
    expect(await value('({ ...{ d: 1 }, ...{ d: 2 } }).d')).toBe(2)
    const state = { trang: 1 }
    expect({ ...state, trang: 2 }.trang).toBe(2)
    expect(state.trang).toBe(1)
  })
  test('m8, s6f câu lỗi và chỗ đặt dấu ?.', async () => {
    await expect(value('don.giao.nha', { don: {} })).rejects.toThrow("Cannot read properties of undefined (reading 'nha')")
    await expect(value('don?.giao.nha', { don: {} })).rejects.toThrow(TypeError)
    expect(await value('don.giao?.nha', { don: {} })).toBeUndefined()
    await expect(value('don.giao.nha?', { don: {} })).rejects.toThrow(SyntaxError)
  })
})
