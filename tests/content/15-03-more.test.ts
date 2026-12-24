import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w15/15-03'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const question = <K extends QuestionKind>(id: string, kind: K) => all.find((q): q is QuestionOf<K> => q.id === id && q.kind === kind)!

describe('15.3 cùng một câu spec, hai kết quả', () => {
  test.each(['15-03-m2', '15-03-m6', '15-03-s5e', '15-03-s6d'])('%s', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (...x: unknown[]) => out.push(x.join(' ')) } })
    expect(out.join('\n')).toBe(q.answer)
  })
  test('m6: 30% của 125005 đúng là 37501.5', () => expect(125005 * 0.3).toBe(37501.5))
})

describe('15.3 ví dụ khớp với luật', () => {
  const password = (lines: string[]) => /"password": "(.*)"/.exec(lines.join('\n'))![1]!
  test('m8: ví dụ cũ phạm luật 8 ký tự, ví dụ mới thì không', () => {
    const q = question('15-03-m8', 'spot')
    expect(password(q.code).length).toBeLessThan(8)
    expect(password(q.fixedCode).length).toBeGreaterThanOrEqual(8)
  })
  test('s6b: giờ trong ví dụ phải nằm trong luật', () => {
    const q = question('15-03-s6b', 'spot')
    const hours = (lines: string[]) => Number(/"hours": (\d+)/.exec(lines.join('\n'))![1])
    expect(hours(q.code)).toBeGreaterThan(3)
    expect(hours(q.fixedCode)).toBeLessThanOrEqual(3)
  })
  test('p2d: chạm mép thì không trùng, gối lên nhau thì trùng', async () => {
    const rule = question('15-03-p2d', 'forge').accepts[0]![0]!.replace(' và ', ' && ')
    const clash = (a1: number, a2: number, b1: number, b2: number) => runCode([], { a1, a2, b1, b2 }, rule)
    expect(await clash(8, 9, 9, 10)).toBe(false)
    expect(await clash(8, 10, 9, 11)).toBe(true)
    expect(await clash(8, 11, 9, 10)).toBe(true)
  })
})
