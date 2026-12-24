import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w15/15-05'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const question = <K extends QuestionKind>(id: string, kind: K) => all.find((q): q is QuestionOf<K> => q.id === id && q.kind === kind)!

const dirs: string[] = []
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

/** Một repo git thật, trống trơn. Lệnh trong đề chạy thẳng bằng bash ở đây. */
let clock = 0
function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'lgtm-'))
  dirs.push(dir)
  const env = () => ({ ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_AUTHOR_NAME: 'Hà', GIT_AUTHOR_EMAIL: 'ha@example.com', GIT_COMMITTER_NAME: 'Hà', GIT_COMMITTER_EMAIL: 'ha@example.com', GIT_COMMITTER_DATE: `2026-12-20T00:00:${String(clock++ % 60).padStart(2, '0')}Z` })
  const sh = (cmd: string, more: Record<string, string> = {}) => execFileSync('bash', ['-c', cmd], { cwd: dir, env: { ...env(), ...more }, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim()
  const write = (file: string, text: string) => { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), text) }
  const page = (tag: string, files: Record<string, string>, author = 'Hà') => {
    for (const [f, t] of Object.entries(files)) write(f, t)
    sh(`git add . && git commit -qm "${tag}" && git tag ${tag}`, { GIT_AUTHOR_NAME: author })
  }
  sh('git init -q -b main')
  return { dir, sh, write, page }
}
/** Chỉ có lời nhắn: bỏ mã số ở đầu mỗi dòng. */
const messages = (out: string) => out.split('\n').filter(Boolean).map((l) => l.replace(/^\S+ /, ''))
/** Lệnh commit trong đề coi như đã có gì đó để chụp. */
const loose = (code: string[]) => code.map((l) => l.replace('git commit', 'git commit -q --allow-empty')).join('\n')

describe('15.5 đọc git log', () => {
  test('m4, p2a, s5b: thứ tự các trang', () => {
    expect(messages(repo().sh(loose(question('15-05-m4', 'trace').code!))).join(', ')).toBe(question('15-05-m4', 'trace').answer)
    expect(messages(repo().sh(loose(question('15-05-p2a', 'trace').code!))).join(', ')).toBe(question('15-05-p2a', 'trace').answer)
    expect(messages(repo().sh(loose(question('15-05-s5b', 'trace').code!)))[0]).toBe(question('15-05-s5b', 'trace').answer)
  })
  test('p2c, p1d: lọc theo người viết', () => {
    const r = repo()
    r.page('a1', { a: '1' }); r.page('b2', { b: '1' }, 'Minh'); r.page('c3', { c: '1' }); r.page('d4', { d: '1' }, 'Minh')
    const q = question('15-05-p2c', 'trace')
    expect(messages(r.sh(q.code!.at(-1)!)).join(', ')).toBe(q.answer)
    const f = question('15-05-p1d', 'forge')
    expect(messages(r.sh(f.template[0]!.replace('▢', f.accepts[0]![0]!))).join(', ')).toBe('c3, a1')
    expect(r.sh(f.template[1]!.replace('▢', f.accepts[0]![1]!))).toMatch(/ c \| 1 \+/)
  })
  test('p2d, p2f, s6c: chỉ nhìn đúng chỗ sau dấu --', () => {
    const r = repo()
    r.page('a1', { 'docs/api/x.md': '1' })
    r.page('b2', { 'server/test/x.test.js': '1' })
    r.page('c3', { 'server/x.js': '1' })
    r.page('d4', { 'server/x.js': '2', 'server/test/x.test.js': '2' })
    const d = question('15-05-p2d', 'trace')
    expect(messages(r.sh(d.code![0]!)).join(', ')).toBe(d.answer)
    expect(r.sh(question('15-05-p2f', 'trace').code![0]!)).toBe('')
    const s = r.sh(question('15-05-s6c', 'trace').code![0]!)
    expect(s).toContain('server/test/x.test.js')
    expect(s).toContain('1 file changed')
  })
  test('p2g, s6f: git blame nhớ lần sửa cuối của từng dòng', () => {
    const r = repo()
    r.page('a1', { 'pages.js': 'const LIMIT = 5;\nconst FIRST = 1;\n' })
    r.page('b2', { 'pages.js': 'const LIMIT = 10;\nconst FIRST = 1;\n' })
    r.page('d4', { 'pages.js': 'const LIMIT = 20;\nconst FIRST = 1;\n' })
    const who = r.sh('git blame -s --abbrev=40 pages.js').split('\n').map((l) => l.replace('^', '').slice(0, 39))
    const id = (t: string) => r.sh(`git rev-parse ${t}`).slice(0, 39)
    expect(who).toEqual([id('d4'), id('a1')])
  })
})

