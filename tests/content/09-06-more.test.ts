import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import jwt from 'jsonwebtoken'
import { afterAll, describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w09/09-06'
import type { QuestionKind, QuestionOf } from '../../src/content/schema'
import { quietExpress, runCode, withServer } from './helpers'

// Lấy thẳng từ màn này, không nạp cả danh mục: màn khác đang soạn dở không làm đỏ test ở đây.
const all = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = all.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

const dirs: string[] = []
const folder = () => {
  const d = mkdtempSync(join(tmpdir(), 'lgtm-0906-'))
  dirs.push(d)
  return d
}
afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })))

type Env = Record<string, string>
const canCo = (env: Env) => (ten: string) => {
  const v = env[ten]
  if (!v) throw new Error('Thiếu ' + ten)
  return v
}

/** Khởi động như trong đề. `process` là bản giả chỉ có env, nên không đụng tới môi trường thật. */
async function boot(code: string[], env: Env = {}, more: Record<string, unknown> = {}, returns = 'undefined') {
  const printed: string[] = []
  const say = (...xs: unknown[]) => void printed.push(xs.map(String).join(' '))
  let open = false
  let error: Error | undefined
  let value: unknown
  const app = { listen: () => void (open = true), post: () => {}, get: () => {} }
  try {
    const plain = code.filter((l) => !l.startsWith('import ')).map((l) => l.replace(/^export /, ''))
    value = await runCode(plain, { process: { env }, console: { log: say, warn: say }, app, jwt, canCo: canCo(env), dangNhap: null, ...more }, returns)
  } catch (e) {
    error = e as Error
  }
  return { printed, open, error: error?.message, value }
}
const fill = (template: string[], tokens: string[]) => {
  let i = 0
  return template.map((l) => l.replaceAll('▢', () => tokens[i++]!))
}
const KEY = { JWT_SECRET: 'khoa-gia' }

