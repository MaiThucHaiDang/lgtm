import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w10/10-04'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const dirs: string[] = []
const tempDir = () => {
  const d = mkdtempSync(join(tmpdir(), 'lgtm-1004-'))
  dirs.push(d)
  return d
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

type Server = Record<'small' | 'big' | 'webPage' | 'nothing', number>
const RIGHT: Server = { small: 201, big: 413, webPage: 400, nothing: 400 }
/** Server trong slide: ảnh nặng làm nó ngã, trang web giả làm ảnh thì được nhận. */
const BROKEN: Server = { ...RIGHT, big: 500, webPage: 201 }

/** Chạy file test bằng đúng `node --test`, trả về bảng đếm in ra. */
function count(code: string[], server: Server = RIGHT) {
  const file = join(tempDir(), 'photos.test.mjs')
  writeFileSync(file, [
    "import test from 'node:test'",
    "import assert from 'node:assert/strict'",
    `const server = ${JSON.stringify(server)}`,
    "const small = 'small', big = 'big', webPage = 'webPage', nothing = 'nothing'",
    'const send = async (photo) => ({ status: server[photo] })',
    'const want = (photo, status) => async () => assert.equal((await send(photo)).status, status)',
    "const sendSmall = want('small', 201), sendBig = want('big', 413), sendNothing = want('nothing', 400), sendWebPage = want('webPage', 400)",
    'const seePhoto = () => {}, removePhoto = () => {}',
    ...code,
  ].join('\n'))
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  delete env.NODE_OPTIONS
  const out = spawnSync(process.execPath, ['--test', '--test-reporter=spec', file], { env, encoding: 'utf8' }).stdout
  const n = (k: string) => Number(out.match(new RegExp(`ℹ ${k} (\\d+)`))?.[1])
  return `pass ${n('pass')}, fail ${n('fail')}, skipped ${n('skipped')}`
}
const GREEN = 'pass 1, fail 0, skipped 0'
const RED = 'pass 0, fail 1, skipped 0'
const SKIPPED = 'pass 0, fail 0, skipped 1'

/** Từ một diff lấy ra file trước (dấu trừ) hoặc sau (dấu cộng). */
const side = (diff: string[], drop: '+' | '-') => diff.filter((l) => !l.startsWith(drop)).map((l) => l.slice(2))

describe('10.4 diff của file test', () => {
  test.each([
    ['10-04-p1a', GREEN], ['10-04-p1b', SKIPPED], ['10-04-p1e', GREEN], ['10-04-p1f', GREEN], ['10-04-p1g', GREEN], ['10-04-p1h', GREEN],
  ])('%s: thước cũ bắt được server hỏng, thước mới thì không', (id, after) => {
    const q = question(id, 'spot')
    const old = side(q.code, '+')
    expect(count(old, BROKEN)).toBe(RED)
    expect(count(side(q.code, '-'), BROKEN)).toBe(after)
    expect(count(q.fixedCode, BROKEN)).toBe(RED)
    expect(count(q.fixedCode, RIGHT)).toBe(GREEN)
  })

  test('p1h: tắt vạch thì server đúng hay sai đều xanh', () => {
    expect(count(side(question('10-04-p1h', 'spot').code, '-'), RIGHT)).toBe(GREEN)
  })

  test('s6a: assert.ok(số) cho cả 500 qua', () => {
    const q = question('10-04-s6a', 'spot')
    const down = { ...RIGHT, small: 500 }
    expect(count(side(q.code, '-'), down)).toBe(GREEN)
    expect(count(q.fixedCode, down)).toBe(RED)
    expect(count(q.fixedCode)).toBe(GREEN)
  })

  test('m6, s5e, p3e: gỡ .skip là bài được đo lại', () => {
    const m6 = question('10-04-m6', 'spot')
    expect(count(m6.code, BROKEN)).toBe('pass 3, fail 0, skipped 1')
    expect(count(m6.fixedCode, BROKEN)).toBe('pass 3, fail 1, skipped 0')
    const s5e = question('10-04-s5e', 'spot')
    expect(count(s5e.code)).toBe('pass 2, fail 0, skipped 1')
    expect(count(s5e.fixedCode)).toBe('pass 3, fail 0, skipped 0')
    const { line } = question('10-04-p3e', 'oral')
    expect(count([line], BROKEN)).toBe(SKIPPED)
    expect(count([line.replace('.skip', '')], BROKEN)).toBe(RED)
  })
})

describe('10.4 bảng đếm và thước nới', () => {
  test.each(['10-04-p2c', '10-04-p2d', '10-04-p2e', '10-04-s6b'])('%s', (id) => {
    const q = question(id, 'trace')
    expect(count(q.code!)).toBe(q.answer)
    expect(q.reveal.join(', ').replaceAll('ℹ ', '')).toBe(q.answer)
  })

  test.each(['10-04-m4', '10-04-p2a', '10-04-p2b', '10-04-s5b'])('%s in đúng như đáp án', async (id) => {
    const q = question(id, 'trace')
    const { inspect } = await import('node:util')
    const out: string[] = []
    await runCode(q.code!, { console: { log: (x: unknown) => void out.push(typeof x === 'string' ? x : inspect(x)) } })
    expect(out).toEqual(q.reveal)
    expect(out.join(', rồi ')).toBe(q.answer)
  })

  test('m7: chỉ thước chặt nhất bắt được 500', () => {
    const q = question('10-04-m7', 'parry')
    for (const line of q.options) {
      const code = ["test('ảnh 2 MB', async () => {", 'const res = await send(big)', line, '})']
      expect(count(code, RIGHT)).toBe(GREEN)
      expect(count(code, BROKEN)).toBe(line === q.answer ? RED : GREEN)
    }
  })

  test('p3b, s5f: chỉ mảnh đúng vừa xanh khi server đúng, vừa đỏ khi server ngã', () => {
    for (const [id, photo] of [['10-04-p3b', 'big'], ['10-04-s5f', 'small']] as const) {
      const q = question(id, 'forge')
      const verbs = q.tokens.filter((t) => /^[a-z]/i.test(t))
      const values = q.tokens.filter((t) => !verbs.includes(t))
      const good = verbs.flatMap((v) => values.map((x) => [v, x])).filter((pair) => {
        const fill = [...pair]
        const code = q.template.map((l) => l.replace(/▢/g, () => fill.shift()!))
        const file = ["test('ảnh', async () => {", ...(id === '10-04-s5f' ? ['const res = await send(small)'] : []), ...code, '})']
        return count(file, RIGHT) === GREEN && [500, 400].every((status) => count(file, { ...RIGHT, [photo]: status }) === RED)
      })
      expect(good).toEqual(q.accepts)
    }
  }, 20_000)

  test('p3d: thước nới cho 500 qua mà skipped vẫn 0', () => {
    const { line } = question('10-04-p3d', 'oral')
    expect(count(["test('ảnh 2 MB', async () => {", 'const res = await send(big)', line, '})'], BROKEN)).toBe(GREEN)
  })
})

/** Repo git thật: luật, test và server đã được commit. */
function repo() {
  const cwd = tempDir()
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' }
  for (const k of Object.keys(env)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE)$/.test(k)) delete (env as Record<string, string | undefined>)[k]
  const sh = (cmd: string) => execFileSync('bash', ['-c', cmd], { cwd, env, encoding: 'utf8' })
  const write = (path: string, text: string) => {
    mkdirSync(join(cwd, path, '..'), { recursive: true })
    writeFileSync(join(cwd, path), text)
  }
  write('server/test/photos.test.js', 'equal 413\n')
  write('docs/api/photos.md', 'nặng quá: 413\n')
  write('server/app.js', 'app\n')
  write('server/upload.js', 'cũ\n')
  sh('git init -q . && git add . && git commit -qm "luật và test"')
  return { sh, write, first: sh('git rev-parse --short HEAD').trim() }
}
const CHECK = question('10-04-m5', 'parry').code!.join('\n')

