import vm from 'node:vm'
import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w17/17-01'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'

const all: Question[] = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]
const q = <K extends QuestionKind>(id: string, kind: K) => {
  const found = all.find((x) => x.id === `17-01-${id}` && x.kind === kind)
  if (!found) throw new Error(`không có câu ${kind} ${id}`)
  return found as QuestionOf<K>
}

/** Trang chỉ có hai thứ: ô id="ten" và nút id="nut". */
const page = () => ({ querySelector: (s: string) => (s === '#ten' || s === '#nut' ? {} : null) })
const letter = { json: async () => ({ tong: 5 }) }

/** Chạy nguyên văn code trong một file tên app.js bằng máy JavaScript thật, ghi mọi thứ hiện ra màn hình. */
async function run(code: string[], scope: Record<string, unknown> = {}) {
  const screen: string[] = []
  const context = { document: page(), fetch: async () => letter, console: { log: (...x: unknown[]) => void screen.push(x.map(String).join(' ')) }, ...scope }
  let error = ''
  let line = 0
  try {
    // Dòng đầu bị dời một chữ mở hàm, nên đẩy số dòng lùi lại cho khớp đề.
    const wrap = code.some((l) => l.includes('await')) ? ['(async () => {', ...code, '})()'] : code
    await vm.runInNewContext(wrap.join('\n'), context, { filename: 'app.js', lineOffset: wrap === code ? 0 : -1 })
  } catch (e) {
    const place = /app\.js:(\d+):\d+/.exec((e as Error).stack!)!
    error = `${String(e)} at ${place[0]}`
    line = Number(place[1])
    screen.push(error)
  }
  return { screen: screen.join(' '), error, line }
}
const says = async (code: string[], scope?: Record<string, unknown>) => (await run(code, scope)).error

describe('17.1 đoán lời báo', () => {
  test('mọi câu trace: màn hình thật đúng từng chữ với phần hiện ra', async () => {
    const traces = all.filter((x) => x.kind === 'trace')
    expect(traces.length).toBe(12)
    for (const t of traces) {
      const { screen } = await run(t.code!)
      expect(screen, t.id).toBe(t.reveal.join(' '))
      if (t.id !== '17-01-p1h') expect(screen, t.id).toContain(t.answer)
    }
  })
  test('p1a, p1e: các đáp án nhiễu “đúng nếu…” là thật', async () => {
    expect((await run(["const khach = { ten: 'Minh' };", 'console.log(khach.nha);'])).screen).toBe('undefined')
    expect((await run(['let diem = 5;', 'diem = 10;', 'console.log(diem);'])).screen).toBe('10')
    expect((await run(['const gia = 5000;', 'console.log(gia.toFixed(0));'])).screen).toBe('5000')
  })
})

describe('17.1 chạm chỗ đau', () => {
  test('mọi câu spot: bản sai ngã đúng lời báo trong đề, bản sửa chạy êm', async () => {
    // Câu nào dòng cần sửa khác dòng ngã thì ghi dòng ngã ở đây.
    const fallsAt: Record<string, number> = { p2b: 3, p2c: 3, p2f: 6, p2h: 2, s6b: 3 }
    const spots = all.filter((x) => x.kind === 'spot')
    expect(spots.length).toBe(10)
    for (const s of spots) {
      const id = s.id.slice(6)
      const bad = await run(s.code)
      expect(bad.line, s.id).toBe(fallsAt[id] ?? s.answerLines[0])
      const message = bad.error.replace(/ at app.*$/, '')
      const short = message.replace(/^\w+: /, '')
      expect(s.prompt.includes(short) || short.startsWith(/“(.+?)”/.exec(s.prompt)?.[1] ?? '?'), `${s.id}: ${message}`).toBe(true)
      expect((await run(s.fixedCode)).error, s.id).toBe('')
    }
  })
})

describe('17.1 đọc bệnh án', () => {
  test('mỗi lời báo trong câu đấu khẩu là lời máy nói thật', async () => {
    const make: Record<string, string[]> = {
      p3a: ['const user = null;', 'user.ten;'],
      p3b: ['const don = {};', 'don.mon.map((x) => x);'],
      p3c: ['const soban = 4;', 'soBan;'],
      p3d: ['const gio = {};', "gio.push('trà');"],
      p3e: ['const dem = 0;', 'dem = dem + 1;'],
      p3f: ["const o = document.querySelector('#tong');", 'o.textContent = 5;'],
      p3g: ['const san = {};', 'san.anh[0];'],
      s6c: ['diem;'],
      s6f: ['const den = null;', 'den.mau;'],
    }
    const orals = all.filter((x) => x.kind === 'oral').map((x) => x.id.slice(6))
    expect(orals.sort()).toEqual(Object.keys(make).sort())
    for (const [id, code] of Object.entries(make)) expect(await says(code), id).toMatch(q(id, 'oral').line)
  })
  test('các lời giải thích cho đáp án sai cũng đúng', async () => {
    expect((await run(['const don = { mon: [] };', 'console.log(don.mon.map((x) => x).length);'])).screen).toBe('0')
    expect((await run(['const san = { anh: [] };', 'console.log(san.anh[0]);'])).screen).toBe('undefined')
    expect((await run(['const gio = [];', "gio.push('trà');", 'console.log(gio);'])).screen).toBe('trà')
    expect(await says(['let san;', 'san.anh[0];'])).toContain("(reading 'anh')")
    expect(await says(['let don;', 'don.mon.map;'])).toContain("(reading 'mon')")
    expect(await says(['const gio = null;', 'gio.push;'])).toContain('Cannot read properties of null')
  })
})

describe('17.1 lời báo trong các câu lính', () => {
  test('m1–m8', async () => {
    expect(await says(['const gio = {};', 'gio.push(1);'])).toContain(q('m1', 'parry').code![0])
    expect(await says(['const user = null;', ...q('m2', 'parry').code!])).toContain("Cannot read properties of null (reading 'ten')")
    expect(await says(['soBan;'])).toContain('ReferenceError: soBan is not defined')
    expect(await says(q('m4', 'parry').code!)).toContain(q('m4', 'parry').answer)
    expect(await says(['const a = 1;', 'a = 2;'])).toContain('TypeError: Assignment to constant variable.')
    expect(await says(['const don = {};', ...q('m7', 'parry').code!])).toContain("Cannot read properties of undefined (reading 'gia')")
    expect(await says(['const don = null;', ...q('m7', 'parry').code!])).toContain("(reading 'mon')")
    expect(await says(['const a = null;', 'a.b = 1;'])).toContain('Cannot set properties of null')
  })
  test('phần học: s5b, s5f, s6d', async () => {
    expect(await says(['const ao = null;', ...q('s5b', 'parry').code!])).toContain("Cannot read properties of null (reading 'mau')")
    expect((await run(['const khach = {};', ...q('s5f', 'parry').code!])).screen).toBe('undefined')
    expect(await says(q('s6d', 'parry').code!)).toContain('res.json is not a function')
    expect(await says(['banh;'])).toContain('banh is not defined')
  })
})