describe('9.6 thiếu khoá thì dừng', () => {
  test('p1a khoá dự phòng làm dòng kiểm vô dụng', async () => {
    const q = question('09-06-p1a', 'spot')
    expect((await boot(q.code, {}, {}, 'config.secret')).value).toBe('chia-duoi-tham')
    expect((await boot(q.fixedCode)).error).toBe('Thiếu JWT_SECRET')
    expect((await boot(q.fixedCode, KEY, {}, 'config.secret')).value).toBe('khoa-gia')
  })

  test.each(['09-06-p1b', '09-06-p1h', '09-06-s6b', '09-06-s5e'])('%s bản sai vẫn mở cửa, bản đúng thì dừng', async (id) => {
    const q = question(id, 'spot')
    expect(await boot(q.code)).toMatchObject({ open: true, error: undefined })
    const fixed = await boot(q.fixedCode)
    expect(fixed.open).toBe(false)
    expect(fixed.error).toMatch(/^Thiếu/)
    expect((await boot(q.fixedCode, { ...KEY, DATABASE_URL: 'dia-chi-gia' })).open).toBe(true)
  })

  test('p1c gõ sai tên thì nhận undefined mà không ai báo lúc đọc', async () => {
    const q = question('09-06-p1c', 'spot')
    const config = { secret: 'khoa-gia', tokenHan: '2h' }
    expect((await boot(q.code.slice(0, 3), KEY, { config }, 'khoa')).value).toBeUndefined()
    expect((await boot(q.code, KEY, { config })).error).toBe('secretOrPrivateKey must have a value')
    const { value } = await boot(q.fixedCode, KEY, { config }, 've')
    expect(jwt.verify(value as string, 'khoa-gia')).toMatchObject({ sub: 7 })
  })

  test('p1d bản sai in khoá ra log', async () => {
    const q = question('09-06-p1d', 'spot')
    expect((await boot(q.code, KEY)).printed.join()).toContain('khoa-gia')
    expect((await boot(q.fixedCode, KEY)).printed.join()).not.toContain('khoa-gia')
  })

  test('p1f, p2c thiếu khoá thì chỉ hỏng lúc đăng nhập', async () => {
    for (const [code, id] of [[question('09-06-p1f', 'spot').code, 'p1f'], [question('09-06-p2c', 'trace').code!, 'p2c']] as const) {
      const app = quietExpress()
      const xemSan = (_req: unknown, res: { json: (x: unknown) => void }) => res.json([])
      await runCode(code.filter((l) => !l.startsWith('app.listen')), { process: { env: {} }, app, jwt, xemSan })
      await withServer(app, async (send) => {
        expect((await send('/login', { method: 'POST' })).status, id).toBe(500)
        if (id === 'p2c') expect((await send('/pitches')).status).toBe(200)
      })
    }
    expect((await boot(question('09-06-p1f', 'spot').fixedCode)).error).toBe('Thiếu')
  })

  test('p1g địa chỉ database dự phòng', async () => {
    const q = question('09-06-p1g', 'spot')
    expect((await boot(q.code, KEY, {}, 'config')).value).toMatchObject({ port: 3000, dbUrl: 'postgres://san:1234@db/san' })
    expect((await boot(q.fixedCode, KEY)).error).toBe('Thiếu DATABASE_URL')
  })

  test('các câu đoán lúc khởi động', async () => {
    expect(await boot(question('09-06-p2a', 'trace').code!, { PORT: '3000' })).toMatchObject({ printed: [], error: 'Thiếu' })
    expect((await boot(question('09-06-p2b', 'trace').code!, { JWT_SECRET: '' })).printed).toEqual(['[]'])
    expect((await boot(question('09-06-s5c', 'trace').code!, { PORT: '3000' })).printed).toEqual(['chia-tham'])
    expect((await boot(question('09-06-s5a', 'parry').code!, {}, {}, 'secret')).value).toBe('mo-cua-ra')
    expect(await boot(question('09-06-s6a', 'trace').code!)).toMatchObject({ printed: ['A'], error: 'Thiếu khoá' })
    expect((await boot(question('09-06-s6f', 'trace').code!, { JWT_SECRET: '' })).printed).toEqual(['dừng'])
  })

  test('p2h import chạy trước, và .env thật để rỗng cũng bị bắt', () => {
    const d = folder()
    const code = question('09-06-p2h', 'trace').code!.map((l) => l.replace('app.listen(config.port)', 'console.log(config.secret.length)'))
    writeFileSync(join(d, 'package.json'), '{"type":"module"}')
    writeFileSync(join(d, 'server.js'), code.join('\n'))
    writeFileSync(join(d, 'config.js'), "const secret = process.env.JWT_SECRET;\nif (!secret) {\n  throw new Error('Thiếu JWT_SECRET');\n}\nexport const config = { secret };")
    const { JWT_SECRET: _drop, ...clean } = process.env
    const run = (dotenv: string) => {
      writeFileSync(join(d, '.env'), dotenv)
      return spawnSync(process.execPath, ['--env-file=.env', 'server.js'], { cwd: d, env: clean, encoding: 'utf8' })
    }
    for (const missing of ['PORT=3000\n', 'JWT_SECRET=\n']) {
      const r = run(missing)
      expect(r.status).toBe(1)
      expect(r.stdout).toBe('')
      expect(r.stderr).toContain('Thiếu JWT_SECRET')
    }
    expect(run('JWT_SECRET=khoa-gia\n').stdout).toBe('A\nB\n8\n')
  })
})

describe('9.6 rèn khoá', () => {
  test('s5d, p3a dừng khi thiếu lẫn khi rỗng', async () => {
    for (const id of ['09-06-s5d', '09-06-p3a']) {
      const q = question(id, 'forge')
      const code = fill(q.template, q.accepts[0]!)
      expect((await boot(code)).error).toBe('Thiếu JWT_SECRET')
      expect((await boot(code, { JWT_SECRET: '' })).error).toBe('Thiếu JWT_SECRET')
      expect((await boot(code, KEY)).error).toBeUndefined()
    }
    const loose = fill(question('09-06-p3a', 'forge').template, ['JWT_SECRET', 'secret === undefined', 'throw'])
    expect((await boot(loose, { JWT_SECRET: '' })).error).toBeUndefined()
  })

  test('p3b, s6c ký bằng khoá mượn từ config', async () => {
    for (const id of ['09-06-p3b', '09-06-s6c']) {
      const q = question(id, 'forge')
      const { value } = await boot(fill(q.template, q.accepts[0]!), {}, { config: { secret: 'khoa-gia' } }, 've')
      expect(jwt.verify(value as string, 'khoa-gia')).toMatchObject({ sub: 7 })
    }
  })

  test('p3d hàm canCo', async () => {
    const q = question('09-06-p3d', 'forge')
    const go = (tokens: string[], env: Env) => boot(fill(q.template, tokens), env, { canCo: undefined }, 'secret')
    expect((await go(['ten', 'v'], KEY)).value).toBe('khoa-gia')
    expect((await go(['ten', 'v'], {})).error).toBe('Thiếu JWT_SECRET')
    expect((await go(["'ten'", 'v'], KEY)).error).toBe('Thiếu JWT_SECRET')
    expect((await go(['ten', 'ten'], KEY)).value).toBe('JWT_SECRET')
  })
})

