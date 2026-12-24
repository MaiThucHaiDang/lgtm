import { describe, expect, test } from 'vitest'
import { catalog } from '../../src/content'
import { conceptById } from '../../src/content/concepts'
import { coverage, isReadable, repoCards, repoConcepts } from '../../src/engine/repo'
import { Rng } from '../../src/engine/rng'

const app = `import express from 'express'
const app = express()
app.use(express.json())
// jwt.verify trong lời ghi chú thì không hỏi
export function requireAuth(req, res, next) {
  try {
    req.user = jwt.verify(token, secret, { algorithms: ['HS256'] })
    next()
  } catch { return res.status(401).json({ error: 'x' }) }
}
app.get('/bookings/:id', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM bookings WHERE id = $1 AND customer_id = $2', [req.params.id, req.user.id])
  if (!rows[0]) return res.sendStatus(404)
  res.json(rows[0])
})`

describe('thầy mở repo', () => {
  test('mẫu nào cũng trỏ tới một khái niệm có thật, và có màn dạy nó', async () => {
    const taught = new Set((await Promise.all(catalog.map((l) => l.load()))).flatMap((l) => l.teaches))
    for (const id of repoConcepts) { expect(conceptById.has(id), id).toBe(true); expect(taught.has(id), id).toBe(true) }
  })
  test('chỉ đúng dòng, đúng khái niệm, bỏ qua lời ghi chú', () => {
    const cards = repoCards([{ name: 'server/app.js', text: app }], conceptById, new Map(), new Rng(1))
    const at = (c: string) => cards.find((x) => x.concept === c)
    expect(at('auth.jwt-algorithms')?.where).toBe('server/app.js, dòng 7')
    expect(at('auth.ownership')?.code[at('auth.ownership')!.point! - 1]).toContain('customer_id = $2')
    expect(at('express.guard-on-route')?.where).toContain('dòng 11')
    expect(at('express.body-first')?.where).toContain('dòng 3')
    expect(cards.every((c) => !c.where!.includes('dòng 4,') && !c.where!.endsWith('dòng 4'))).toBe(true)
    expect(coverage(cards, { 'auth.ownership': { box: 3, due: 0, seen: 1, wrong: 0 } })).toEqual({ total: new Set(cards.map((c) => c.concept)).size, known: 1 })
  })
  test('một khái niệm tối đa hai dòng', () => {
    const text = Array.from({ length: 9 }, () => "app.use(express.json())").join('\n')
    expect(repoCards([{ name: 'a.js', text }], conceptById, new Map(), new Rng(1))).toHaveLength(2)
  })
  test('không mở file bí mật, thư viện hay file đã build', () => {
    expect(['server/.env', '.env.js', 'node_modules/x/a.js', 'web/dist/a.js', 'a.min.js', 'anh.png', 'package-lock.json'].filter(isReadable)).toEqual([])
    expect(['server/app.js', 'src/App.jsx', 'db/schema.sql', 'a.test.mjs', 'x.tsx'].every(isReadable)).toBe(true)
  })
})
