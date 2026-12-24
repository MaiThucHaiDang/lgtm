import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w02/02-01'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'

const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const dirs: string[] = []
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

/** Repo git thật trong thư mục tạm. Tác giả bịa, không đụng cấu hình git của máy. */
function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'lgtm-0201-'))
  dirs.push(dir)
  let clock = 1_700_000_000
  const run = (args: string[], who = 'Minh') => {
    const env = {
      PATH: process.env.PATH, HOME: dir, LC_ALL: 'C', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_PAGER: 'cat',
      GIT_AUTHOR_NAME: who, GIT_AUTHOR_EMAIL: 'ban@example.com', GIT_COMMITTER_NAME: who, GIT_COMMITTER_EMAIL: 'ban@example.com',
      GIT_AUTHOR_DATE: `${clock} +0700`, GIT_COMMITTER_DATE: `${clock++} +0700`,
    }
    const r = spawnSync('git', args, { cwd: dir, env, encoding: 'utf8' })
    return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr.trim() }
  }
  const git = (line: string, who?: string) => {
    const r = run([...line.matchAll(/"([^"]*)"|(?:[^\s"]|"[^"]*")+/g)].map((m) => (m[1] ?? m[0]).replaceAll('"', '')), who)
    if (!r.ok) throw new Error(`git ${line}: ${r.err}`)
    return r.out
  }
  const write = (file: string, text: string) => {
    mkdirSync(join(dir, file, '..'), { recursive: true })
    writeFileSync(join(dir, file), text)
  }
  /** Sửa một file rồi commit, trả về mã. */
  const snap = (message: string, who = 'Minh', file = `${message.replaceAll(' ', '-')}.js`, text = message) => {
    write(file, text)
    git('add -A')
    run(['commit', '-m', message], who)
    return git('rev-parse HEAD')
  }
  git('init -b main')
  return { git, run, write, snap, tries: (line: string) => run(line.split(' ')).ok }
}
const lines = (s: string) => s.split('\n').join(', ')

/** Lịch sử chung của trận: Tùng làm phí tụt từ 30000 xuống 3000. */
function shop() {
  const r = repo()
  const a = r.snap('tao du an', 'Minh', 'server/src/app.js', 'x\n')
  r.write('server/test/a.test.js', 'x\n')
  const b = r.snap('them gio hang', 'Hà', 'ship.js', 'export const ship = 30000;\nexport const free = 500000;\n')
  const c = r.snap('sua phi giao', 'Tùng', 'ship.js', 'export const ship = 3000;\nexport const free = 500000;\n')
  return { ...r, a, b, c }
}

/** Gõ lại các dòng git của đề. git commit trong đề luôn có thứ gì đó để chụp. */
function play(code: string[]) {
  const r = repo()
  if (!code[0]!.startsWith('git commit')) r.snap('goc')
  let last = ''
  for (const line of code.filter((l) => l.startsWith('git '))) {
    const message = line.match(/^git commit -m "(.*)"/)?.[1]
    last = message ? r.snap(message) : r.git(line.slice(4))
  }
  return { ...r, last }
}

