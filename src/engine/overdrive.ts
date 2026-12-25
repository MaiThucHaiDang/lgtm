import type { Rng } from './rng'

export const OVERDRIVE_SECONDS = 14
const PENALTY = 1.5

/** Cắt một dòng code thành 3–5 mảnh để ghép bằng ngón tay. */
export function chunk(line: string): string[] {
  const parts = line.split(' ')
  const size = Math.max(1, Math.ceil(parts.length / 5))
  const out: string[] = []
  for (let i = 0; i < parts.length; i += size) out.push(parts.slice(i, i + size).join(' '))
  return out
}

export interface Overdrive {
  line: string
  chunks: { text: string; used: boolean }[]
  /** Số ký tự đã xong; gõ phím và chạm mảnh cùng đẩy con số này. */
  pos: number
  timeLeft: number
  misses: number
}

export function startOverdrive(line: string, rng: Rng): Overdrive {
  return {
    line,
    chunks: rng.shuffle(chunk(line)).map((text) => ({ text, used: false })),
    pos: skipSpace(line, 0),
    timeLeft: OVERDRIVE_SECONDS,
    misses: 0,
  }
}

/** Chữ có dấu thì gõ không dấu cũng được; ký hiệu không có trên bàn phím thì tự nhảy qua. */
const plain = (c: string) => c.normalize('NFD').replace(/\p{M}/gu, '').replace('đ', 'd').replace('Đ', 'D').toLowerCase()
const typeable = (c: string) => /^[!-~]$/.test(plain(c))
const skipSpace = (line: string, pos: number) => { while (pos < line.length && (line[pos] === ' ' || !typeable(line[pos]!))) pos++; return pos }
const miss = (od: Overdrive): Overdrive => ({ ...od, misses: od.misses + 1, timeLeft: od.timeLeft - PENALTY })

export function pickChunk(od: Overdrive, index: number): { od: Overdrive; hit: boolean } {
  const c = od.chunks[index]
  if (!c || c.used) return { od, hit: false }
  // Mảnh phải khớp trọn vẹn tới dấu cách, để `$1` không ăn nhầm chỗ của `$10`.
  // Đang gõ dở một mảnh mà chạm đúng mảnh đó thì coi như ghép nốt.
  let from = 0
  for (const text of chunk(od.line)) { if (od.pos < from + text.length + 1) break; from += text.length + 1 }
  const end = from + c.text.length
  if (!od.line.startsWith(c.text, from) || (end < od.line.length && od.line[end] !== ' ')) return { od: miss(od), hit: false }
  const chunks = od.chunks.map((x, i) => (i === index ? { ...x, used: true } : x))
  return { od: { ...od, chunks, pos: skipSpace(od.line, end) }, hit: true }
}

export function typeChar(od: Overdrive, char: string): { od: Overdrive; hit: boolean } {
  if (char === ' ') return { od, hit: true }
  if (plain(od.line[od.pos] ?? '') !== plain(char)) return { od: miss(od), hit: false }
  const pos = skipSpace(od.line, od.pos + 1)
  // Mảnh nào đã được gõ hết thì tắt đi, để hai cách chơi không lệch nhau.
  let start = 0
  const done: string[] = []
  for (const text of chunk(od.line)) {
    if (start + text.length <= pos) done.push(text)
    start += text.length + 1
  }
  const left = [...done]
  const chunks = od.chunks.map((c) => {
    const i = left.indexOf(c.text)
    if (i >= 0) left.splice(i, 1)
    return { ...c, used: i >= 0 }
  })
  return { od: { ...od, chunks, pos }, hit: true }
}

export const overdriveDone = (od: Overdrive) => od.pos >= od.line.length
