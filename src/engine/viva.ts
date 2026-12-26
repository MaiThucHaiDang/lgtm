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
  /** Dấu hiệu khi làm sai. */
  follow: string
  level: string
  /** Code thật của người chơi: nằm ở file nào, dòng mấy. */
  where?: string
  /** Số dòng thật của dòng đầu tiên đang hiện. */
  first?: number
}

const ASKS = ['Em giải thích cho thầy: ý này là gì, vì sao cần, test nào bắt nếu làm sai?', 'Không làm theo ý này thì cái gì hỏng?', 'Vì sao phải như vậy? Có cách khác không?', 'Làm sai ý này thì em phát hiện bằng cách nào?']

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

/** Câu hỏi dồn: thầy chưa cho điểm mà hỏi thêm một câu nữa. */
export interface Twist {
  kind: 'smell' | 'why-not' | 'change'
  ask: string
  /** Dòng cũ, khi thầy đổi hay bỏ một dòng. */
  was: string[]
  code: string[]
  /** Dòng thầy vừa đổi, tính từ 1. */
  marks: number[]
  hint: string
  answer: string
}

/** Chỗ khác nhau giữa bản đúng và bản sai: gọt phần đầu và phần đuôi giống nhau. */
function change(good: readonly string[], bad: readonly string[]) {
  let from = 0
  while (from < good.length && from < bad.length && good[from] === bad[from]) from++
  let tail = 0
  while (tail < good.length - from && tail < bad.length - from && good.at(-1 - tail) === bad.at(-1 - tail)) tail++
  return { from, was: good.slice(from, good.length - tail), now: bad.slice(from, bad.length - tail) }
}

/** Đổi nhiều hơn hai dòng thì nghe một câu không hình dung nổi: để dành cho trận đánh. */
const FEW = 2

/** Mọi câu hỏi dồn được cho một khái niệm, chia theo kiểu. Câu vừa hỏi xong thì không hỏi lại. */
export function twistsFor(card: Pick<VivaCard, 'id' | 'concept'>, levels: readonly Level[], concept: Concept): Record<Twist['kind'], Twist[]> {
  const out: Record<Twist['kind'], Twist[]> = {
    smell: [{ kind: 'smell', ask: `«${concept.title}» mà làm sai thì em nhìn ra bằng dấu hiệu nào?`, was: [], code: [], marks: [], hint: concept.like, answer: concept.smell }],
    'why-not': [], change: [],
  }
  for (const q of levels.flatMap((l) => [...l.minions, ...l.phases.flatMap((p) => p.pool)])) {
    if (q.needs[0] !== card.concept || q.id === card.id) continue
    if (q.kind === 'parry' || q.kind === 'trace') {
      for (const o of q.options) {
        const why = q.whyWrong[o]
        if (o !== q.answer && why) out['why-not'].push({ kind: 'why-not', ask: `“${q.prompt}” Em chọn “${q.answer}”. Sao không phải “${o}”?`, was: [], code: q.code ?? [], marks: [], hint: q.hint, answer: why })
      }
    }
    if (q.kind === 'spot') {
      const { from, was, now } = change(q.fixedCode, q.code)
      if (was.length + now.length === 0 || was.length > FEW || now.length > FEW) continue
      const lines = now.length > 1 ? `dòng ${from + 1} và ${from + 2}` : `dòng ${from + 1}`
      const ask = now.length === 0 ? 'Đoạn này đang đúng. Thầy bỏ mất chỗ này thì hỏng gì?' : was.length === 0 ? `Đoạn này đang chạy đúng. Thầy thêm ${lines} vào thì hỏng gì?` : `Đoạn này đang chạy đúng. Thầy đổi ${lines} thành thế này thì hỏng gì?`
      out.change.push({ kind: 'change', ask, was, code: q.code, marks: now.map((_, i) => from + 1 + i), hint: q.hint, answer: q.explain })
    }
  }
  return out
}

/** Bốc kiểu trước rồi mới bốc câu, để kiểu có nhiều câu không lấn hết hai kiểu kia. */
export function pickTwist(card: Pick<VivaCard, 'id' | 'concept'>, levels: readonly Level[], concept: Concept, rng: Rng): Twist {
  return rng.pick(rng.pick(Object.values(twistsFor(card, levels, concept)).filter((l) => l.length > 0)))
}

/** `twist` chỉ có khi thầy hỏi dồn. */
export type Said = { what: boolean; why: boolean; test: boolean; twist?: boolean }
export type Grade = 'A' | 'B' | 'C' | 'D'
/** Theo thang vấn đáp: đủ ba phần và đỡ được câu hỏi dồn là A; nói đúng nó làm gì nhưng thiếu một ô là B. */
export const gradeOf = (s: Said): Grade => {
  const n = Number(s.what) + Number(s.why) + Number(s.test)
  return n === 3 && s.twist !== false ? 'A' : s.what && n >= 2 ? 'B' : n >= 1 || s.twist ? 'C' : 'D'
}
