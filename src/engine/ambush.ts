import type { Level, Question } from '../content/schema'
import type { Rng } from './rng'
import type { Card } from './srs'

export const AMBUSH_ID = 'on-tap'
/** Mỗi pha cần 3 câu đúng: để dư hai câu phòng lúc trả lời sai. */
const SPAN = 5
const PHASES = [['Ký ức cũ trở về', 3], ['Chỗ từng vấp', 3], ['Trộn tất cả', 3]] as const

/** Trận ôn: gom câu của những màn đã học, ưu tiên khái niệm đến hạn và hay sai. Cần ít nhất một màn. */
export function ambushLevel(learned: readonly Level[], cards: Readonly<Record<string, Card>>, now: number, rng: Rng): Level | null {
  if (learned.length === 0) return null
  const weight = (q: Question) => {
    const c = cards[q.needs[0]!]
    return (c ? (now >= c.due ? 3 : 0) + Math.min(c.wrong, 4) * 0.6 - c.box * 0.3 : 1) + rng.next() * 0.8
  }
  const sorted = (qs: Question[]) => qs.map((q) => [weight(q), q] as const).sort((a, b) => b[0] - a[0]).map(([, q]) => q)
  // Mỗi khái niệm một câu: một trận ngắn phải chạm được nhiều chỗ sắp quên nhất, chứ không hỏi đi hỏi lại một chỗ.
  const taken = new Set<string>()
  const spread = (qs: Question[], want: number) => {
    const all = sorted(qs)
    const first: Question[] = []
    for (const q of all) if (first.length < want && !taken.has(q.needs[0]!)) { taken.add(q.needs[0]!); first.push(q) }
    // Học ít màn quá thì lấy thêm câu khác của khái niệm cũ cho đủ trận.
    return [...first, ...all.filter((q) => !first.includes(q)).slice(0, want - first.length)]
  }
  const hard = spread(learned.flatMap((l) => l.phases.flatMap((p) => p.pool)), PHASES.length * SPAN)
  const easy = spread(learned.flatMap((l) => l.minions), 7)
  const base = learned[rng.int(learned.length)]!
  const span = Math.min(SPAN, Math.floor(hard.length / PHASES.length))
  return {
    ...base,
    id: AMBUSH_ID,
    title: 'Phục Kích Đêm',
    isWorldBoss: false,
    boss: {
      ...base.boss,
      intro: 'Nhớ ta không? Ta quay lại xem ngươi còn nhớ bài không đây!',
      sabotage: 'Trận này gom câu từ các màn bạn đã học, ưu tiên chỗ sắp quên.',
      defeat: 'Ngươi… vẫn còn nhớ hết sao?',
    },
    teaches: [],
    minions: easy,
    phases: PHASES.map(([title, hp], i) => ({ hp, gimmick: 'ambush', title, pool: hard.slice(i * span, (i + 1) * span) })),
    victory: 'Ôn đúng lúc sắp quên thì nhớ được lâu nhất.',
  }
}
