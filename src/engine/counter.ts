import type { Question } from '../content/schema'
import type { Rng } from './rng'

/** Boss cãi lại sau khi bạn chọn đúng: "Thế sao không phải X?". Lời bẻ là lời giải thích vì sao X sai, đã có sẵn trong đề. */
export interface Counter {
  claim: string
  options: string[]
  answer: string
}

const plain = (s: string) => s.toLowerCase().replaceAll(/[“”«»"'`.,:;!?()]/g, ' ').replaceAll(/\s+/g, ' ').trim()
const numbers = (s: string) => new Set(s.match(/\d+/g) ?? [])

/** Lời giải thích nhắc lại chính đáp án, hoặc con số trong đó, thì nhìn là đoán ra: không dùng. */
function leaks(option: string, why: string): boolean {
  const o = plain(option)
  const w = plain(why)
  if (o.length >= 2 && ` ${w} `.includes(` ${o} `)) return true
  const mine = numbers(option)
  return [...numbers(why)].some((n) => mine.has(n))
}

export function counterFor(q: Question, rng: Rng): Counter | null {
  if (q.kind !== 'parry' && q.kind !== 'trace') return null
  const wrong = q.options.filter((o) => o !== q.answer && q.whyWrong[o] && !leaks(o, q.whyWrong[o]!))
  if (wrong.length < 2 || new Set(wrong.map((o) => q.whyWrong[o])).size < wrong.length) return null
  const [claim, ...others] = rng.shuffle(wrong)
  const answer = q.whyWrong[claim!]!
  return { claim: claim!, answer, options: rng.shuffle([answer, ...others.slice(0, 2).map((o) => q.whyWrong[o]!)]) }
}
