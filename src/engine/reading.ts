import type { Question } from '../content/schema'

/** Số từ, tính theo khoảng trắng: với tiếng Việt là số âm tiết. */
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

const WORDS_PER_SECOND = 3.4
const SECONDS_PER_CODE_LINE = 1.5
const THINK = 6
const THINK_FINAL_PHASE = 4
const MIN_WITH_CODE = 5

/** Chữ và dòng code người chơi phải đọc trước khi trả lời được. */
function load(q: Question): { text: number; lines: number; hands: number } {
  const prompt = words(q.prompt)
  const lines = q.code?.length ?? 0
  const sum = (xs: string[]) => xs.reduce((n, x) => n + words(x), 0)
  switch (q.kind) {
    case 'parry':
    case 'trace':
      return { text: prompt + sum(q.options), lines, hands: 0 }
    case 'spot':
      return { text: prompt, lines, hands: 0 }
    case 'forge':
      return { text: prompt + sum(q.tokens), lines: q.template.length, hands: q.accepts[0]!.length * 1.5 }
    case 'order':
      return { text: prompt, lines: q.items.length * 1.5, hands: q.items.length * 2 }
    case 'oral': {
      const { what, why, test } = q.parts
      const all = [what, why, test].flatMap((p) => [p.ok, ...p.no])
      return { text: prompt + sum(all), lines: 1, hands: 3 }
    }
  }
}

/** Giây cho một đòn: đọc + nghĩ. */
export function answerTime(q: Question, finalPhase: boolean, scale = 1): number {
  const { text, lines, hands } = load(q)
  const read = text / WORDS_PER_SECOND + lines * SECONDS_PER_CODE_LINE
  const think = finalPhase ? THINK_FINAL_PHASE : THINK
  const total = (read + hands + think) * scale
  return Math.round(Math.max(total, lines > 0 ? MIN_WITH_CODE : 0) * 10) / 10
}