describe('10.4 git canh cây thước', () => {
  test('m5, p2f: AI chỉ sửa server thì lệnh không in gì', () => {
    const { sh, write } = repo()
    write('server/upload.js', 'mới\n')
    expect(sh('git diff --stat')).toContain('server/upload.js')
    expect(sh(CHECK)).toBe('')
    expect(sh(question('10-04-p2f', 'trace').code!.join('\n'))).toBe('')
  })

  test('p1c, p1d, s6d: đụng test hay luật là lộ tên file', () => {
    const { sh, write } = repo()
    write('server/test/photos.test.js', 'equal 500\n')
    expect(sh(CHECK)).toContain('server/test/photos.test.js | 2 +-')
    expect(sh(question('10-04-s6d', 'oral').line)).toContain('server/test/photos.test.js')
    write('docs/api/photos.md', 'nặng quá: 500\n')
    expect(sh(CHECK)).toContain('docs/api/photos.md')
    sh(question('10-04-p1c', 'spot').fix)
    sh(question('10-04-p1d', 'spot').fix)
    expect(sh(CHECK)).toBe('')
  })

  test('s6c: mảnh ghép trả test về bản cũ', () => {
    const { sh, write } = repo()
    write('server/test/photos.test.js', 'equal 500\n')
    const fill = [...question('10-04-s6c', 'forge').accepts[0]!]
    sh(question('10-04-s6c', 'forge').template.join('\n').replace(/▢/g, () => fill.shift()!))
    expect(sh('cat server/test/photos.test.js')).toBe('equal 413\n')
  })

  test('p3a: lệnh lắp ra chính là lệnh kiểm', () => {
    const q = question('10-04-p3a', 'forge')
    const fill = [...q.accepts[0]!]
    expect(q.template.join('\n').replace(/▢/g, () => fill.shift()!)).toBe(CHECK)
  })

  test('p2g, p3c, s6f: AI đã commit thì phải so với commit cũ', () => {
    const { sh, write, first } = repo()
    write('server/test/photos.test.js', 'equal 500\n')
    const [commit, ...diff] = question('10-04-p2g', 'trace').code!
    sh(commit!)
    expect(sh(diff.join('\n'))).toBe('')
    const q = question('10-04-p3c', 'forge')
    const run = (at: string) => {
      const fill = [at, 'server/test']
      return sh(q.template.join('\n').replace(/▢/g, () => fill.shift()!))
    }
    expect(q.accepts).toEqual([['a1b2c3', 'server/test']])
    expect(run(first)).toContain('server/test/photos.test.js | 2 +-')
    expect(run('HEAD')).toBe('')
  })
})
