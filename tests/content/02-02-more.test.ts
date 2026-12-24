import { execFile, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w02/02-02'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}
/** Bản ghép đúng của câu forge. */
function forged(id: string) {
  const q = question(id, 'forge')
  let i = 0
  return q.template.map((l) => l.replace(/▢/g, () => q.accepts[0]![i++]!))
}

const root = mkdtempSync(join(tmpdir(), 'lgtm-0202-'))
/** Một dự án nhỏ trong thư mục tạm. */
let n = 0
function project(files: Record<string, string | string[]>) {
  const dir = join(root, `p${n++}`)
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true })
    writeFileSync(join(dir, name), typeof text === 'string' ? text : text.join('\n'))
  }
  return dir
}
const env = { PATH: process.env.PATH, HOME: root, LC_ALL: 'C' }
const node = (dir: string, ...args: string[]) => {
  const r = spawnSync(process.execPath, args, { cwd: dir, env, encoding: 'utf8' })
  return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr }
}
const MODULE = '{ "type": "module" }'
const CART = 'export function cartTotal() { return 0 }\nexport const a = 1'

describe('2.2 gọi file', () => {
  test('m1, s6d: commonjs mà dùng import thì SyntaxError, module thì chạy', () => {
    const q = question('02-02-m1', 'trace')
    const go = (type: string) => node(project({ 'package.json': `{ "type": "${type}" }`, 'cart.js': CART, 'app.js': q.code! }), 'app.js')
    expect(go('commonjs').err).toContain(q.reveal.join(' '))
    expect(go('module').out).toBe('1')
  })
  test('s5e, s5a: thiếu đuôi hay thiếu ./ thì không tìm thấy', () => {
    const go = (from: string) => node(project({ 'package.json': MODULE, 'cart.js': CART, 'app.js': `import { a } ${from}; console.log(a)` }), 'app.js')
    expect(question('02-02-s5a', 'parry').options.map((o) => go(o).ok)).toEqual([true, false, false])
    expect(go("from './cart'").err).toContain('ERR_MODULE_NOT_FOUND')
  })
  test('m2: chỉ dòng thiếu ./ báo Cannot find package src', () => {
    const q = question('02-02-m2', 'parry')
    const got = q.options.filter((o) => node(project({ 'package.json': MODULE, 'x/app.js': o }), 'x/app.js').err.includes("Cannot find package 'src'"))
    expect(got).toEqual([q.answer])
  })
  test('p1g: đứt đúng ở dòng thiếu đuôi', () => {
    const q = question('02-02-p1g', 'spot')
    const go = (code: string[]) => node(project({
      'package.json': MODULE, 'src/app.js': code, 'src/cart.js': CART, 'src/money.js': 'export const toDong = 1', 'db/list.js': 'export const list = []',
      'node_modules/express/package.json': '{ "name": "express", "type": "module", "exports": "./i.js" }', 'node_modules/express/i.js': 'export default () => 1',
    }), 'src/app.js')
    expect(go(q.code).err).toMatch(/Cannot find module '.*src\/money'/)
    expect(go(q.fixedCode).ok).toBe(true)
  })
  test('p2a, s5c: ghép đúng thì test chạy; esm không được Node nhận', () => {
    for (const id of ['02-02-p2a', '02-02-s5c']) {
      const pkg = forged(id)
      const dir = project({ 'package.json': pkg, 'a.test.js': "import { test } from 'node:test'\ntest('chào', () => {})" })
      const cmd = JSON.parse(pkg.join('\n')).scripts.test.split(' ').slice(1)
      expect(node(dir, ...cmd).out).toContain('chào')
    }
    expect(node(project({ 'package.json': '{ "type": "commonjs" }', 'a.js': 'import x from "node:fs"' }), 'a.js').ok).toBe(false)
  })
  test('p2b, s6b: từ test sang src', () => {
    for (const id of ['02-02-p2b', '02-02-s6b']) {
      const dir = project({ 'package.json': MODULE, 'src/cart.js': CART, 'test/cart.test.js': forged(id) })
      expect(node(dir, 'test/cart.test.js').ok).toBe(true)
    }
  })
  test('p2c export và import; thiếu export thì nổ', () => {
    const [one, , two] = forged('02-02-p2c')
    expect(node(project({ 'package.json': MODULE, 'ship.js': one!, 'app.js': `${two!}\nconsole.log(ship())` }), 'app.js').out).toBe('30000')
    expect(node(project({ 'package.json': MODULE, 'ship.js': one!.replace('export ', ''), 'app.js': two! }), 'app.js').err).toContain('does not provide an export')
    expect(node(project({ 'package.json': MODULE, 'app.js': "require('node:fs')" }), 'app.js').err).toContain('require is not defined')
  })
  test('p2g export có tên thì cần ngoặc nhọn', () => {
    const go = (code: string[]) => node(project({ 'package.json': MODULE, 'cart.js': CART, 'app.js': code }), 'app.js')
    expect(go(forged('02-02-p2g')).out).toBe('0')
    expect(go(["import cart from './cart.js'"]).err).toContain("export named 'default'")
  })
  test('p2e hỏi số chẵn', async () => {
    expect(await runCode(forged('02-02-p2e'), {}, '[0, 1, 2, 7, 8].map(isEven)')).toEqual([true, false, true, false, true])
  })
})

