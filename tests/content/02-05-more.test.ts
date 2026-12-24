import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w02/02-05'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

describe('2.5 đoán kết quả của brief thiếu', () => {
  test.each(['02-05-m2', '02-05-m5', '02-05-s5e', '02-05-s6d'])('%s in đúng', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => void out.push(String(x)) } })
    expect(out).toEqual([q.answer])
  })
  test('m2: không kể hoa thường thì ra 2', () => {
    expect(['Sổ tay', 'Bút', 'sổ mới'].filter((n) => n.toLowerCase().includes('sổ'))).toHaveLength(2)
  })
})

/** Hàm viết đúng theo contract của các brief trong màn. */
function cartTotal(items: { price: number; qty: number }[]) {
  for (const i of items) if (i.price < 0 || !Number.isInteger(i.qty) || i.qty <= 0) throw new RangeError('món sai')
  if (items.length === 0) return 0
  const sum = items.reduce((s, i) => s + i.price * i.qty, 0)
  return Math.round(sum * 1.08 + (sum >= 500000 ? 0 : 30000))
}

describe('2.5 luật và ví dụ trong brief', () => {
  /** Đọc «hàng A → B» trong từng dòng ví dụ, trả về số dòng tính sai. */
  const wrong = (code: string[]) => code.flatMap((l, i) => {
    const m = l.match(/hàng (\d+) → (\d+)/)
    return m && cartTotal([{ price: Number(m[1]), qty: 1 }]) !== Number(m[2]) ? [i + 1] : []
  })
  test('p1g ví dụ lệch đúng một dòng', () => {
    const q = question('02-05-p1g', 'spot')
    expect([wrong(q.code), wrong(q.fixedCode)]).toEqual([q.answerLines, []])
  })
  test('s6e vé: chỉ dòng 4 sai', () => {
    const q = question('02-05-s6e', 'spot')
    const bad = (code: string[]) => code.flatMap((l, i) => {
      const m = l.match(/: (\d) lớn \+ (\d) trẻ = (\d+)/)
      if (!m) return []
      const [big, small, total] = m.slice(1).map(Number) as [number, number, number]
      return big * 50000 + small * 20000 - (big + small > 5 ? 10000 : 0) === total ? [] : [i + 1]
    })
    expect([bad(q.code), bad(q.fixedCode)]).toEqual([q.answerLines, []])
  })
  test('p1c, p2c, p3b: hai cách hiểu cho hai hoá đơn; bản rõ thì ném RangeError', () => {
    const items = [{ price: 45000, qty: 1 }, { price: 45000, qty: 1.5 }]
    const skip = cartTotal(items.filter((i) => Number.isInteger(i.qty)))
    expect(skip).toBe(78600)
    expect(() => cartTotal(items)).toThrow(RangeError)
    expect(() => cartTotal([{ price: -1, qty: 2 }])).toThrow(RangeError)
    expect(cartTotal([])).toBe(0)
  })
  test('p2f ra number 467400', () => {
    const total = cartTotal([{ price: 180000, qty: 2 }, { price: 45000, qty: 1 }])
    expect(String(total)).toBe(question('02-05-p2f', 'forge').accepts[0]![1])
    expect(typeof total).toBe('number')
  })
  test('p3f hai cách hiểu chỉ khác nhau đúng ở 500000', async () => {
    const [an, binh] = question('02-05-p3f', 'parry').code!
    const go = (line: string, sum: number) => runCode([], { sum }, line.split('//')[0]!)
    for (const sum of [499999, 500000, 500001]) expect((await go(an!, sum)) === (await go(binh!, sum))).toBe(sum !== 500000)
  })
})
