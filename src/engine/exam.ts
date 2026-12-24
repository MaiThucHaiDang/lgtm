import type { Level, Question } from '../content/schema'
import { solution, type Answer } from './judges'
import type { Rng } from './rng'

export type PartId = 'concept' | 'critique' | 'design'
/** Tỉ lệ của đề cuối kỳ: 30% khái niệm, 35% phản biện spec, 35% thiết kế ngắn. */
export const PARTS: readonly { id: PartId; name: string; points: number; count: number }[] = [
  { id: 'concept', name: 'Khái niệm', points: 3, count: 6 },
  { id: 'critique', name: 'Phản biện spec', points: 3.5, count: 7 },
  { id: 'design', name: 'Thiết kế ngắn', points: 3.5, count: 7 },
]
export const EXAM_MINUTES = 30

export interface ExamItem { part: PartId; level: string; q: Question }

/** Đề thật (slide S11 §38a): khái niệm chỉ xoay quanh HTTP, client và server, SSR và CSR, REST, JWT; phản biện là đọc spec, không phải tìm bug trong code; thiết kế là phác cửa API hay luồng đăng nhập và nêu lý do. */
const CONCEPT = /^(01-|05-04|08-03|09-01|13-0[1-7])/
const SPEC = ['15-03', '16-06']
const DESIGN = ['15-04']
const REASONS = /^(08|09|11|12|13|14|16)-/
type Tier = { from: (level: string, kind: Question['kind']) => boolean; upTo: number }
const TIERS: Record<PartId, readonly Tier[]> = {
  concept: [{ from: (l, k) => CONCEPT.test(l) && (k === 'parry' || k === 'trace'), upTo: 6 }],
  critique: [{ from: (l, k) => SPEC.includes(l) && k !== 'trace', upTo: 7 }],
  design: [{ from: (l) => DESIGN.includes(l), upTo: 4 }, { from: (l, k) => REASONS.test(l) && k === 'oral', upTo: 7 }],
}
/** Người mới học vài màn thì chưa đủ câu đúng đề: lấp bằng kiểu câu gần nhất. */
const FILL: Record<PartId, readonly Question['kind'][]> = { concept: ['parry', 'trace'], critique: ['spot'], design: ['oral', 'forge', 'order'] }

/** Bốc 20 câu. Trong một phần thì rải đều khái niệm và màn trước, hết mới lặp. */
export function buildExam(levels: readonly Level[], rng: Rng): ExamItem[] {
  const all = rng.shuffle(levels.flatMap((l) => [...l.minions, ...l.phases.flatMap((p) => p.pool)].map((q) => ({ level: l.id, q }))))
  const used = new Set<string>()
  const special = [...SPEC, ...DESIGN]
  return PARTS.flatMap(({ id: part, count }) => {
    const out: ExamItem[] = []
    const seen = new Map<string, number>()
    const take = (from: typeof all, upTo: number) => {
      // Vòng 0 chỉ lấy câu có khái niệm và màn chưa gặp trong phần này; mỗi vòng sau nới thêm một lần lặp.
      for (let round = 0; round < count && out.length < upTo; round++) {
        for (const x of from) {
          if (out.length >= upTo) break
          const keys = [x.q.needs[0]!, x.level]
          if (used.has(x.q.id) || keys.some((k) => (seen.get(k) ?? 0) > round)) continue
          used.add(x.q.id)
          for (const k of keys) seen.set(k, (seen.get(k) ?? 0) + 1)
          out.push({ part, ...x })
        }
      }
    }
    for (const t of TIERS[part]) take(all.filter((x) => t.from(x.level, x.q.kind)), t.upTo)
    take(all.filter((x) => !special.includes(x.level) && FILL[part].includes(x.q.kind)), count)
    take(all.filter((x) => FILL[part].includes(x.q.kind)), count)
    return out
  })
}

/** Điểm từng phần và tổng trên 10. Phần không có câu nào thì chia đều điểm cho phần còn lại. */
export function examScore(items: readonly ExamItem[], correct: readonly boolean[]) {
  const parts = PARTS.map((p) => {
    const mine = items.flatMap((x, i) => (x.part === p.id ? [correct[i] ?? false] : []))
    return { ...p, total: mine.length, right: mine.filter(Boolean).length }
  })
  const open = parts.filter((p) => p.total > 0)
  const max = open.reduce((s, p) => s + p.points, 0)
  const got = open.reduce((s, p) => s + (p.right / p.total) * p.points, 0)
  return { parts, score: max === 0 ? 0 : Math.round((got / max) * 100) / 10 }
}

/** Viết đáp án thành chữ để xem lại sau khi nộp bài. */
export function answerText(q: Question, a: Answer = solution(q)): string[] {
  switch (a.kind) {
    case 'parry':
    case 'trace':
      return [a.choice]
    case 'spot':
      return q.kind === 'spot' ? [`Dòng ${a.line}: ${q.code[a.line - 1]?.trim() ?? ''}`] : []
    case 'forge':
      return a.tokens
    case 'order':
      return q.kind === 'order' ? a.ids.map((id, i) => `${i + 1}. ${q.items.find((x) => x.id === id)?.code ?? id}`) : []
    case 'oral':
      return [a.what, a.why, a.test]
  }
}
