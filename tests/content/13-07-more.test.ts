import express from 'express'
import jwt from 'jsonwebtoken'
import { describe, expect, test } from 'vitest'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import level from '../../src/content/worlds/w13/13-07'
import { quietExpress, runCode, withServer } from './helpers'

type Row = Record<string, unknown>
const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === `13-07-${id}`)
  if (q?.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
const SECRET = 'bi-mat-chi-dung-trong-test-dai-hon-32-ky-tu'
const verify = (t: string) => jwt.verify(t, SECRET, { algorithms: ['HS256'] }) as Row

/** Chạy nguyên văn code trong đề như thân một handler. Tí đang đeo vòng tay, sân giá 200. */
async function run(code: string[], body: Row, scope: Row = {}, returns?: string) {
  const users: Row[] = [{ id: 'ti', name: 'Tí', phone: '1', role: 'customer', balance: 0 }, { id: 'minh', name: 'Minh', role: 'customer' }]
  const bookings: Row[] = []
  const sent: unknown[] = []
  const res = { status: () => res, json: (x: unknown) => void sent.push(x) }
  const findUser = (id: unknown) => users.find((u) => u['id'] === id)
  const given: Row = {
    users, bookings, res, findUser, me: users[0], jwt, SECRET,
    newId: () => 'moi', findPitch: () => ({ price: 200 }), pitch: { price: 200 },
    req: { body, user: { id: 'ti', role: 'customer' } }, ...scope,
  }
  // Tên nào đề tự khai báo thì không đưa sẵn nữa.
  for (const [, name] of code.join('\n').matchAll(/^const (\w+) =/gm)) delete given[name!]
  const value = await runCode(code, given, returns)
  return { users, bookings, sent, value, me: users[0]!, added: users[2], booking: bookings[0] }
}
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const forge = (id: string, body: Row, tokens?: string[], scope?: Row, returns?: string) => {
  const q = question(id, 'forge')
  return run(fill(q.template, tokens ?? q.accepts[0]!), body, scope, returns)
}
const spot = async (id: string, body: Row, returns?: string) => {
  const q = question(id, 'spot')
  return { bad: await run(q.code, body, {}, returns), good: await run(q.fixedCode, body, {}, returns) }
}
const evil = { name: 'Tèo', phone: '9', role: 'staff', balance: 999, price: 1, hour: 18, status: 'confirmed', paid: true, customerId: 'minh', id: 'minh', pitchId: 'A' }

describe('13.7 câu đoán kết quả', () => {
  const traces = all.filter((q) => q.kind === 'trace' && q.code && q.id !== '13-07-p3f') as QuestionOf<'trace'>[]
  test.each(traces.map((q) => [q.id, q] as const))('%s', async (_id, q) => {
    const out: string[] = []
    await run(q.code!, {}, { console: { log: (...xs: unknown[]) => void out.push(xs.map(String).join(' ')) } })
    expect(out).toEqual([q.answer])
    expect(q.reveal).toEqual(out)
  })
  test('p3f sửa vé sau khi ký thì dấu vỡ, vé chưa sửa thì cho qua', async () => {
    const token = jwt.sign({ sub: 'ti', role: 'customer' }, SECRET)
    const [h, , s] = token.split('.')
    const forged = Buffer.from(JSON.stringify({ sub: 'ti', role: 'staff' })).toString('base64url')
    for (const [editedToken, said] of [[`${h}.${forged}.${s}`, 'dấu vỡ'], [token, 'cho qua']]) {
      const out: string[] = []
      await run(question('p3f', 'trace').code!, {}, { editedToken, console: { log: (x: string) => void out.push(x) } })
      expect(out).toEqual([said])
    }
  })
})

describe('13.7 câu tìm dòng sai: bản sai thì hở, bản sửa thì kín', () => {
  test.each(['m3', 'p1d', 'p1e', 's5c'])('%s sửa hồ sơ', async (id) => {
    const { bad, good } = await spot(id, evil)
    expect(bad.me).toMatchObject({ name: 'Tèo', balance: 999 })
    expect(bad.me['role']).toBe(id === 'p1d' ? 'customer' : 'staff')
    expect(good.me).toEqual({ id: 'ti', name: 'Tèo', phone: '1', role: 'customer', balance: 0 })
  })
  test.each(['p1a', 'p1b'])('%s đăng ký', async (id) => {
    const { bad, good } = await spot(id, evil)
    expect(bad.added).toMatchObject({ name: 'Tèo', role: 'staff' })
    expect(good.added).toMatchObject({ name: 'Tèo', role: 'customer' })
    expect(good.added).not.toHaveProperty('balance')
    if (id === 'p1a') expect([bad.added!['id'], good.added!['id']]).toEqual(['minh', 'moi'])
  })
  test.each([['p1c', 'price', 1, 200], ['s6a', 'price', 1, 200], ['p1f', 'status', 'confirmed', 'pending'], ['p1h', 'customerId', 'minh', 'ti']] as const)('%s đặt sân', async (id, field, wrong, right) => {
    const { bad, good } = await spot(id, evil)
    expect(bad.booking![field]).toBe(wrong)
    expect(good.booking).toMatchObject({ hour: 18, [field]: right, customerId: 'ti' })
  })
  test('p1g sổ đúng mà token sai, dấu vẫn thật', async () => {
    const { bad, good } = await spot('p1g', evil, 'token')
    expect(bad.added!['role']).toBe('customer')
    expect(verify(bad.value as string)['role']).toBe('staff')
    expect(verify(good.value as string)).toMatchObject({ sub: 'moi', role: 'customer' })
  })
})

describe('13.7 câu rèn', () => {
  test('p2a, s5d đăng ký', async () => {
    expect((await forge('p2a', evil)).added).toEqual({ id: 'moi', name: 'Tèo', phone: '9', role: 'customer' })
    expect((await forge('p2a', evil, ['name, phone', 'req.body.role'])).added!['role']).toBe('staff')
    await expect(forge('p2a', evil, ['...all', "'customer'"])).rejects.toThrow('name is not defined')
    expect((await forge('s5d', evil)).added).toEqual({ name: 'Tèo', role: 'customer' })
    expect((await forge('s5d', evil, ['req.body.role'])).added!['role']).toBe('staff')
  })
  test('p2b sửa hồ sơ của mình', async () => {
    const ok = await forge('p2b', evil)
    expect(ok.me).toMatchObject({ name: 'Tèo', role: 'customer', balance: 0 })
    expect(ok.users[1]!['name']).toBe('Minh')
    expect((await forge('p2b', evil, ['req.body.id', 'name: req.body.name'])).users[1]!['name']).toBe('Tèo')
    expect((await forge('p2b', evil, ['req.user.id', '...req.body'])).me['role']).toBe('staff')
  })
  test('p2c, p2h đặt sân', async () => {
    expect((await forge('p2c', evil)).booking).toEqual({ hour: 18, price: 200, customerId: 'ti' })
    expect((await forge('p2h', evil)).booking).toEqual({ hour: 18, status: 'pending', paid: false })
  })
  test('p2d ký theo sổ', async () => {
    const user = { id: 'moi', role: 'customer' }
    const sign = async (tokens?: string[]) => verify((await forge('p2d', evil, tokens, { user }, 'token')).value as string)
    expect(await sign()).toMatchObject({ sub: 'moi', role: 'customer' })
    expect((await sign(['user.id', 'req.body.role']))['role']).toBe('staff')
  })
  test('p2f, s6d danh sách cho vòng lặp', async () => {
    expect((await forge('p2f', evil)).me).toEqual({ id: 'ti', name: 'Tèo', phone: '9', role: 'customer', balance: 0 })
    expect((await forge('p2f', { phone: '9', role: 'staff' })).me).toMatchObject({ name: 'Tí', phone: '9', role: 'customer' })
    expect((await forge('p2f', evil, ['Object.keys(req.body)', 'req.body[key]'])).me['role']).toBe('staff')
    expect((await forge('p2f', evil, ["['name', 'phone']", 'me[key]'])).me['name']).toBe('Tí')
    expect((await forge('s6d', evil)).me).toMatchObject({ name: 'Tí', phone: '9', role: 'customer' })
    for (const t of ['Object.keys(req.body)', "['phone', 'role']"]) expect((await forge('s6d', evil, [t])).me['role']).toBe('staff')
  })
  test('p2g, m7, s6e bài test chỉ đỏ với cửa hở khi đơn xin làm staff', async () => {
    const attempt = async (open: boolean, tokens?: string[]) => {
      const book: Row[] = []
      const signUp = (body: Row) => {
        const u = { name: body['name'], role: 'customer', ...(open ? body : {}), id: 'moi' }
        book.push(u)
        return u
      }
      return forge('p2g', {}, tokens, { signUp, findUser: (id: unknown) => book.find((u) => u['id'] === id), expect }).then(() => 'xanh', () => 'đỏ')
    }
    expect([await attempt(false), await attempt(true)]).toEqual(['xanh', 'đỏ'])
    expect(await attempt(true, ["role: 'customer'", "'customer'"])).toBe('xanh')
    expect(await attempt(false, ["role: 'staff'", "'staff'"])).toBe('đỏ')
  })
  test('p2e cửa đổi vai: khách 403, nhân viên đổi được', async () => {
    const attempt = async (as: string, tokens?: string[]) => {
      const u: Row = { id: 'ha', role: 'customer' }
      const app = quietExpress()
      app.use(express.json())
      const requireAuth: express.RequestHandler = (req, _res, next) => { Object.assign(req, { user: { role: as } }); next() }
      const requireRole = (role: string): express.RequestHandler => (_req, res, next) => (as === role ? next() : void res.sendStatus(403))
      await forge('p2e', {}, tokens, { app, requireAuth, requireRole, findUser: () => u })
      const r = await withServer(app, (send) => send('/users/ha/role', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: '{"role":"manager"}' }))
      return [r.status, u['role']]
    }
    expect(await attempt('customer')).toEqual([403, 'customer'])
    expect(await attempt('staff')).toEqual([200, 'manager'])
    expect(await attempt('customer', ["requireRole('customer')", 'req.body.role'])).toEqual([200, 'manager'])
    expect(await attempt('staff', ["requireRole('staff')", 'req.user.role'])).toEqual([200, 'staff'])
  })
})

