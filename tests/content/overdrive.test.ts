import { expect, test } from 'vitest'
import { catalog } from '../../src/content'
import { chunk, overdriveDone, pickChunk, startOverdrive, typeChar } from '../../src/engine/overdrive'
import { Rng } from '../../src/engine/rng'

test('dòng Overdrive nào cũng cắt được 2–5 mảnh, ghép theo thứ tự hay gõ phím đều xong', async () => {
  const thin: string[] = []
  for (const level of await Promise.all(catalog.map((l) => l.load()))) {
    for (const line of level.overdrive) {
      const parts = chunk(line)
      expect(parts.length, line).toBeLessThanOrEqual(5)
      if (parts.length < 2) thin.push(line)
      expect(parts.join('').replaceAll(' ', ''), line).toBe(line.replaceAll(' ', ''))
      let od = startOverdrive(line, new Rng(7))
      for (const text of parts) {
        const step = pickChunk(od, od.chunks.findIndex((c) => !c.used && c.text === text))
        expect(step.hit, `${line} | ${text}`).toBe(true)
        od = step.od
      }
      expect(overdriveDone(od), line).toBe(true)
      od = startOverdrive(line, new Rng(8))
      for (let i = 0; i < line.length && !overdriveDone(od); i++) od = typeChar(od, od.line[od.pos]!).od
      expect(overdriveDone(od) && od.misses === 0 && od.chunks.every((c) => c.used), line).toBe(true)
    }
  }
  expect(thin).toEqual([])
})
