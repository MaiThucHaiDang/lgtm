import { Rng } from './rng'

/** Thứ đếm được từ những gì người chơi làm. */
export type Stat =
  | 'lesson' // học xong một màn
  | 'win' // thắng một trận thật
  | 'newWin' // thắng một màn lần đầu
  | 'right' // trả lời đúng
  | 'crit' // chí mạng
  | 'counter' // bẻ được lời boss cãi
  | 'packet' // ném gói trúng rổ
  | 'ambush' // đánh xong một trận Phục kích
  | 'oral' // nói to một câu ở Phòng vấn đáp
  | 'good' // tự chấm mức A hay B
  | 'spec' // xong một đề phản biện
  | 'trip' // đi xong một chuyến thư
  | 'listen' // thắng một màn nghe
  | 'keys' // gõ đúng ký tự khi nghe
  | 'floor' // leo một tầng tháp đêm
  | 'caught' // bắt một kẻ thù cũ
  | 'perfect' // thắng với 3 sao
  | 'exam' // nộp một đề thi thử
export type Tally = Partial<Record<Stat, number>>

export interface Quest { id: string; stat: Stat; goal: number; coins: number; text: string; go: Go }
/** Bấm vào nhiệm vụ thì dẫn tới đâu. */
export type Go = 'learn' | 'fight' | 'newfight' | 'ambush' | 'viva' | 'critique' | 'trip' | 'listen' | 'climb' | 'exam'

interface Line { stat: Stat; go: Go; steps: readonly [goal: number, coins: number][]; text: (n: number) => string }

/** Mỗi nhánh có bậc sau khó hơn bậc trước; xong bậc này thì bậc kế mới hiện ra. */
const CORE: Record<'warm' | 'learn' | 'recall' | 'speak', Line> = {
  warm: { stat: 'right', go: 'fight', steps: [[10, 10], [30, 20], [60, 35], [100, 50]], text: (n) => `Trả lời đúng ${n} câu` },
  learn: { stat: 'lesson', go: 'learn', steps: [[1, 30], [2, 40]], text: (n) => (n === 1 ? 'Học xong một màn' : `Học xong ${n} màn`) },
  recall: { stat: 'ambush', go: 'ambush', steps: [[1, 25], [2, 30]], text: (n) => (n === 1 ? 'Đánh một trận Phục kích' : `Đánh ${n} trận Phục kích`) },
  speak: { stat: 'oral', go: 'viva', steps: [[3, 25], [6, 30]], text: (n) => `Nói to ${n} câu ở Phòng vấn đáp` },
}
/** Mỗi ngày bốc ba nhánh trong số này, để hôm nay khác hôm qua. */
const EXTRA: Record<string, Line> = {
  boss: { stat: 'win', go: 'fight', steps: [[1, 20], [3, 40]], text: (n) => (n === 1 ? 'Thắng một trận thật' : `Thắng ${n} trận thật`) },
  counter: { stat: 'counter', go: 'fight', steps: [[2, 20], [5, 30]], text: (n) => `Bẻ lại boss ${n} lần` },
  packet: { stat: 'packet', go: 'fight', steps: [[4, 15], [10, 30]], text: (n) => `Ném trúng rổ ${n} gói` },
  spec: { stat: 'spec', go: 'critique', steps: [[1, 40]], text: () => 'Xử xong một đề ở Phòng Phản Biện' },
  trip: { stat: 'trip', go: 'trip', steps: [[1, 35]], text: () => 'Dắt một lá thư đi trọn Đường Thư' },
  listen: { stat: 'listen', go: 'listen', steps: [[1, 30], [2, 35]], text: (n) => (n === 1 ? 'Hạ một boss ở Đài Nghe Đêm' : `Hạ ${n} boss ở Đài Nghe Đêm`) },
  climb: { stat: 'floor', go: 'climb', steps: [[3, 25], [6, 40]], text: (n) => `Leo ${n} tầng Tháp Đêm` },
  crit: { stat: 'crit', go: 'fight', steps: [[8, 20], [20, 30]], text: (n) => `Ra ${n} đòn chí mạng` },
}
const WEEK: Record<string, Line> = {
  lessons: { stat: 'lesson', go: 'learn', steps: [[5, 80], [10, 140], [15, 200]], text: (n) => `Học xong ${n} màn` },
  wins: { stat: 'newWin', go: 'newfight', steps: [[4, 80], [8, 140], [12, 200]], text: (n) => `Hạ ${n} boss lần đầu` },
  right: { stat: 'right', go: 'fight', steps: [[200, 70], [500, 150], [800, 220]], text: (n) => `Trả lời đúng ${n} câu` },
  oral: { stat: 'good', go: 'viva', steps: [[10, 80], [25, 160]], text: (n) => `Tự chấm mức A hoặc B ${n} câu nói to` },
  hunt: { stat: 'caught', go: 'ambush', steps: [[5, 60], [15, 130]], text: (n) => `Bắt ${n} kẻ thù cũ` },
  exam: { stat: 'exam', go: 'exam', steps: [[1, 100], [2, 120]], text: (n) => (n === 1 ? 'Nộp một đề thi thử' : `Nộp ${n} đề thi thử`) },
  keys: { stat: 'keys', go: 'listen', steps: [[200, 60], [500, 120]], text: (n) => `Gõ đúng ${n} ký tự khi nghe` },
  perfect: { stat: 'perfect', go: 'fight', steps: [[3, 90], [7, 150]], text: (n) => `Thắng ${n} trận đủ 3 sao` },
}
/** Rương ba nấc: làm được ít cũng có thứ để mở, làm hết thì mở rương to nhất. */
export const CHESTS = {
  day: [['Rương Gỗ', 15], ['Rương Bạc', 20], ['Rương Vàng', 25]],
  week: [['Rương Gỗ tuần này', 60], ['Rương Bạc tuần này', 80], ['Rương Vàng tuần này', 110]],
} as const
export interface Chest { key: string; need: number; amount: number; label: string }
export function chests(scope: keyof typeof CHESTS, at: number, total: number): Chest[] {
  const needs = [Math.min(3, total), Math.ceil(total * 0.55), total]
  return CHESTS[scope].map(([label, amount], i) => ({ key: `${scope}:${at}:chest-${i + 1}`, need: needs[i]!, amount, label }))
}