describe('15.5 chụp đúng món', () => {
  test('p2e, s5f: chỉ thứ đã add mới vào ảnh', () => {
    for (const [id, files, last] of [['15-05-p2e', ['docs.md', 'test.js', 'app.js'], 3], ['15-05-s5f', ['a.js', 'b.js'], 3]] as const) {
      const r = repo()
      r.page('a1', Object.fromEntries(files.map((f) => [f, 'cũ\n'])))
      for (const f of files) r.write(f, 'mới\n')
      const out = r.sh(question(id, 'trace').code!.map((l) => l.replace('git commit', 'git commit -q')).join('\n'))
      const inside = files.filter((f) => out.includes(` ${f} `))
      expect(inside.length).toBeLessThan(last)
      expect(question(id, 'trace').answer.replace('Chỉ ', '')).toBe(inside.join(', '))
    }
  })
  test('p1f: tách hai việc thành hai trang', () => {
    const r = repo()
    r.page('a1', { 'server/app.js': '1', 'server/test/a.js': '1' })
    r.write('server/app.js', '2'); r.write('server/test/a.js', '2')
    const q = question('15-05-p1f', 'forge')
    let i = 0
    r.sh(q.template.join('\n').replace(/▢/g, () => q.accepts[0]![i++]!).replaceAll('git commit', 'git commit -q'))
    expect(r.sh('git show --stat --format= HEAD~1')).toMatch(/test\/a\.js.*\n 1 file/)
    expect(r.sh('git show --stat --format= HEAD')).toMatch(/app\.js.*\n 1 file/)
  })
  test('m8, s5c: add, commit, show', () => {
    const r = repo()
    r.write('docs/api/x.md', '1'); r.write('khac.js', '1')
    const q = question('15-05-m8', 'forge')
    let i = 0
    const out = r.sh(q.template.join('\n').replace(/▢/g, () => q.accepts[0]![i++]!))
    expect(out).toContain('docs/api/x.md | 1 +')
    expect(out).not.toContain('khac.js')
  })
  test('p2h: về b2 thì chưa có rules.js', () => {
    const r = repo()
    r.page('a1', { 'docs.md': '1' }); r.page('b2', { 'test.js': '1' }); r.page('c3', { 'rules.js': '1' })
    r.sh('git checkout -q b2')
    expect(readdirSync(r.dir).filter((f) => f !== '.git').join(', ')).toBe(question('15-05-p2h', 'trace').answer)
  })
  test('p1e, p2b, s6a: test có trước code thì đỏ, có sau thì xanh luôn', () => {
    const check = "const fs=require('fs');process.exit(fs.existsSync('server.js')?0:1)"
    const green = (r: ReturnType<typeof repo>, tag: string) => { r.sh(`git checkout -q ${tag}`); try { r.sh(`"${process.execPath}" t.cjs`); return true } catch { return false } }
    const good = repo()
    good.page('a1', { 'c.md': '1' }); good.page('b2', { 't.cjs': check }); good.page('c3', { 'server.js': '1' })
    expect([green(good, 'b2'), green(good, 'c3')]).toEqual([false, true])
    const bad = repo()
    bad.page('a1', { 'c.md': '1' }); bad.page('b2', { 'server.js': '1' }); bad.page('c3', { 't.cjs': check })
    expect(green(bad, 'c3')).toBe(true)
  })
})
