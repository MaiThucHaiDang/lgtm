import type { Trick } from '../content/tricks'
import type { Level, Question } from '../content/schema'
import { words } from './reading'
import type { Rng } from './rng'

/** Đóng Dấu: Tự Tin đưa bài đã làm, người chơi duyệt. Rổ 0 là LGTM, rổ 1 là Đòi sửa. */
export const LGTM = 0
export const CHANGES = 1
export const SLIPS = 4
/** Code dài hơn thì một tờ phiếu không chứa nổi trên điện thoại. */
const MAX_LINES = 7
const LONG_LINES = 10

/** Một tờ phiếu: đề bài, và câu trả lời chắc nịch của Tự Tin. */
export interface Slip { q: Question & { kind: 'parry' | 'trace' }; claim: string }

/** Câu đọc riêng trên phiếu vẫn hiểu: không bắt nhìn tranh, không phải lời Tự Tin đang cãi, lời giải không nhắc tới đáp án khác. */
const reads = (q: Question & { kind: 'parry' | 'trace' }) =>
  words(q.prompt) > 4 && !(q.pic && /tranh|hình/i.test(q.prompt)) && !/Tự Tin|trả lời sao/i.test(q.prompt) && ![q.explain, ...Object.values(q.whyWrong)].some((w) => /(?<!\p{L})(kia|còn lại)(?!\p{L})/u.test(w))

const SHOUTS = ['Em làm xong hết rồi! Sếp đóng dấu cho em nha!', 'Chạy ngon lành! Khỏi đọc, đóng dấu đi sếp!', 'Bài này em chắc chín mươi chín phần trăm!']

/** Dựng chồng phiếu từ câu chưa gặp trong trận. Không đủ câu thì thôi, pha chạy như thường. */
export function stampTrick(level: Level, met: ReadonlySet<string>, rng: Rng): { trick: Trick; slips: Slip[] } | null {
  const last = level.phases.length - 1
  const usable = (q: Question): q is Slip['q'] => (q.kind === 'parry' || q.kind === 'trace') && !met.has(q.id) && reads(q)
  // Lấy câu của lính và các pha trước; câu của pha cuối để dành cho pha cuối hỏi, chỉ mượn khi thiếu.
  const early = rng.shuffle([...level.minions, ...level.phases.slice(0, last).flatMap((p) => p.pool)].filter(usable))
  const late = rng.shuffle(level.phases[last]!.pool.filter(usable))
  // Vài màn hiếm câu ngắn: đành lấy cả câu có lời giải nhắc tới đáp án khác, vẫn hơn là không có phiếu nào.
  const spare = rng.shuffle([...level.minions, ...level.phases.flatMap((p) => p.pool)].filter((q): q is Slip['q'] => (q.kind === 'parry' || q.kind === 'trace') && !met.has(q.id) && !q.pic && !early.includes(q as Slip['q']) && !late.includes(q as Slip['q'])))
  const plain = [...early, ...late, ...spare]
  const lines = (q: Slip['q']) => q.code?.length ?? 0
  const pool = [...plain.filter((q) => lines(q) <= MAX_LINES), ...plain.filter((q) => lines(q) > MAX_LINES && lines(q) <= LONG_LINES)].slice(0, SLIPS)
  if (pool.length < SLIPS) return null
  // Luôn có cả bài đúng lẫn bài sai, không bao giờ đóng dấu bừa một kiểu mà ăn hết.
  const truth = rng.shuffle([true, false, false, rng.next() < 0.5])
  const slips = pool.map((q, i): Slip => {
    const wrong = q.options.filter((o) => o !== q.answer && q.whyWrong[o])
    return { q, claim: truth[i] || wrong.length === 0 ? q.answer : rng.pick(wrong) }
  })
  return {
    slips,
    trick: {
      name: 'Đóng Dấu', task: 'Tự Tin làm bài này. Duyệt được chưa?', shout: rng.pick(SHOUTS), bins: ['LGTM', 'Đòi sửa'],
      cards: slips.map(({ q, claim }) => (claim === q.answer ? { text: claim, bin: LGTM, why: q.explain } : { text: claim, bin: CHANGES, why: q.whyWrong[claim]! })),
    },
  }
}

/** Phiếu phải đọc cả đề lẫn code nên thời gian tính theo độ dài. */
export const slipTime = ({ q, claim }: Slip) => 7 + (words(q.prompt) + words(claim)) / 3 + (q.code?.length ?? 0) * 1.5