/** Kho gói giả chạy ngay trên máy, để npm thật cài mà không cần mạng. */
describe('2.2 npm thật với kho gói trên máy', () => {
  type Pkg = { name: string; version: string; dependencies?: Record<string, string>; scripts?: Record<string, string> }
  const store: Pkg[] = [
    { name: 'la', version: '1.2.3' }, { name: 'bo', version: '1.0.0' },
    { name: 'express', version: '5.0.0' }, { name: 'pg', version: '8.13.0' },
    { name: 'dao-coin', version: '0.1.0' }, { name: 'xin-chao', version: '1.2.0', dependencies: { 'dao-coin': '^0.1.0' } },
    { name: 'tho-san', version: '0.3.0' }, { name: 'bong-bay', version: '2.0.0', dependencies: { 'tho-san': '^0.3.0' } },
    { name: 'to-mau-chu', version: '1.4.0', scripts: { postinstall: 'node gui.js' } },
  ]
  const server = createServer((req, res) => {
    const name = decodeURIComponent(req.url!.slice(1))
    if (name.endsWith('.tgz')) return void res.end(readFileSync(join(root, name)))
    const found = store.filter((p) => p.name === name)
    if (!found.length) return void res.writeHead(404).end('{}')
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({
      name, 'dist-tags': { latest: found.at(-1)!.version },
      versions: Object.fromEntries(found.map((p) => [p.version, { ...p, hasInstallScript: !!p.scripts, dist: { tarball: `${base}/${p.name}-${p.version}.tgz` } }])),
    }))
  })
  const pack = (p: Pkg) => {
    const dir = join(root, 'src', `${p.name}-${p.version}`)
    mkdirSync(join(dir, 'package'), { recursive: true })
    writeFileSync(join(dir, 'package/package.json'), JSON.stringify(p))
    writeFileSync(join(dir, 'package/gui.js'), "require('fs').writeFileSync('da-chay.txt', 'x')")
    spawnSync('tar', ['czf', join(root, `${p.name}-${p.version}.tgz`), '-C', dir, 'package'])
  }
  beforeAll(async () => {
    store.forEach(pack)
    await new Promise<void>((r) => void server.listen(0, '127.0.0.1', r))
  })
  afterAll(() => {
    server.close()
    rmSync(root, { recursive: true, force: true })
  })
  const npm = (dir: string, line: string) => new Promise<{ ok: boolean; text: string }>((done) => {
    const registry = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
    execFile('npm', line.split(' ').slice(1), {
      cwd: dir,
      env: { ...env, npm_config_registry: registry, npm_config_audit: 'false', npm_config_fund: 'false', npm_config_update_notifier: 'false', npm_config_cache: join(dir, '.cache') },
    }, (err, out, stderr) => done({ ok: !err, text: out + stderr }))
  })
  const shop = (deps: Record<string, string>, name = 'shop') => project({ 'package.json': JSON.stringify({ name, version: '1.0.0', type: 'module', scripts: { test: 'node --test', lint: 'echo lint-ne' }, dependencies: deps }) })
  const version = (dir: string, name: string) => JSON.parse(readFileSync(join(dir, 'node_modules', name, 'package.json'), 'utf8')).version

  test('m5, m3, p3b, s6c: npm ci theo sổ, lệch sổ thì dừng', async () => {
    const dir = shop({ la: '^1.2.0' })
    expect((await npm(dir, 'npm ci')).ok).toBe(false)
    expect((await npm(dir, 'npm install')).ok).toBe(true)
    const newer = { name: 'la', version: '1.9.0' }
    store.push(newer)
    pack(newer)
    rmSync(join(dir, 'node_modules'), { recursive: true })
    expect((await npm(dir, question('02-02-m5', 'trace').code![0]!)).ok).toBe(true)
    expect(version(dir, 'la')).toBe(question('02-02-m5', 'trace').answer)
    // Không có sổ thì mỗi máy một bản.
    const other = shop({ la: '^1.2.0' })
    await npm(other, 'npm install')
    expect(version(other, 'la')).toBe('1.9.0')
    // Thêm bo vào thiệp mà quên sổ.
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ ...pkg, dependencies: { ...pkg.dependencies, bo: '^1.0.0' } }))
    const r = await npm(dir, question('02-02-s6c', 'trace').code![0]!)
    expect([r.ok, r.text.includes('EUSAGE'), r.text.includes('in sync')]).toEqual([false, true, true])
    expect((await npm(dir, 'npm install')).ok).toBe(true)
    expect(version(dir, 'la')).toBe('1.2.3')
  }, 60_000)

  test('p1b, s6a: gỡ người mời thì con bọ đi theo', async () => {
    for (const [id, deps, name] of [['02-02-p1b', { express: '5.0.0', 'xin-chao': '1.2.0', pg: '8.13.0' }, 'cart'], ['02-02-s6a', { express: '5.0.0', 'bong-bay': '2.0.0' }, 'shop']] as const) {
      const q = question(id, 'spot')
      const dir = shop(deps, name)
      await npm(dir, 'npm install')
      /** Cây gói không kể thứ tự nhánh và nét vẽ. */
      const tree = (lines: string[]) => lines.flatMap((l) => l.match(/[\w-]+@[\d.]+/)?.[0] ?? []).toSorted()
      expect(tree((await npm(dir, 'npm ls --all')).text.split('\n'))).toEqual(tree(q.code))
      await npm(dir, q.fix)
      expect(tree((await npm(dir, 'npm ls --all')).text.split('\n'))).toEqual(tree(q.fixedCode))
    }
  }, 60_000)

  test('p1d, p2d, p3d, s5f: --ignore-scripts chặn postinstall', async () => {
    const dir = shop({ 'to-mau-chu': '1.4.0' })
    const ran = () => existsSync(join(dir, 'node_modules/to-mau-chu/da-chay.txt'))
    expect((await npm(dir, 'npm install --ignore-scripts')).ok).toBe(true)
    expect(forged('02-02-p2d')).toEqual(['npm ci --ignore-scripts'])
    expect((await npm(dir, forged('02-02-p2d')[0]!)).ok).toBe(true)
    expect(ran()).toBe(false)
    expect((await npm(dir, 'npm ci')).ok).toBe(true)
    expect(ran()).toBe(true)
  }, 60_000)

  test('m6, p2h: npm run chỉ chạy tên có trong scripts', async () => {
    const q = question('02-02-m6', 'trace')
    const r = await npm(project({ 'package.json': q.code! }), 'npm run lint')
    expect([r.ok, r.text.includes(q.reveal[0]!)]).toEqual([false, true])
    const [first, second] = forged('02-02-p2h')[0]!.split(' && ')
    const dir = shop({})
    writeFileSync(join(dir, 'a.test.js'), "import { test } from 'node:test'\ntest('test-ne', () => {})")
    expect((await npm(dir, first!)).text).toContain('lint-ne')
    expect((await npm(dir, second!)).text).toContain('test-ne')
  }, 60_000)
})