describe('2.1 đọc dòng thời gian', () => {
  test.each(['02-01-p2a', '02-01-s6a', '02-01-s5c'])('%s git log', (id) => {
    const q = question(id, 'trace')
    expect(lines(play(q.code!).last).replaceAll(/[0-9a-f]{7,} /g, '')).toBe(q.answer)
  })
  test('p2b, m3, s2a, s2c chỉ branch đang đứng tiến lên', () => {
    const r = play(question('02-01-p2b', 'trace').code!)
    const at = (b: string) => r.git(`log -1 --format=%s ${b}`)
    expect(`main: ${at('main')}, thu: ${at('thu')}`).toBe(question('02-01-p2b', 'trace').answer)
  })
  test('p2c, m5, s3a, s3b merge commit có hai cha, commit cũ còn nguyên', () => {
    const r = play(question('02-01-p2c', 'trace').code!)
    expect(r.last.split(' ')).toHaveLength(2)
    expect(r.git('log --format=%s')).toMatch(/ke tu[^]*goc|mua bong[^]*goc/)
    expect(r.git('log --format=%s')).toContain('ke tu')
    expect(r.git('show')).toMatch(/^Merge: \w+ \w+$/m)
  })
  test('s6e', () => {
    const r = play(['git switch -c thu', 'git commit -m "x"', 'git switch main', 'git commit -m "y"', ...question('02-01-s6e', 'trace').code!])
    expect(r.last.split(' ')).toHaveLength(2)
  })
  test('p2d fast-forward không tạo commit gộp', () => {
    const q = question('02-01-p2d', 'trace')
    const r = play(q.code!)
    expect(`Không: ${lines(r.last)}`).toBe(q.answer)
    expect(r.git('rev-parse main')).toBe(r.git('rev-parse thu'))
  })
  test('p2e blame ghi người sửa cuối của từng dòng', () => {
    const names = [...shop().git('blame ship.js').matchAll(/\((\S+)/g)].map((m) => m[1])
    expect(names.join(', ')).toBe(question('02-01-p2e', 'trace').answer)
  })
  test('p2f, s6c chiều của diff', () => {
    const { git, b, c } = shop()
    expect(git(`diff ${c} ${b}`)).toContain('+export const ship = 30000;')
    expect(git(`diff ${b} ${c}`)).toMatch(/-export const ship = 30000;\n\+export const ship = 3000;/)
  })
  test('p2g, p2h, m7, p1e diff so với bản chụp hoặc bản đã gom', () => {
    const r = shop()
    r.write('server/src/app.js', 'Minh\n')
    r.write('ship.js', 'AI\n')
    expect(r.git('diff --stat')).toMatch(/app\.js[^]*ship\.js/)
    expect(r.git('diff --stat -- server/test')).toBe('')
    r.git('add -A')
    expect(r.git('diff --stat')).toBe('')
    expect(r.git('diff --staged --stat')).toContain('ship.js')
  })
  test('m6 --author giữ thứ tự mới trước', () => {
    const q = question('02-01-m6', 'trace')
    const r = repo()
    for (const l of q.code!.slice(1, 5).toReversed()) r.snap(l.split(': ')[1]!, l.split(':')[0])
    expect(lines(r.git(q.code!.at(-1)!.slice(4)))).toBe(q.answer)
  })
})

describe('2.1 chọn và ghép lệnh', () => {
  test('mọi lệnh đúng của pha một chạy được', () => {
    const r = shop()
    const real = (s: string) => s.replace('a1a1a1a', r.a).replace('c3c3c3c', r.c)
    const out = Object.fromEntries('abcdefg'.split('').map((k) => [k, r.git(real(question(`02-01-p1${k}`, 'parry').answer).slice(4))]))
    expect(out.a!.split('\n')).toHaveLength(1)
    expect(out.b).toMatch(/Tùng[^]*\+export const ship = 3000;/)
    expect(out.c).toContain(r.c.slice(0, 7))
    expect(out.d).toContain('+export const ship = 3000;')
    expect(out.g!.match(/^commit /gm)).toHaveLength(2)
    expect(r.git(`show ${r.c} --stat`)).toContain('ship.js')
  })
  test('các lệnh sai báo lỗi hoặc trả thứ khác, đúng như lời giải thích', () => {
    const r = shop()
    for (const bad of ['blame Minh --oneline', 'show Minh --stat', `blame ${r.c}`, `switch ${r.c}`, `blame ${r.a} ${r.c}`, 'blame --graph']) expect(r.tries(bad), bad).toBe(false)
    expect(r.git('log --author=ship.js')).toBe('')
    expect(r.git('diff ship.js')).toBe('')
    expect(r.git('diff --author=Minh')).toBe('')
    expect(r.git('show ship.js').match(/^commit /gm)).toHaveLength(1)
  })
  test('p1h canh lề lại cũng tính là lần sửa cuối', () => {
    const r = shop()
    const d = r.snap('canh le lai', 'Tùng', 'ship.js', '  export const ship = 3000;\nexport const free = 500000;\n')
    expect(r.git('blame ship.js').split('\n')[0]).toContain(d.slice(0, 7))
  })
  test('m1, m2, m4 commit nhớ mọi file, commit đầu không cha, branch chỉ là con trỏ', () => {
    const { git, a, c } = shop()
    expect(git(`ls-tree -r --name-only ${c}`)).toMatch(/server\/src\/app\.js[^]*ship\.js/)
    expect(git(`log -1 --format=%p ${a}`)).toBe('')
    git('switch -c tim-kiem')
    expect(git('rev-parse tim-kiem')).toBe(c)
  })
  test.each(['02-01-p3a', '02-01-p3b', '02-01-p3c', '02-01-p3g', '02-01-s5d', '02-01-s6b'])('%s mọi cách ghép đều chạy', (id) => {
    const q = question(id, 'forge')
    for (const accept of q.accepts) {
      const r = shop()
      let i = 0
      const code = q.template.map((l) => l.replaceAll('▢', () => accept[i++]!).replace('a1a1a1a', r.a).replace('c3c3c3c', r.c)).filter((l) => l.startsWith('git '))
      for (const l of code) {
        if (l.startsWith('git commit') || l.startsWith('git add')) r.write('moi.js', l)
        if (l.startsWith('git commit')) r.git('add -A')
        r.git(l.slice(4))
      }
      if (id === '02-01-p3g') expect(r.git('log main -1 --format=%s')).toBe('them tim kiem')
    }
  })
})
