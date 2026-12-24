import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w16/16-06'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const question = <K extends QuestionKind>(id: string, kind: K) => all.find((q): q is QuestionOf<K> => q.id === id && q.kind === kind)!

describe('16.6 chạy code trong đề', () => {
  test.each(all.filter((q) => q.kind === 'trace').map((q) => q.id))('%s', async (id) => {
    const q = question(id, 'trace')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (...x: unknown[]) => out.push(x.join(' ')) } })
    expect(out.join('\n')).toBe(q.answer)
  })
})

describe('16.6 tình huống làm hai câu đáp khác nhau', () => {
  test('s2a: chỉ 9 tuổi là một bên gật, một bên lắc', () => {
    const free = (age: number) => age < 10
    const mustPay = (age: number) => age >= 8
    // Hai biển cãi nhau khi vừa được miễn phí vừa phải mua vé.
    expect(question('16-06-s2a', 'parry').options.filter((o) => free(parseInt(o)) && mustPay(parseInt(o)))).toEqual(['9 tuổi'])
  })
  test('s6e: chỉ khách 15 tuổi làm lộ ra', () => {
    const { ok, no } = question('16-06-s6e', 'oral').parts.test
    const fight = (s: string) => { const age = Number(/\d+/.exec(s)![0]); return (age < 16) === (age >= 14) }
    expect(fight(ok)).toBe(true)
    expect(no.some(fight)).toBe(false)
  })
  test('p1a: lượt muộn nhất vượt giờ mở cửa, bản sửa thì không', () => {
    const q = question('16-06-p1a', 'spot')
    const close = Number(/tới (\d+) giờ/.exec(q.code[0]!)![1])
    const end = (line: string) => Number(/(\d+) giờ$/.exec(line)![1])
    expect(end(q.code[2]!)).toBeGreaterThan(close)
    expect(end(q.fixedCode[2]!)).toBeLessThanOrEqual(close)
  })
  test('p2e: dấu đã chọn cho đúng 2 tiếng qua, thiếu một phút thì không', async () => {
    const [sign] = question('16-06-p2e', 'forge').accepts[0]!
    const can = (con: number) => runCode([], { con }, `con ${sign} 2`)
    expect(await can(2)).toBe(true)
    expect(await can(2 - 1 / 60)).toBe(false)
  })
})

describe('16.6 bấm hai lần, cùng lúc: hỏi database thật', () => {
  test('p3c: không dặn gì thì hai phiếu y hệt thành hai đơn', async () => {
    const { db, pool } = await database('CREATE TABLE loose (who text); CREATE TABLE strict (ticket text UNIQUE)')
    for (let i = 0; i < 2; i++) {
      await pool.query('INSERT INTO loose VALUES ($1)', ['minh'])
      await pool.query('INSERT INTO strict VALUES ($1) ON CONFLICT DO NOTHING', ['phieu-1'])
    }
    expect((await pool.query('SELECT * FROM loose')).rows).toHaveLength(2)
    expect((await pool.query('SELECT * FROM strict')).rows).toHaveLength(1)
    await db.close()
  })
  test('s5f, p3e: lưu sau đè lưu trước; kèm giá cũ trong WHERE thì người sau đổi 0 dòng', async () => {
    const { db, pool } = await database('CREATE TABLE pitches (id int, price int); INSERT INTO pitches VALUES (1, 200000)')
    await pool.query('UPDATE pitches SET price = 220000 WHERE id = 1')
    await pool.query('UPDATE pitches SET price = 180000 WHERE id = 1')
    expect((await pool.query('SELECT price FROM pitches')).rows).toEqual([{ price: 180000 }])

    await pool.query('UPDATE pitches SET price = 200000')
    const save = (price: number) => pool.query('UPDATE pitches SET price = $1 WHERE id = 1 AND price = 200000 RETURNING id', [price])
    expect((await save(220000)).rows).toHaveLength(1)
    expect((await save(180000)).rows).toHaveLength(0)
    await db.close()
  })
})
