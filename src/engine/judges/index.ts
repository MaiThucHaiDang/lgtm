import type { Question } from '../../content/schema'

export type Answer =
  | { kind: 'parry' | 'trace'; choice: string }
  | { kind: 'spot'; line: number }
  | { kind: 'forge'; tokens: string[] }
  | { kind: 'order'; ids: string[] }
  | { kind: 'oral'; what: string; why: string; test: string }

export interface Verdict {
  correct: boolean
  /** Lời giải thích riêng cho đúng cái sai vừa chọn, nếu đề có viết. */
  why: string | null
}

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i])
const ORAL_PARTS = ['what', 'why', 'test'] as const

/** Thứ người chơi chọn sai, dưới dạng khoá của `whyWrong`. null là đúng. */
function wrongKey(q: Question, a: Answer): string | null {
  switch (q.kind) {
    case 'parry':
    case 'trace':
      return a.kind === q.kind && a.choice === q.answer ? null : 'choice' in a ? a.choice : ''
    case 'spot':
      return a.kind === 'spot' && q.answerLines.includes(a.line) ? null : 'line' in a ? String(a.line) : ''
    case 'forge': {
      if (a.kind !== 'forge') return ''
      if (q.accepts.some((ok) => same(ok, a.tokens))) return null
      // Chỗ sai đầu tiên so với cách ghép gần đúng nhất.
      const score = (ok: string[]) => ok.filter((t, i) => t === a.tokens[i]).length
      const best = q.accepts.reduce((x, y) => (score(y) > score(x) ? y : x))
      return a.tokens.find((t, i) => t !== best[i] && t in q.whyWrong) ?? a.tokens.find((t, i) => t !== best[i]) ?? ''
    }
    case 'order':
      return a.kind === 'order' && q.validOrders.some((ok) => same(ok, a.ids)) ? null : 'order'
    case 'oral': {
      if (a.kind !== 'oral') return ''
      const part = ORAL_PARTS.find((p) => a[p] !== q.parts[p].ok)
      return part ? a[part] : null
    }
  }
}

export function judge(q: Question, a: Answer): Verdict {
  const key = wrongKey(q, a)
  return key === null ? { correct: true, why: null } : { correct: false, why: q.whyWrong[key] ?? null }
}

/** Đáp án đúng, dùng cho gợi ý mức 3 và cho bot mô phỏng. */
export function solution(q: Question): Answer {
  switch (q.kind) {
    case 'parry':
    case 'trace':
      return { kind: q.kind, choice: q.answer }
    case 'spot':
      return { kind: 'spot', line: q.answerLines[0]! }
    case 'forge':
      return { kind: 'forge', tokens: q.accepts[0]! }
    case 'order':
      return { kind: 'order', ids: q.validOrders[0]! }
    case 'oral':
      return { kind: 'oral', what: q.parts.what.ok, why: q.parts.why.ok, test: q.parts.test.ok }
  }
}