describe('13.7 câu đỡ đòn', () => {
  test('m1 chỉ đáp án cho ra tài khoản khách', async () => {
    const q = question('m1', 'parry')
    for (const o of q.options) {
      const user = (await runCode([], { body: evil }, `(${o})`)) as Row
      expect(user['role']).toBe(o === q.answer ? 'customer' : 'staff')
    }
  })
  test('s5a, s5b ba dấu chấm và Object.assign lấy hết, ngoặc nhọn chỉ lấy hai ô', async () => {
    expect((await run(question('s5a', 'parry').code!, evil, {}, 'user')).value).toEqual(evil)
    const [pick, spread, assign] = question('s5b', 'parry').options
    expect((await run([pick!], evil, {}, '[name, phone]')).value).toEqual(['Tèo', '9'])
    expect((await run([spread!], evil, {}, 'all')).value).toEqual(evil)
    expect((await run([assign!], evil)).me['role']).toBe('staff')
  })
  test('m2, m5, m8, s5e như trong slide: đăng ký kèm staff, xoá được sân, sửa code xong sổ vẫn sai', async () => {
    const users: Row[] = []
    let open = true
    const app = quietExpress()
    app.use(express.json())
    app.post('/sign-up', (req, res) => {
      const { name, role = 'customer' } = req.body
      users.push({ name, role: open ? role : 'customer' })
      res.status(201).json({ token: jwt.sign({ sub: name, role: users.at(-1)!['role'] }, SECRET) })
    })
    app.post('/sign-in', (req, res) => {
      const u = users.find((x) => x['name'] === req.body.name)!
      res.json({ token: jwt.sign({ sub: u['name'], role: u['role'] }, SECRET) })
    })
    app.delete('/pitches/7', (req, res) => void res.sendStatus(verify(req.headers.authorization!.slice(7))['role'] === 'staff' ? 204 : 403))
    await withServer(app, async (send) => {
      const post = async (path: string, body: Row) =>
        JSON.parse((await send(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).text).token as string
      const remove = async (token: string) => (await send('/pitches/7', { method: 'DELETE', headers: { authorization: `Bearer ${token}` } })).status
      expect(await remove(await post('/sign-up', { name: 'chi', role: 'staff' }))).toBe(204)
      expect(await remove(await post('/sign-up', { name: 'an' }))).toBe(403)
      open = false
      expect(await remove(await post('/sign-up', { name: 'teo', role: 'staff' }))).toBe(403)
      expect(await remove(await post('/sign-in', { name: 'chi' }))).toBe(204)
    })
  })
})
