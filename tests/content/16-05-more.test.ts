import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w16/16-05'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'
import { database, runCode } from './helpers'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const question = <K extends QuestionKind>(id: string, kind: K) => all.find((q): q is QuestionOf<K> => q.id === id && q.kind === kind)!

interface Row { to: string; mail: string }
interface Post { sendMail(m: { to: string }): Promise<void> }
type Remind = (rows: Row[], post: Post) => Promise<void>
const waiting = (...names: string[]): Row[] => names.map((to) => ({ to, mail: 'waiting' }))
const letter = (b: Row) => ({ to: b.to, subject: 'Nhắc lịch' })
/** Hộp thư giả: cất thư vào box, và hỏng với những người trong bad hoặc ở lần gọi badCall. */
function fakePost({ bad = [] as string[], badCall = 0 } = {}) {
  const box: { to: string }[] = []
  let call = 0
  const post: Post = {
    async sendMail(m) {
      call++
      if (call === badCall || bad.includes(m.to)) throw new Error('bưu cục từ chối')
      box.push(m)
    },
  }
  return { box, post }
}
const REMIND = question('16-05-p2b', 'trace').code!
const remind = (await runCode(REMIND, { letter }, 'remind')) as Remind
async function printed(code: string[], scope: Record<string, unknown> = {}) {
  const out: string[] = []
  await runCode(code, { ...scope, console: { log: (...x: unknown[]) => out.push(x.join(' ')) } })
  return out.join('\n')
}

describe('16.5 máy in gì', () => {
  test.each(['16-05-m5', '16-05-m7', '16-05-s5c', '16-05-s6a'])('%s', async (id) => {
    const q = question(id, 'trace')
    expect(await printed(q.code!)).toBe(q.answer)
  })
  test('p2a: hỏng lần đầu, chạy lại thì có đúng một thư', async () => {
    const q = question('16-05-p2a', 'trace')
    expect(await printed(q.code!, { remind, rows: waiting('minh') })).toBe(q.answer)
  })
  test('p2b, s3b: một người hỏng, người sau vẫn có thư', async () => {
    const rows = waiting('ha', 'minh')
    await remind(rows, fakePost({ bad: ['ha'] }).post)
    expect(rows.map((b) => b.mail).join(' ')).toBe(question('16-05-p2b', 'trace').answer)
  })
  test('p2c: try bọc ngoài vòng for thì cả hàng mất thư', async () => {
    const q = question('16-05-p2c', 'trace')
    expect(await printed(q.code!, { rows: waiting('ha', 'minh', 'tung'), ...fakePost({ bad: ['ha'] }) })).toBe(q.answer)
  })
  test('p2d, s4a: tắt máy trước khi ghi sổ thì gửi trùng', async () => {
    const q = question('16-05-p2d', 'trace')
    const { box, post } = fakePost()
    let cut = 0
    const cupDien = () => { if (++cut === 1) throw new Error('mất điện') }
    const gui = (await runCode(q.code!.slice(0, 6), { post, cupDien }, 'gui')) as (b: Row) => Promise<void>
    const [b] = waiting('minh')
    await expect(gui(b!)).rejects.toThrow('mất điện')
    await gui(b!)
    expect(await printed(q.code!.slice(7), { box })).toBe(q.answer)
  })
  test('p2e, s4b: ghi trước thì mất thư', async () => {
    const q = question('16-05-p2e', 'trace')
    expect(await printed(q.code!, { b: waiting('minh')[0], ...fakePost({ badCall: 1 }) })).toBe(q.answer)
  })
  test('p2f: thiếu await thì sổ nói dối; có await thì ghi failed', async () => {
    const q = question('16-05-p2f', 'trace')
    // Trả về đúng lời hứa bị hỏng, chỉ gắn sẵn người nghe để Node không dừng vì lỗi không ai bắt.
    const post = { sendMail() { const p = Promise.reject(new Error('hỏng')); p.catch(() => {}); return p } }
    expect(await printed(q.code!, { post })).toBe(q.answer)
    expect(await printed(q.code!.map((l) => l.replace('  post.', '  await post.')), { post })).toBe('failed')
  })
  test('p2h, s3a: chỉ bỏ qua dòng sent', async () => {
    const q = question('16-05-p2h', 'trace')
    const { box, post } = fakePost()
    expect(await printed(q.code!, { box, fake: post, remind })).toBe(q.answer)
  })
  test('p2g, s6b: lọc trong SQL', async () => {
    const { db } = await database("CREATE TABLE reminders (id int, mail text); INSERT INTO reminders VALUES (1,'sent'),(2,'failed'),(3,'waiting')")
    for (const id of ['16-05-p2g', '16-05-s6b']) {
      const q = question(id, 'trace')
      const { rows } = await db.query<{ id: number }>(q.code!.join('\n'))
      expect(rows.map((r) => r.id).join(', ')).toBe(q.answer)
    }
    await db.close()
  })
})

describe('16.5 người đóng thế và những lời khai', () => {
  test('p1e, m3: fake cất thư, đọc được người nhận', async () => {
    const q = question('16-05-p1e', 'parry')
    const box = (await runCode(q.code!, { remind, rows: waiting('minh') }, 'box')) as { to: string }[]
    expect(box.map((m) => m.to)).toEqual(['minh'])
  })
  test('p1f: mỗi lần chạy test là sổ mới, bác thật giao đủ năm lá', async () => {
    const { box, post } = fakePost()
    for (let i = 0; i < 5; i++) await remind(waiting('minh'), post)
    expect(box).toHaveLength(5)
  })
  test('p3f: chạy lại không thêm lá; bỏ dòng ghi sent thì thành 2', async () => {
    const ok = fakePost()
    const rows = waiting('minh')
    await remind(rows, ok.post)
    await remind(rows, ok.post)
    expect(ok.box).toHaveLength(1)

    const broken = (await runCode(REMIND.filter((l) => !l.includes("b.mail = 'sent'")), { letter }, 'remind')) as Remind
    const bad = fakePost()
    const again = waiting('minh')
    await broken(again, bad.post)
    await broken(again, bad.post)
    expect(bad.box).toHaveLength(2)
  })
  test('p3e, s6f: thiếu biến thì dừng, sai tên máy thì vẫn qua chốt', async () => {
    const q = question('16-05-s6f', 'parry')
    const boot = (env: Record<string, string>) => runCode(q.code!, { process: { env } }, 'host')
    await expect(boot({})).rejects.toThrow('Thiếu')
    expect(await boot({ SMTP_HOST: 'may-khong-co' })).toBe('may-khong-co')
  })
})
