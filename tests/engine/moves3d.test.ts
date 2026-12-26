import { readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import { wrap } from '../../src/arena3d/Arena3D'
import { Limbs, movesOf } from '../../src/arena3d/moves'

const OTHER = /^(place|suit|minion)-|^(player|sphinx|leech|centipede)\./
const people = readdirSync('src/arena3d/models').filter((f) => !OTHER.test(f)).map((f) => f.replace('.glb', ''))

/** Quãng dao động lớn nhất của các khớp khi gồng hết cỡ. */
const range = (name: string, calm: boolean, dt: number) => {
  const l = new Limbs(movesOf(name), calm), min = new Float32Array(15).fill(9), max = new Float32Array(15).fill(-9)
  for (let t = 0; t < 12; t += dt) { l.update(t, dt, 1, 0, 0); if (t > 3) l.now.forEach((v, i) => { min[i] = Math.min(min[i]!, v); max[i] = Math.max(max[i]!, v) }) }
  return Math.max(...max.map((v, i) => v - min[i]!))
}

it('boss dáng người nào cũng có dáng riêng', () => {
  expect(people.length).toBeGreaterThanOrEqual(20)
  expect(new Set(people.map(movesOf)).size).toBe(people.length)
})
it.each(people)('%s: máy giật vẫn không văng khớp, giảm chuyển động thì dịu hơn', (name) => {
  const l = new Limbs(movesOf(name), false)
  for (let i = 0; i < 400; i++) l.update(i * 0.05, 0.05, i % 40 < 20 ? 1 : 0, i % 40 > 30 ? 1 : 0, i % 7 === 0 ? 1 : 0)
  expect(Math.max(...l.now.map(Math.abs))).toBeLessThan(3.2)
  expect(range(name, true, 0.016)).toBeLessThan(range(name, false, 0.016))
})
it('dòng code dài thì xuống hai dòng ở chỗ dễ đọc, không mất chữ', () => {
  expect(wrap('next()', 20)).toEqual(['next()'])
  const line = 'const user = await User.findOne({ where: { id } }).catch(next)'
  const rows = wrap(line, 24)
  expect(rows).toHaveLength(2)
  expect(rows.join('').replaceAll(' ', '')).toBe(line.replaceAll(' ', ''))
})
