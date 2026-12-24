import type { Card } from './srs'

export interface Topic { world: string; level: string; concepts: readonly string[] }
export interface Tally { total: number; strong: number; learning: number; weak: number; fresh: number }

/** Nhớ khá trở lên là đã đúng qua ít nhất ba lần ôn cách ngày. */
const STRONG = 3
export const stateOf = (c: Card | undefined): Exclude<keyof Tally, 'total'> => (!c ? 'fresh' : c.box >= STRONG ? 'strong' : c.box === 1 && c.wrong > 0 ? 'weak' : 'learning')

export function tally(ids: readonly string[], cards: Readonly<Record<string, Card>>): Tally {
  const t: Tally = { total: ids.length, strong: 0, learning: 0, weak: 0, fresh: 0 }
  for (const id of ids) t[stateOf(cards[id])]++
  return t
}

/** Màn nên đánh lại: nhiều khái niệm yếu nhất trước, rồi tới khái niệm đến hạn ôn. Màn chưa đụng tới thì không tính. */
export function worthReplaying(topics: readonly Topic[], cards: Readonly<Record<string, Card>>, now: number, count: number): Topic[] {
  const need = (t: Topic) => t.concepts.reduce((s, id) => {
    const c = cards[id]
    return s + (c ? (stateOf(c) === 'weak' ? 3 : 0) + (c.due <= now ? 1 : 0) : 0)
  }, 0)
  return topics.map((t) => [need(t), t] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).slice(0, count).map(([, t]) => t)
}
