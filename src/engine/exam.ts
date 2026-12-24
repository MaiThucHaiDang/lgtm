import type { Level, Question } from '../content/schema'
import { solution, type Answer } from './judges'
import type { Rng } from './rng'

export type PartId = 'concept' | 'critique' | 'design'
/** Tỉ lệ của đề cuối kỳ: 30% khái niệm, 35% phản biện spec, 35% thiết kế ngắn. */
export const PARTS: readonly { id: PartId; name: string; points: number; count: number }[] = [
  { id: 'concept', name: 'Khái niệm', points: 3, count: 6 },
  { id: 'critique', name: 'Phản biện', points: 3.5, count: 7 },
  { id: 'design', name: 'Thiết kế ngắn', points: 3.5, count: 7 },
]
export const EXAM_MINUTES = 30

export interface ExamItem { part: PartId; level: string; q: Question }

/** Màn dạy đúng kỹ năng của phần đó: lấy trước, nhưng không quá nửa phần. */
const CORE: Record<PartId, readonly string[]> = { concept: [], critique: ['15-03'], design: ['15-04'] }
const KINDS: Record<PartId, readonly Question['kind'][]> = { concept: ['parry', 'trace'], critique: ['spot'], design: ['forge', 'order', 'oral'] }

/** Bốc 20 câu, mỗi khái niệm và mỗi màn một câu khi còn đủ để chọn. */
export function buildExam(levels: readonly Level[], rng: Rng): ExamItem[] {
  const special = new Set(Object.values(CORE).flat())
  const used = new Set<string>()
  return PARTS.flatMap(({ id: part, count }) => {
    const all = rng.shuffle(levels.flatMap((l) => [...l.minions, ...l.phases.flatMap((p) => p.pool)].map((q) => ({ part, level: l.id, q }))))
    const core = all.filter((x) => CORE[part].includes(x.level) && x.q.kind !== 'trace')
    const rest = all.filter((x) => !special.has(x.level) && KINDS[part].includes(x.q.kind))
    const out: ExamItem[] = []
    const take = (from: ExamItem[], upTo: number, strict: boolean) => {
      for (const x of from) {
        if (out.length >= upTo) return
        if (used.has(x.q.id) || (strict && (used.has(x.q.needs[0]!) || used.has(x.level)))) continue
        for (const k of [x.q.id, x.q.needs[0]!, x.level]) used.add(k)
        out.push(x)
      }
    }
    take(core, Math.ceil(count / 2), false)
    take(rest, count, true)
    take(rest, count, false)
    take(core, count, false)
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
