import type { Rng } from './rng'

export const OVERDRIVE_SECONDS = 14
const PENALTY = 1.5

interface Piece { text: string; start: number; end: number }
/** Cắt một dòng code thành 3–5 mảnh để ghép bằng ngón tay: ở dấu cách trước, dòng liền một mạch thì cắt ở dấu chấm, dấu ngoặc. */
function pieces(line: string): Piece[] {
  const cut = (at: number[]) => at.map((start, i) => ({ start, end: at[i + 1] ?? line.length })).map(({ start, end }) => ({ text: line.slice(start, end).trimEnd(), start }))
    .filter((p) => p.text).map((p) => ({ ...p, end: p.start + p.text.length }))
  const words = [0, ...[...line.matchAll(/ +/g)].map((m) => m.index + m[0].length)]
  const fine = words.length >= 3 ? words : [0, ...[...line.matchAll(/ +|(?<=[\w)\]'"])(?=[.(,=[])|(?<=[(,=])(?=\S)/g)].map((m) => m.index + m[0].length)].filter((at, i, all) => i === 0 || (at - all[i - 1]! > 1 && line.length - at > 1))
  const size = Math.max(1, Math.ceil(fine.length / 5))
  return cut(fine.filter((_, i) => i % size === 0))
}
export const chunk = (line: string): string[] => pieces(line).map((p) => p.text)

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
  // Đang gõ dở một mảnh mà chạm đúng mảnh đó thì coi như ghép nốt.
  const here = pieces(od.line).find((p) => od.pos < p.end)
  if (here?.text !== c.text) return { od: miss(od), hit: false }
  const chunks = od.chunks.map((x, i) => (i === index ? { ...x, used: true } : x))
  return { od: { ...od, chunks, pos: skipSpace(od.line, here.end) }, hit: true }
}

export function typeChar(od: Overdrive, char: string): { od: Overdrive; hit: boolean } {
  if (char === ' ') return { od, hit: true }
  if (plain(od.line[od.pos] ?? '') !== plain(char)) return { od: miss(od), hit: false }
  const pos = skipSpace(od.line, od.pos + 1)
  // Mảnh nào đã được gõ hết thì tắt đi, để hai cách chơi không lệch nhau.
  const done = pieces(od.line).filter((p) => p.end <= pos).map((p) => p.text)
  const left = [...done]
  const chunks = od.chunks.map((c) => {
    const i = left.indexOf(c.text)
    if (i >= 0) left.splice(i, 1)
    return { ...c, used: i >= 0 }
  })
  return { od: { ...od, chunks, pos }, hit: true }
}

export const overdriveDone = (od: Overdrive) => od.pos >= od.line.length
