import type { Level } from '../content/schema'
import type { BattleOptions } from './battle'

export const HARD_COINS = 80
/** Chế độ Khó: 3 tim, bỏ câu dễ, giấu tranh và lời báo trước, chọn đúng câu nào boss cãi câu đó. Gợi ý vẫn còn. */
export function hardLevel(level: Level): Level {
  return {
    ...level,
    phases: level.phases.map((p) => {
      const tough = p.pool.filter((q) => q.difficulty > 1)
      const pool = tough.length >= p.hp + 1 ? tough : p.pool
      return { ...p, pool: pool.map((q) => ({ ...q, intent: undefined, ...('pic' in q ? { pic: undefined } : {}) })) }
    }),
  }
}
export const hardOptions = { hearts: 3, counterEvery: 1, timeScale: 0.9 } satisfies Partial<BattleOptions>