const expand = (scope: string, key: string, l: Line): Quest[] => l.steps.map(([goal, coins], i) => ({ id: `${scope}:${key}-${i + 1}`, stat: l.stat, goal, coins, text: l.text(goal), go: l.go }))

/** Nhiệm vụ của một ngày, theo từng nhánh. Cùng ngày thì máy nào cũng ra cùng danh sách. */
export function dayQuests(day: number, open: ReadonlySet<Go>): Quest[][] {
  const rng = new Rng(day * 7919)
  const extra = rng.shuffle(Object.entries(EXTRA)).filter(([, l]) => open.has(l.go)).slice(0, 3)
  return [...Object.entries(CORE).filter(([, l]) => open.has(l.go)), ...extra].map(([k, l]) => expand(`day:${day}`, k, l))
}
export function weekQuests(week: number, open: ReadonlySet<Go>): Quest[][] {
  const rng = new Rng(week * 104_729)
  const all = Object.entries(WEEK).filter(([, l]) => open.has(l.go))
  const [first, ...rest] = all
  return (first ? [first, ...rng.shuffle(rest).slice(0, 4)] : []).map(([k, l]) => expand(`week:${week}`, k, l))
}

/** Bậc đang làm của một nhánh; xong hết thì là bậc cuối. */
export const current = (steps: readonly Quest[], tally: Tally) => steps.find((q) => (tally[q.stat] ?? 0) < q.goal) ?? steps.at(-1)!
export const isDone = (q: Quest, tally: Tally) => (tally[q.stat] ?? 0) >= q.goal

/** Các khoản thưởng đã đạt: mọi bậc đã xong, cộng những rương đã đủ số bậc. */
export function rewards(lines: readonly Quest[][], tally: Tally, boxes: readonly Chest[]) {
  const done = lines.flat().filter((q) => isDone(q, tally))
  const items = done.map((q) => ({ key: q.id, amount: q.coins, label: q.text }))
  return [...items, ...(lines.length > 0 ? boxes.filter((c) => done.length >= c.need) : [])]
}

export const addTally = (a: Tally, b: Tally): Tally => {
  const out: Tally = { ...a }
  for (const [k, v] of Object.entries(b) as [Stat, number][]) if (v > 0) out[k] = (out[k] ?? 0) + v
  return out
}
