import type { Level, Question } from '../content/schema'
import type { Rng } from './rng'
import type { Card } from './srs'

export const AMBUSH_ID = 'on-tap'
const PHASES = [['Ký ức cũ trở về', 3], ['Chỗ từng vấp', 3], ['Trộn tất cả', 3]] as const

/** Trận ôn: gom câu của những màn đã học, ưu tiên khái niệm đến hạn và hay sai. Cần ít nhất một màn. */
export function ambushLevel(learned: readonly Level[], cards: Readonly<Record<string, Card>>, now: number, rng: Rng): Level | null {
  if (learned.length === 0) return null
  const weight = (q: Question) => {
    const c = cards[q.needs[0]!]
    return (c ? (now >= c.due ? 3 : 0) + Math.min(c.wrong, 4) * 0.6 - c.box * 0.3 : 1) + rng.next() * 2
  }
  const sorted = (qs: Question[]) => qs.map((q) => [weight(q), q] as const).sort((a, b) => b[0] - a[0]).map(([, q]) => q)
  const easy = sorted(learned.flatMap((l) => l.minions))
  const hard = sorted(learned.flatMap((l) => l.phases.flatMap((p) => p.pool)))
  const base = learned[rng.int(learned.length)]!
  const span = Math.min(7, Math.floor(hard.length / PHASES.length))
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
    minions: easy.slice(0, 8),
    phases: PHASES.map(([title, hp], i) => ({ hp, gimmick: 'ambush', title, pool: hard.slice(i * span, (i + 1) * span) })),
    victory: 'Ôn đúng lúc sắp quên thì nhớ được lâu nhất.',
  }
}
