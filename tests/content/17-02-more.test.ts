import { spawnSync } from 'node:child_process'
import { mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w17/17-02'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `17-02-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}

const dir = realpathSync(mkdtempSync(join(tmpdir(), 'lgtm-')))
writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
symlinkSync(realpathSync('node_modules'), join(dir, 'node_modules'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

/** Chạy bằng node thật như gõ trong terminal. File cuối cùng là file được chạy. */
function node(files: Record<string, string>) {
  for (const [name, code] of Object.entries(files)) writeFileSync(join(dir, name), code)
  const ran = spawnSync(process.execPath, [Object.keys(files).at(-1)!], { cwd: dir, encoding: 'utf8', timeout: 20000, env: { PATH: process.env.PATH, NO_COLOR: '1' } })
  const err = ran.stderr.replaceAll(`file://${dir}/`, '').replaceAll(`${dir}/`, '').replace(/[^\s(]*\/node_modules\//g, 'node_modules/')
  return { out: ran.stdout.trim(), err, at: /^\S+?\.js:(\d+)$/m.exec(err)?.[1], stack: err.split('\n').filter((l) => /^ {4}at /.test(l)).map((l) => l.trim()) }
}
const lines = (...x: string[]) => x.join('\n')

/** Dòng trong đề có thể bị cắt bằng dấu …: từng mảnh phải nằm đúng thứ tự trong dòng thật. */
function looksLike(shown: string, real: string) {
  const parts = shown.split('…')
  if (parts.length === 1) return shown === real
  let from = 0
  return real.startsWith(parts[0]!) && real.endsWith(parts.at(-1)!) && parts.every((p) => {
    const i = real.indexOf(p, from)
    from = i + p.length
    return i >= 0
  })
}
function sameStack(shown: string[], real: string[], id: string) {
  shown.forEach((l, i) => expect(looksLike(l, real[i] ?? ''), `${id} dòng ${i + 1}: ${l} ≠ ${real[i]}`).toBe(true))
}

const SAN = lines("import express from 'express'", 'const app = express()', 'function xemSan(req, res) {', '  const san = undefined', '  res.json(san.ten)', '}', "app.get('/san', xemSan)", 'app.use((err, req, res, next) => { console.error(err.stack); res.end() })', 'const s = app.listen(0, async () => {', '  await fetch(`http://127.0.0.1:${s.address().port}/san`)', '  s.close()', '})')
const cases: Record<string, Record<string, string>> = {
  p1a: {
    'thuoc.js': lines('export function layThuoc(don) {', '  return don.thuoc.ten', '}'),
    'kham.js': lines("import { layThuoc } from './thuoc.js'", 'export function kham(benh) {', '  return layThuoc(benh.don)', '}'),
    'main.js': lines("import { kham } from './kham.js'", 'kham({ don: {} })'),
  },
  p1b: { 'thu.js': lines('function docThu(thu) {', '  return JSON.parse(thu)', '}', "docThu('<h1>Lỗi</h1>')") },
  p1c: { 'ban.js': lines("const ds = ['5', null]", 'function dai(x) {', '  return x.length', '}', 'ds.map(dai)') },
  p1d: { 'the.js': lines("import jwt from 'jsonwebtoken'", 'function lamThe(ten) {', '  return jwt.sign({ ten }, process.env.KEY)', '}', "lamThe('Minh')") },
  p1e: { 'app.js': lines("import express from 'express'", 'const app = express()', "app.get('/san', undefined)") },
  p1f: { 'menu.js': lines("import { readFileSync } from 'node:fs'", 'function docMenu(file) {', "  return readFileSync(file, 'utf8')", '}', "docMenu('menu.json')") },
  p1g: { 'hen.js': lines('setTimeout(() => {', '  const m = null', '  m.ten', '}, 1)') },
  p1h: {
    'thuoc.js': lines('export function layThuoc(don) {', '  return don.ten', '}'),
    'kham.js': lines("import { layThuoc } from './thuoc.js'", 'export function kham(benh) {', '  return layThuoc(benh.don)', '}'),
    'main.js': lines("import { kham } from './kham.js'", 'kham({})'),
  },
  m2: {
    'gio.js': lines('export function layGio(don) {', '  return don.gio.dai', '}'),
    'tien.js': lines("import { layGio } from './gio.js'", '', 'export function tinhTien(don) {', '', '  return layGio(don)', '}'),
    'main.js': lines("import { tinhTien } from './tien.js'", '', 'tinhTien()'),
  },
  s5a: { 'mon.js': lines('', '', 'function docMon(m) {', '  return JSON.parse(m)', '}', '', '', '', "docMon('{')") },
  s6a: { 'so.js': lines("import { readFileSync } from 'node:fs'", 'function docSo(file) {', "  return readFileSync(file, 'utf8')", '}', "docSo('so.txt')") },
}

describe('17.2 chồng phiếu', () => {
  const said: Record<string, string> = {
    p1a: "Cannot read properties of undefined (reading 'ten')", p1b: 'is not valid JSON', p1c: "Cannot read properties of null (reading 'length')", p1d: 'secretOrPrivateKey must have a value',
    p1e: 'argument handler must be a function', p1f: "ENOENT: no such file or directory, open 'menu.json'", p1g: "Cannot read properties of null (reading 'ten')", s6a: 'ENOENT: no such file or directory',
  }
  for (const id of ['p1a', 'p1b', 'p1c', 'p1d', 'p1e', 'p1f', 'p1g', 'p1h', 's5a', 's6a']) {
    test(`${id}: đúng nguyên văn, và dòng phải chạm là file đầu tiên của mình`, () => {
      const s = q(id, 'spot')
      const { stack, err } = node(cases[id]!)
      sameStack(s.code, stack, id)
      if (said[id]) {
        expect(err).toContain(said[id])
        expect(s.prompt).toContain(said[id])
      }
      const mine = s.code.findIndex((l) => !/node_modules|node:|<anonymous>/.test(l)) + 1
      expect(s.answerLines).toEqual([id === 'p1h' ? mine + 1 : mine])
    }, 30000)
  }
  test('m2, s5b, p3a: gio.js, tien.js, main.js', () => {
    const { stack } = node(cases.m2!)
    sameStack(q('m2', 'parry').code!, stack, 'm2')
    sameStack(q('s5b', 'parry').code!, stack, 's5b')
    expect(stack[0]).toBe(q('p3a', 'oral').line)
  }, 30000)
  test('m4: cột 20 của lop.js:7 là chữ ten', () => {
    const { stack } = node({ 'lop.js': lines('', '', '', '', '', 'const lop = {}', ...q('m4', 'parry').code!) })
    expect(stack[0]).toBe('at lop.js:7:20')
  }, 30000)
  test('s6f: hẹn giờ trong den.js', () => {
    expect(node({ 'den.js': cases.p1g!['hen.js']! }).stack[0]).toBe(q('s6f', 'parry').code![0])
  }, 30000)
  test('p3b: Express nằm ngay dưới hàm của mình', () => {
    const { stack } = node({ 'san.js': SAN })
    expect(stack[0]).toBe('at xemSan (san.js:5:16)')
    expect(looksLike(q('p3b', 'oral').line, stack[1]!)).toBe(true)
  }, 30000)
  test('p3g, s5f: tự gọi mình mãi thì đầy chồng', () => {
    const { stack, err } = node({ 'dem.js': lines('function dem(n) {', '  return dem(n + 1)', '}', 'dem(0)') })
    expect(err).toContain(q('p3g', 'oral').line)
    expect(stack.slice(1).every((l) => l === 'at dem (dem.js:2:10)')).toBe(true)
  }, 30000)
})

describe('17.2 lỗi cách viết', () => {
  test('câu spot: máy chỉ đúng chỗ đề nói, bản sửa chạy êm', () => {
    // Dòng máy chỉ vào, khi nó khác dòng phải sửa.
    const points: Record<string, string> = { p2b: '4', p2c: '3', p2d: '2', s5d: '3', s6b: '3' }
    for (const s of all) {
      const id = s.id.slice(6)
      if (s.kind !== 'spot' || cases[id]) continue
      const { err, at, out } = node({ 'x.js': s.code.join('\n') })
      expect(at, s.id).toBe(points[id] ?? String(s.answerLines[0]))
      expect(out, s.id).toBe('')
      const message = /^SyntaxError: (.*)$/m.exec(err)![1]!
      expect(s.prompt, s.id).toContain(message)
      if (points[id]) expect(s.prompt, s.id).toContain(`dòng ${points[id]}`)
      expect(node({ 'x.js': s.fixedCode.join('\n') }).err, s.id).toBe('')
    }
  }, 60000)
  test('câu trace: không dòng nào chạy, chỉ có lời báo', () => {
    for (const t of all.filter((x) => x.kind === 'trace')) {
      const { err, out } = node({ 'x.js': t.code!.join('\n') })
      expect(out, t.id).toBe('')
      expect(err, t.id).toContain(t.reveal.join(' '))
    }
  }, 60000)
  test('câu đấu khẩu và câu lính: đúng lời máy nói', () => {
    const say = (code: string) => node({ 'x.js': code }).err
    expect(say("console.log('a'")).toContain(q('p3c', 'oral').line)
    expect(say("const a = 1\nconsole.log('giá' a)")).toContain(q('p3c', 'oral').line)
    expect(say('function a() {')).toContain(q('p3d', 'oral').line)
    expect(say('const user = 1\nconst user = 2')).toContain(q('p3e', 'oral').line)
    expect(say('let user = 1\nlet user = 2')).toContain(q('p3e', 'oral').line)
    const mail = node({ 'x.js': lines('', '', '', '', '', 'const don = {', "  ten: 'Hà'", '  email: khach.email', '}') })
    expect([mail.at, mail.err.includes(q('p3f', 'oral').line)]).toEqual(['8', true])
    const age = node({ 'x.js': lines('', 'const ha = {', "  ten: 'Hà'", '  tuoi: 9', '}') })
    expect([age.at, age.err.includes(q('s6e', 'oral').line)]).toEqual(['4', true])
    expect(say('const a = [1]\n}')).toContain("Unexpected token '}'")
    expect(say('console.log(1))')).toContain("Unexpected token ')'")
    expect(say('const gia = 1\nconst gia = 2')).toContain("Identifier 'gia' has already been declared")
  }, 60000)
})
