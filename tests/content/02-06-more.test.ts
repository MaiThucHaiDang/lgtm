import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w02/02-06'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const dir = mkdtempSync(join(tmpdir(), 'lgtm-0206-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
let n = 0
/** Chạy công cụ thật của repo trên đúng đoạn code trong đề. */
function tool(bin: string, args: string[], code: string[]) {
  const file = join(dir, `t${n++}.ts`)
  writeFileSync(file, [...code, 'export {}'].join('\n'))
  const r = spawnSync(resolve('node_modules/.bin', bin), [...args, file], { cwd: dir, encoding: 'utf8' })
  return r.stdout + r.stderr
}
/** Số dòng linter chỉ vào. Hàm trong đề được coi là có nơi khác dùng. */
const lint = (code: string[]) => {
  const used = code.flatMap((l) => l.match(/^(?:function|type|const) (\w+)/)?.[1] ?? [])
  const out = tool('oxlint', ['--format=unix'], [...code, ...used.map((u) => (code.some((l) => l.startsWith(`type ${u}`)) ? `export type { ${u} }` : `export { ${u} }`))])
  return [...new Set([...out.matchAll(/\.ts:(\d+):\d+:/g)].map((m) => Number(m[1])).filter((l) => l <= code.length))]
}
const types = (code: string[]) =>
  [...new Set([...tool('tsc', ['--noEmit', '--strict', '--target', 'es2022', '--ignoreConfig'], code).matchAll(/\.ts\((\d+),/g)].map((m) => Number(m[1])))]
const plain = (code: string[]) => code.filter((l) => !l.startsWith('type ') && !/^ {2}price: number/.test(l)).map((l) => l.replace(/: (number|Item|Cart)\b/g, ''))
const call = (code: string[], expr: string) => runCode(plain(code), {}, expr)

describe('2.6 cửa nào bắt trước', () => {
  test('p1a: linter thấy, type checker cho qua', () => {
    const { code } = question('02-06-p1a', 'parry')
    expect([lint(code!), types(code!)]).toEqual([[2], []])
  })
  test('p1b: linter cho qua, type checker thấy, chạy ra NaN', async () => {
    const { code } = question('02-06-p1b', 'parry')
    expect([lint(code!), types(code!)]).toEqual([[], [4]])
    expect(await call(code!, 'cost({ price: 5, qty: 2 })')).toBeNaN()
  })
  test('p1c: hai cửa đọc chữ đều cho qua, kết quả thì sai', async () => {
    const { code } = question('02-06-p1c', 'parry')
    expect([lint(code!), types(code!)]).toEqual([[], []])
    expect(await call(code!, 'vat(405000)')).toBe(324000)
    expect(await call(code!.map((l) => l.replace('0.8', '0.08')), 'vat(405000)')).toBe(32400)
  })
  test('p1f: chữ vào ô số, type checker thấy; chạy vẫn ra 32400', async () => {
    const { code } = question('02-06-p1f', 'parry')
    expect([lint(code!), types([...code!, 'declare const console: { log(x: unknown): void }'])]).toEqual([[], [4]])
    expect(await call(code!.slice(0, 3), "vat('405000')")).toBe(32400)
  })
  test('p1h: ngưỡng 50000 qua cả hai cửa, ba lỗi kia thì không', () => {
    expect([lint(['function ship(s: number) {', '  return s >= 50000 ? 0 : 30000;', '}']), types(['function ship(s: number) {', '  return s >= 50000 ? 0 : 30000;', '}'])]).toEqual([[], []])
    expect(lint(["import { join } from 'node:path';"])).toEqual([1])
  })
  test('p1d: máy thiếu file thì import nổ', () => {
    writeFileSync(join(dir, 'cart.mjs'), "import './vat.js'")
    const go = () => spawnSync(process.execPath, [join(dir, 'cart.mjs')], { encoding: 'utf8' })
    expect(go().stderr).toContain('Cannot find module')
    writeFileSync(join(dir, 'vat.js'), '')
    expect(go().status).toBe(0)
  })
  test('s6a: phí 3000 qua hai cửa; s5b: linter chỉ vat', () => {
    const { code } = question('02-06-s6a', 'parry')
    expect([lint(code!), types(code!)]).toEqual([[], []])
    expect(lint(question('02-06-s5b', 'parry').code!)).toEqual([2])
  })
})

describe('2.6 tìm dòng', () => {
  test.each(['02-06-p2a', '02-06-p2g', '02-06-s6f'])('%s linter chỉ đúng dòng', (id) => {
    const q = question(id, 'spot')
    expect([lint(q.code), lint(q.fixedCode)]).toEqual([q.answerLines, []])
  })
  test.each(['02-06-p2b', '02-06-p2h', '02-06-s5c'])('%s type checker chỉ đúng dòng', (id) => {
    const q = question(id, 'spot')
    expect([types(q.code), types(q.fixedCode)]).toEqual([q.answerLines, []])
  })
  test('p2c đúng 500000: bản sai thu 30000, bản sửa 0, hai cửa đọc chữ đều xanh', async () => {
    const q = question('02-06-p2c', 'spot')
    expect([lint(q.code), types(q.code)]).toEqual([[], []])
    expect([await call(q.code, 'shipFee(500000)'), await call(q.fixedCode, 'shipFee(500000)'), await call(q.fixedCode, 'shipFee(499999)')]).toEqual([30000, 0, 30000])
  })
  test('p2f echo luôn xanh, dù có bài test đỏ; node --test thì đỏ', () => {
    const q = question('02-06-p2f', 'spot')
    writeFileSync(join(dir, 'bad.test.mjs'), "import test from 'node:test'; test('x', () => { throw new Error('đỏ') })")
    const env = { ...process.env, NODE_TEST_CONTEXT: undefined, NODE_OPTIONS: '' }
    const go = (code: string[]) => spawnSync('sh', ['-c', JSON.parse(code.join('\n')).scripts.test], { cwd: dir, env }).status
    expect(go(q.code)).toBe(0)
    expect(go(q.fixedCode)).not.toBe(0)
  })
})

describe('2.6 lệnh và kết quả', () => {
  /** Thay ba lệnh npm bằng lệnh giả xanh hoặc đỏ, ghi lại lệnh nào được chạy. */
  const chain = (line: string, red: string) => {
    const r = spawnSync('sh', ['-c', `npm() { n=$2; [ "$1" = test ] && n=test; echo $n; [ $n != ${red} ]; }\n${line}`], { encoding: 'utf8' })
    return { ran: r.stdout.trim().split('\n').join(', '), status: r.status }
  }
  test('m4, s5e: && dừng ở lệnh đỏ', () => {
    const m4 = question('02-06-m4', 'trace')
    expect(chain(m4.code!.join('\n'), 'typecheck')).toEqual({ ran: m4.answer, status: 1 })
    expect(chain(question('02-06-s5e', 'trace').code![0]!, 'lint').ran).toBe('lint')
  })
  test('p2e, s6b: || true biến đỏ thành xanh', () => {
    expect(chain('npm run lint || true', 'lint').status).toBe(0)
    expect(chain('npm run lint', 'lint').status).toBe(1)
  })
  test('m1 hai bản cho cùng kết quả', async () => {
    const { code } = question('02-06-m1', 'parry')
    expect([await runCode([code![0]!], {}, 'sum(2, 3)'), await runCode(code!.slice(2), {}, 'sum(2, 3)')]).toEqual([5, 5])
  })
  test('m3 linter gọi đúng tên vat', () => {
    const q = question('02-06-m3', 'trace')
    const out = tool('oxlint', ['--format=unix'], [...q.code!, 'export { total }'])
    expect(out).toContain(q.reveal.join(' '))
    expect(lint(q.code!)).toEqual([3])
  })
  test.each(['02-06-m8', '02-06-s6c'])('%s in đúng', async (id) => {
    const q = question(id, 'trace')
    const out: unknown[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => out.push(x) } })
    expect(out.map(String)).toEqual([q.answer])
  })
  test('p3g: chữ vào thì đỏ, số vào thì xanh', () => {
    const fn = [question('02-06-p3g', 'oral').line, '  return sum;', '}']
    expect([types([...fn, "vat('abc');"]), types([...fn, 'vat(100);'])]).toEqual([[4], []])
  })
})
