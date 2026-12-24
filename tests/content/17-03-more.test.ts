import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { connect, createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w17/17-03'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, quietExpress, runCode, withServer } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `17-03-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}
/** Lắp các mảnh vào chỗ trống rồi trả về code hoàn chỉnh. */
const put = (id: string, tokens = q(id, 'forge').accepts[0]!) => {
  let i = 0
  return q(id, 'forge').template.map((l) => l.replace(/▢/g, () => tokens[i++]!))
}

const root = realpathSync(mkdtempSync(join(tmpdir(), 'lgtm-')))
const full = join(root, 'du')
const bare = join(root, 'trong')
for (const d of [full, bare]) mkdirSync(d)
symlinkSync(realpathSync('node_modules'), join(full, 'node_modules'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
const pack = (scripts: Record<string, string> = {}) => JSON.stringify({ type: 'module', scripts })
function shell(dir: string, cmd: string, args: string[], files: Record<string, string> = {}) {
  for (const [name, code] of Object.entries({ 'package.json': pack(), ...files })) writeFileSync(join(dir, name), code)
  const ran = spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', timeout: 30000, env: { PATH: process.env.PATH, HOME: root, NO_COLOR: '1', npm_config_update_notifier: 'false' } })
  return (ran.stdout + ran.stderr).replaceAll(`${dir}/`, '…/')
}
const node = (dir: string, code: string, more: Record<string, string> = {}) => shell(dir, process.execPath, ['server.js'], { 'server.js': code, ...more })

const { db, pool } = await database(`CREATE TABLE users (id serial PRIMARY KEY, email text UNIQUE NOT NULL);
  CREATE TABLE khach (id serial PRIMARY KEY, email text, ten text NOT NULL, tuoi int);
  CREATE TABLE bookings (id serial PRIMARY KEY, ten text);
  INSERT INTO users (email) VALUES ('minh@a.vn'), ('an@a.vn');`)
const cries = (sql: string) => db.query(sql).then(() => '', (e: Error) => e.message)

describe('17.3 còi cửa', () => {
  test('m1, m7, p1a, p3a, s1: cổng đã có người', async () => {
    const first = createServer().listen(0)
    await new Promise((r) => first.once('listening', r))
    const port = (first.address() as AddressInfo).port
    const said = await new Promise<string>((r) => createServer().on('error', (e) => r(String(e))).listen(port))
    first.close()
    // Máy không có IPv6 thì ghi 0.0.0.0 thay cho ::
    const line = said.replace(String(port), '3001').replace('0.0.0.0:', ':::')
    expect(line).toBe(q('p3a', 'oral').line)
    expect(line).toBe(q('m7', 'trace').reveal.join(' '))
    expect(line).toContain(q('m7', 'trace').answer)
    expect(q('p1a', 'parry').prompt).toContain('address already in use :::3001')
  })
  test('m2, s5d, p1d, p3e: cổng trống thì bị từ chối', async () => {
    const gone = createServer().listen(0, '127.0.0.1')
    await new Promise((r) => gone.once('listening', r))
    const port = (gone.address() as AddressInfo).port
    await new Promise((r) => gone.close(r))
    const said = await new Promise<string>((r) => connect(port, '127.0.0.1').on('error', (e) => r(String(e))))
    const line = said.replace(String(port), '5432')
    expect(line).toBe(q('p3e', 'oral').line)
    for (const id of ['m2', 's5d', 'p1d']) expect(`Error: ${/connect ECONNREFUSED [\d.:]+/.exec(q(id, 'parry').prompt)![0]}`, id).toBe(line)
  })
})

describe('17.3 còi kho và còi lệnh', () => {
  test('m5, p1c, p3b, s5e: thiếu gói', () => {
    const said = node(bare, "import express from 'express'")
    expect(said).toContain(q('p3b', 'oral').line)
    expect(said).toContain("Cannot find package 'express'")
  }, 40000)
  test('p1b, p2b, s5c: thiếu file, thiếu ./, thiếu đuôi', () => {
    const files = { 'gia.js': 'export const tien = 5', 'mon.js': 'export const mon = 5' }
    const go = (id: string, tokens?: string[]) => node(bare, put(id, tokens).join('\n'), files)
    expect(node(full, "import { tien } from './gia.js'")).toContain("Cannot find module '…/gia.js'")
    expect(go('p2b')).toBe('')
    expect(go('p2b', ['tien', 'gia.js'])).toContain("Cannot find package 'gia.js'")
    expect(go('p2b', ['tien', './gia'])).toContain('Cannot find module')
    expect(go('p2b', ['tien', '/gia.js'])).toContain("Cannot find module '/gia.js'")
    expect(go('s5c')).toBe('')
    expect(go('s5c', ['mon.js'])).toContain('Cannot find package')
    expect(go('s5c', ['./mon'])).toContain('Cannot find module')
  }, 60000)
  test('m6, p2a, s5b, s6c: npm không tìm thấy lệnh', () => {
    const npm = (name: string, scripts: Record<string, string>) => shell(bare, 'npm', ['run', name], { 'package.json': pack(scripts), 'app.js': "console.log('đã bật')" })
    expect(npm('strat', { start: 'node app.js', test: 'node app.js' })).toContain(q('m6', 'trace').reveal[0])
    expect(npm('strat', { start: 'node app.js' })).toContain(q('s6c', 'oral').line)
    expect(npm('dve', { dev: 'node app.js' })).toContain(q('s5b', 'trace').reveal[0])
    const [cmd, , name] = put('p2a').at(-1)!.split(' ')
    const { scripts } = JSON.parse(`{${put('p2a').slice(0, -1).join('\n')}}`) as { scripts: Record<string, string> }
    expect(cmd).toBe('npm')
    expect(npm(name!, scripts)).toContain('đã bật')
    // Có sẵn server.js thì npm start tự chạy file đó, nên thư mục phải không có nó.
    rmSync(join(bare, 'server.js'), { force: true })
    expect(npm('start', scripts)).toContain('Missing script: "start"')
  }, 90000)
})

describe('17.3 còi sổ', () => {
  test('m8, p1f, p3c, p2e, s6e: trùng email', async () => {
    const said = await cries(q('m8', 'trace').code!.join('\n'))
    expect(said).toBe(q('p3c', 'oral').line)
    expect(said).toBe(q('m8', 'trace').reveal.join(' '))
    expect(await cries(q('s6e', 'trace').code!.join('\n').replace(/\n.*$/, ''))).toContain('duplicate key')
    for (const sql of [put('p2e'), q('s6e', 'trace').code!]) expect((await db.query(sql.join('\n'))).affectedRows).toBe(0)
    expect((await db.query('SELECT * FROM users')).rows.length).toBe(2)
    expect(await cries(put('p2e', ['users', 'NOTHING']).join('\n'))).not.toBe('')
    expect(await cries(put('p2e', ['email', 'DELETE']).join('\n'))).toContain('syntax error')
  })
  test('m4, p1e, p3d, s5a, s6d, p2c: không có bảng', async () => {
    const empty = await database('')
    const none = (t: string) => empty.db.query(`SELECT * FROM ${t}`).then(() => '', (e: Error) => e.message)
    expect(await none('bookings')).toBe(q('p3d', 'oral').line)
    expect(await none('users')).toBe(q('s6d', 'oral').line)
    expect(await none('users')).toBe(q('s5a', 'parry').code![0])
    expect(q('m4', 'parry').prompt).toContain(await none('san'))
    expect(q('p1e', 'parry').prompt).toContain(await none('bookings'))
    expect(await cries(put('p2c').join('\n'))).toBe('')
    expect(q('p2c', 'forge').prompt).toContain(await cries(put('p2c', ['ten', 'booking']).join('\n')))
    expect(await cries(put('p2c', ['names', 'bookings']).join('\n'))).toBe('column "names" does not exist')
    await empty.db.close()
  }, 30000)
  test('p2d, s6a: gõ lộn form', async () => {
    expect(await cries(put('p2d').join('\n'))).toBe('')
    expect(await cries(put('s6a').join('\n'))).toBe('')
    expect(q('p2d', 'forge').prompt).toContain(await cries('SELECT * form users'))
    expect(q('s6a', 'forge').prompt).toContain(await cries('SELECT * form khach'))
    expect(await cries(put('p2d', ['FROM', 'WHEN']).join('\n'))).toContain('syntax error')
    expect(await cries(put('s6a', ['NEAR']).join('\n'))).toContain('syntax error')
  })
  test('p1g, p3f, s5f, p2f: chữ abc', async () => {
    const said = await cries(q('s5f', 'trace').code!.join('\n'))
    expect(said).toBe(q('p3f', 'oral').line)
    expect(said).toBe(q('s5f', 'trace').reveal.join(' '))
    expect(q('p1g', 'parry').prompt).toContain(said)
    await expect(pool.query('SELECT * FROM users WHERE id = $1', ['abc'])).rejects.toThrow('invalid input syntax for type integer')
    const ask = async (id: string, tokens?: string[]) => {
      const sent: number[] = []
      await runCode([...put('p2f', tokens), 'next();'], { req: { params: { id } }, res: { sendStatus: (n: number) => void sent.push(n) }, next: () => void sent.push(200) })
      return sent
    }
    expect([await ask('abc'), await ask('7')]).toEqual([[400], [200]])
    expect(await ask('7', ['isNaN', '400'])).toEqual([400])
  })
  test('p3g, p2g: bỏ trống tên', async () => {
    expect(await cries("INSERT INTO khach (email) VALUES ('ha@a.vn')")).toBe(q('p3g', 'oral').line)
    expect(await cries(put('p2g').join('\n'))).toBe('')
    expect(await cries(put('p2g', ['ten', 'NULL']).join('\n'))).toContain('violates not-null constraint')
  })
})

describe('17.3 còi của Express', () => {
  test('m3, p2h: thiếu hàm xử lý', async () => {
    expect(() => quietExpress().post('/san')).toThrow('argument handler is required')
    expect(q('m3', 'parry').prompt).toContain('argument handler is required')
    const app = quietExpress()
    await runCode(put('p2h'), { app })
    expect(await withServer(app, async (send) => (await send('/san')).text)).toBe('[]')
    await expect(runCode(put('p2h', ['/san', 'undefined']), { app: quietExpress() })).rejects.toThrow('argument handler must be a function')
    await expect(runCode(put('p2h', ['/san', 'xemSan()']), { app: quietExpress() })).rejects.toThrow("Cannot read properties of undefined (reading 'json')")
  })
})
