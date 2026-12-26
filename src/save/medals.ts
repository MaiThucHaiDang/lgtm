import { FEATS, type Feat } from '../content/feats'
import { rankStars } from '../engine/rank'
import { earnedTotal } from '../engine/wallet'
import { doneBy, stops, type Stop } from '../ui/journey'
import type { Save } from './index'

/** 0: chưa có, 1: đồng, 2: bạc, 3: vàng, 4: pha lê (hạ ở chế độ Khó). */
export type MedalTier = 0 | 1 | 2 | 3 | 4
export const TIER_NAMES = ['', 'Đồng', 'Bạc', 'Vàng', 'Pha Lê'] as const

export interface Medal {
  id: string
  name: string
  /** Bậc đã được, và bậc đang treo. Được mà chưa treo thì nằm trong khay. */
  tier: MedalTier
  hung: MedalTier
  /** Lúc được bậc này; 0 là được từ trước khi có phòng trưng bày. */
  at: number
  /** Tên ảnh trong arena/art/medals. */
  art: string
  ribbon: readonly [string, string]
  level?: string
  label?: string
  feat?: Feat
  /** Đang có bao nhiêu, cho huy chương thành tích. */
  have?: number
}
export interface Cabinet { key: string; no: number; title: string; stop?: Stop; medals: Medal[] }

const has = (s: Save, id: string) => (s.levels[id]?.wins ?? 0) > 0
/** Nhớ chắc: trả lời đúng ở ba lần ôn cách ngày trở lên. */
const FIRM = 3
const COUNT: Record<Feat['id'], (s: Save) => number> = {
  worlds: (s) => stops.filter((w) => !w.english && w.levels.every((l) => has(s, l.id))).length,
  wins: (s) => doneBy(s, has),
  learn: (s) => doneBy(s, (v, id) => !!v.levels[id]?.learned),
  perfect: (s) => doneBy(s, (v, id) => has(v, id) && v.levels[id]!.stars >= 3),
  hard: (s) => doneBy(s, (v, id) => !!v.levels[id]?.hard),
  combo: (s) => Math.max(0, ...Object.values(s.levels).map((l) => l.bestCombo)),
  streak: (s) => s.daily?.best ?? 0,
  memory: (s) => Object.values(s.cards).filter((c) => c.box >= FIRM).length,
  climb: (s) => s.climb?.best ?? 0,
  exam: (s) => Math.max(0, ...(s.exams ?? []).map((e) => e.score)),
  critique: (s) => Object.keys(s.critique ?? {}).length,
  trip: (s) => Object.keys(s.trips ?? {}).length,
  chest: (s) => Object.keys(s.wallet.income).filter((k) => /:chest(-\d)?$/.test(k)).length,
  rank: (s) => rankStars(s.wallet),
  suit: (s) => (s.owned ?? []).filter((id) => id.startsWith('suit-') && id !== 'suit-0').length,
  coins: (s) => earnedTotal(s.wallet),
}

function put(s: Save, m: Omit<Medal, 'hung' | 'at'>): Medal {
  const kept = s.medals?.[m.id]
  // Đã được rồi thì không mất, kể cả khi số đếm tụt lại.
  return { ...m, tier: Math.max(m.tier, kept?.tier ?? 0) as MedalTier, hung: (kept?.hung ?? 0) as MedalTier, at: kept?.at ?? 0 }
}

/** Cả phòng trưng bày: tủ thành tích trước, rồi mỗi màn lớn một tủ. */
export function cabinets(s: Save): Cabinet[] {
  return [
    {
      key: 'feats', no: 0, title: 'Thành tích',
      medals: FEATS.map((feat) => {
        const have = COUNT[feat.id](s)
        return put(s, { id: `feat:${feat.id}`, name: feat.name, tier: feat.goals.filter((g) => have >= g).length as MedalTier, art: `feat-${feat.id}`, ribbon: [feat.color, '#f3f5ff'], feat, have })
      }),
    },
    ...stops.map((stop) => ({
      key: stop.key, no: stop.no, title: stop.title, stop,
      medals: stop.levels.map((l, i) => {
        const r = s.levels[l.id]
        const tier = !r || r.wins === 0 ? 0 : r.hard ? 4 : (Math.min(3, Math.max(1, r.stars)) as MedalTier)
        return put(s, { id: `boss:${l.id}`, name: l.title, tier, art: i === stop.levels.length - 1 ? `${l.rig}-sun` : l.rig, ribbon: [stop.accent[0], stop.accent[1]], level: l.id, label: l.label })
      }),
    })),
  ]
}
export const allMedals = (s: Save) => cabinets(s).flatMap((c) => c.medals)
/** Được rồi mà chưa treo lên, hoặc vừa lên bậc. */
export const waiting = (list: readonly Medal[]) => list.filter((m) => m.tier > m.hung)

/** Những huy chương vừa được sau một thay đổi, và bản lưu đã ghi chúng lại. */
export function award(before: Save, after: Save, now: number): { save: Save; won: Medal[] } {
  const old = new Map(allMedals(before).map((m) => [m.id, m.tier]))
  const won = allMedals(after).filter((m) => m.tier > (old.get(m.id) ?? 0)).map((m) => ({ ...m, at: now }))
  if (won.length === 0) return { save: after, won }
  return { won, save: { ...after, medals: { ...after.medals, ...Object.fromEntries(won.map((m) => [m.id, { tier: m.tier, at: now, hung: m.hung }])) } } }
}
export const hang = (s: Save, list: readonly Medal[]): Save => ({ ...s, medals: { ...s.medals, ...Object.fromEntries(list.map((m) => [m.id, { tier: m.tier, at: m.at, hung: m.tier }])) } })
