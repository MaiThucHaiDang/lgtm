import type { Concept, Level } from '../content/schema'
import type { Rng } from './rng'
import type { Card } from './srs'

/** Một câu vấn đáp: người chơi tự nói to, rồi mới so với đáp án mẫu ba phần. */
export interface VivaCard {
  id: string
  concept: string
  /** Thầy hỏi gì. */
  ask: string
  code: string[]
  /** Dòng đang bị chỉ vào, tính từ 1. */
  point: number | null
  what: string
  why: string
  test: string
  /** Câu hỏi nối tiếp. */
  follow: string
  level: string
  /** Code thật của người chơi: nằm ở file nào, dòng mấy. */
  where?: string
  /** Số dòng thật của dòng đầu tiên đang hiện. */
  first?: number
}

const ASKS = ['Em giải thích cho thầy phần này: nó làm gì, vì sao cần, test nào bắt nếu sai?', 'Bỏ phần này đi thì cái gì hỏng?', 'Vì sao phải làm như vậy? Làm cách khác được không?', 'Phần này sai thì em phát hiện bằng cách nào?']

/** Mọi câu hỏi được từ một màn: câu đấu khẩu, dòng code vừa sửa, và từng khái niệm. */
export function vivaCards(level: Level, conceptById: ReadonlyMap<string, Concept>, rng: Rng): VivaCard[] {
  const out: VivaCard[] = []
  for (const q of [...level.minions, ...level.phases.flatMap((p) => p.pool)]) {
    const c = conceptById.get(q.needs[0]!)
    if (!c) continue
    if (q.kind === 'oral') out.push({ id: q.id, concept: c.id, ask: q.prompt, code: q.code ?? [q.line], point: null, what: q.parts.what.ok, why: q.parts.why.ok, test: q.parts.test.ok, follow: c.smell, level: level.id })
    if (q.kind === 'spot') {
      // Lời sửa có khi là một câu tả ("đưa dòng này lên trên"): khi đó chỉ vào dòng đầu tiên khác bản sai.
      const exact = q.fixedCode.findIndex((l) => l.trim() === q.fix.trim())
      const point = exact >= 0 ? exact : Math.max(0, q.fixedCode.findIndex((l, i) => l !== q.code[i]))
      // Lời giải của câu này nói về bản sai, nên phải cho thấy dòng sai cũ thì đáp án mẫu mới khớp câu hỏi.
      const was = q.code[point]?.trim()
      if (point >= 0) out.push({ id: q.id, concept: c.id, ask: was && was !== q.fixedCode[point]!.trim() ? `Thầy chỉ vào dòng ${point + 1}: “Bản trước dòng này ghi ${was}. Sai chỗ nào mà phải sửa?”` : `Thầy chỉ vào dòng ${point + 1}. Dòng này để làm gì? Thiếu nó thì sao?`, code: q.fixedCode, point: point + 1, what: q.explain, why: c.why, test: c.test, follow: c.smell, level: level.id })
    }
  }
  for (const id of level.teaches) {
    const c = conceptById.get(id)
    if (c) out.push({ id: `c:${id}`, concept: id, ask: `«${c.title}». ${rng.pick(ASKS)}`, code: [], point: null, what: c.what, why: c.why, test: c.test, follow: c.smell, level: level.id })
  }
  return out
}

/** Yếu và đến hạn thì hỏi trước; trong một buổi không hỏi hai câu cùng khái niệm khi còn khái niệm khác. */
export function pickViva(all: readonly VivaCard[], cards: Readonly<Record<string, Card>>, now: number, count: number, rng: Rng): VivaCard[] {
  const need = (v: VivaCard) => {
    const c = cards[v.concept]
    return (c ? (now >= c.due ? 2 : 0) + (5 - c.box) * 0.4 + Math.min(c.wrong, 3) * 0.5 : 1.5) + rng.next() * 1.6
  }
  const sorted = all.map((v) => [need(v), v] as const).sort((a, b) => b[0] - a[0]).map(([, v]) => v)
  const used = new Set<string>()
  const first = sorted.filter((v) => !used.has(v.concept) && used.add(v.concept))
  return [...first, ...sorted.filter((v) => !first.includes(v))].slice(0, count)
}

export type Said = { what: boolean; why: boolean; test: boolean }
export type Grade = 'A' | 'B' | 'C' | 'D'
/** Theo thang vấn đáp: đủ ba phần là A; nói đúng nó làm gì nhưng thiếu một phần là B. */
export const gradeOf = (s: Said): Grade => {
  const n = Number(s.what) + Number(s.why) + Number(s.test)
  return n === 3 ? 'A' : s.what && n === 2 ? 'B' : n >= 1 ? 'C' : 'D'
}