describe('9.6 token và khoá', () => {
  test('p2d, m8, p3e biết khoá dự phòng là tự ký được token staff', async () => {
    expect((await boot(question('09-06-p2d', 'trace').code!)).printed).toEqual(['staff'])
    expect((await boot(question('09-06-p2d', 'trace').code!, KEY)).error).toBe('invalid signature')
  })
  test('p2e, m7, p3f đổi khoá thì token cũ bị từ chối', async () => {
    const r = await boot(question('09-06-p2e', 'trace').code!)
    expect(r).toMatchObject({ printed: [], error: 'invalid signature' })
  })
})

describe('9.6 git nhớ mãi', () => {
  const git = (d: string, cmd: string) =>
    execFileSync('sh', ['-c', cmd], {
      cwd: d,
      encoding: 'utf8',
      env: { PATH: process.env['PATH'], HOME: d, GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@example.com', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@example.com' },
    })
  const repo = (files: Record<string, string>) => {
    const d = folder()
    git(d, 'git init -q')
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(d, name)), { recursive: true })
      writeFileSync(join(d, name), text)
    }
    return d
  }

  test('p2f, s6d, p3f xoá file rồi mà khoá vẫn nằm trong lịch sử', () => {
    const d = repo({ '.env': 'JWT_SECRET=khoa-gia\n' })
    const code = question('09-06-p2f', 'trace').code!
    const log = code.map((l) => git(d, l)).at(-1)!
    expect(existsSync(join(d, '.env'))).toBe(false)
    expect(log).toContain('+JWT_SECRET=khoa-gia')
    expect(log).toContain('-JWT_SECRET=khoa-gia')
    expect(git(d, "git log --all --oneline -S 'khoa-gia'").trim().split('\n')).toHaveLength(2)
  })

  test('p2g .gitignore không chặn được file đã theo dõi', () => {
    const d = repo({ '.env': 'JWT_SECRET=cu\n' })
    question('09-06-p2g', 'trace').code!.forEach((l) => git(d, l))
    expect(git(d, 'git show')).toContain('+JWT_SECRET=moi')
  })

  test('s5f .gitignore từ đầu thì .env không vào git', () => {
    const d = repo({ '.env': 'JWT_SECRET=khoa-gia\n', '.gitignore': '.env\n' })
    git(d, 'git add . && git commit -qm "dau tien"')
    expect(git(d, 'git ls-files').trim()).toBe('.gitignore')
  })

  test('p3c --cached giữ file trên máy, --force thì xoá mất', () => {
    const q = question('09-06-p3c', 'forge')
    for (const [first, kept] of [['--cached', true], ['--force', false]] as const) {
      const d = repo({ '.env': 'JWT_SECRET=khoa-gia\n' })
      git(d, 'git add .env && git commit -qm "lo tay"')
      fill(q.template, [first, '.env']).forEach((l) => git(d, l))
      expect(existsSync(join(d, '.env'))).toBe(kept)
      expect(git(d, 'git ls-files').trim()).toBe('.gitignore')
      expect(git(d, 'git status --porcelain')).toBe('')
    }
  })

  test('m5, p3g grep liệt kê đúng những file tự đọc process.env', () => {
    const q = question('09-06-m5', 'parry')
    const d = repo(Object.fromEntries([...q.code!.slice(1).map((f) => [f, 'process.env.X']), ['src/app.js', 'config.x']]))
    expect(git(d, q.code![0]!.slice(2)).trim().split('\n').sort()).toEqual(q.code!.slice(1).sort())
  })
})
