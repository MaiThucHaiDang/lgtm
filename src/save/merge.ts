import { mergeDaily } from '../engine/daily'
import type { Card } from '../engine/srs'
import { mergeLedger } from '../engine/wallet'
import type { LevelRecord, Save } from './index'
import { mergeQuests } from './quests'

const record = <T>(a: Record<string, T>, b: Record<string, T>, pick: (x: T, y: T) => T): Record<string, T> => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = k in out ? pick(out[k]!, v) : v
  return out
}
type Medal = NonNullable<Save['medals']>[string]
const max = (x: number, y: number) => Math.max(x, y)

function level(x: LevelRecord, y: LevelRecord): LevelRecord {
  const [less, more] = x.seconds <= y.seconds ? [x, y] : [y, x]
  return {
    ...less, ...more,
    stars: max(x.stars, y.stars), wins: max(x.wins, y.wins), bestCombo: max(x.bestCombo, y.bestCombo),
    ...(x.learned || y.learned ? { learned: max(x.learned ?? 0, y.learned ?? 0) } : {}),
    ...(x.hard || y.hard ? { hard: true } : {}),
  }
}
const medal = (x: Medal, y: Medal): Medal => {
  // Hai máy cùng được một bậc thì lấy lúc sớm hơn; 0 là không rõ ngày.
  const at = x.tier === y.tier ? Math.min(x.at || y.at, y.at || x.at) : x.tier > y.tier ? x.at : y.at
  return { tier: max(x.tier, y.tier), at, hung: max(x.hung, y.hung) }
}
const own = (c: Card) => c.full ?? c.due
/** Thẻ ôn nhiều lần hơn là thẻ mới hơn. Cùng một lần ôn mà chỉ khác hẹn là do ngày thi kéo lại gần: theo bên có ngày thi đang dùng (`x`). */
const card = (x: Card, y: Card) => (y.seen > x.seen || (y.seen === x.seen && own(y) > own(x)) ? y : x)

/**
 * Gộp bản lưu trên máy với bản trên mạng. Không bao giờ làm mất tiến độ của bên nào, và gộp lại lần nữa thì không đổi gì.
 * Cài đặt âm thanh, rung… là chuyện riêng của từng máy nên giữ của `mine`.
 */
export function mergeSave(mine: Save, cloud: Save): Save {
  const [old, late] = mine.touched >= cloud.touched ? [cloud, mine] : [mine, cloud]
  const pick = <K extends keyof Save>(k: K) => (late[k] === undefined ? old[k] : late[k])
  const dated = late.examDate === undefined ? old : late
  const out: Save = {
    ...old, ...late,
    version: mine.version, device: mine.device, settings: mine.settings, touched: late.touched,
    wallet: mergeLedger(mine.wallet, cloud.wallet),
    gifts: { ...cloud.gifts, ...mine.gifts },
    used: record(mine.used, cloud.used, max),
    levels: record(mine.levels, cloud.levels, level),
    cards: record(dated.cards, (dated === mine ? cloud : mine).cards, card),
    seen: [...new Set([...mine.seen, ...cloud.seen])].sort(),
    owned: [...new Set([...(mine.owned ?? []), ...(cloud.owned ?? [])])].sort(),
    exams: [...new Map([...(mine.exams ?? []), ...(cloud.exams ?? [])].map((e) => [e.at, e])).values()].sort((a, b) => a.at - b.at).slice(-20),
    critique: record(mine.critique ?? {}, cloud.critique ?? {}, max),
    trips: record(mine.trips ?? {}, cloud.trips ?? {}, max),
    tells: record(mine.tells ?? {}, cloud.tells ?? {}, max),
    medals: record(mine.medals ?? {}, cloud.medals ?? {}, medal),
    wanted: record(mine.wanted ?? {}, cloud.wanted ?? {}, (x, y) => (y.at > x.at ? y : x)),
  }
  const daily = mergeDaily(mine.daily, cloud.daily)
  const quests = mergeQuests(mine.quests, cloud.quests)
  if (daily) out.daily = daily
  if (quests) out.quests = quests
  if (mine.basics || cloud.basics) out.basics = true
  const best = max(mine.climb?.best ?? 0, cloud.climb?.best ?? 0)
  if (best) out.climb = { best, day: max(mine.climb?.day ?? 0, cloud.climb?.day ?? 0) }
  for (const k of ['examDate', 'path', 'worn', 'bag', 'relics', 'nick'] as const) {
    const v = pick(k)
    if (v !== undefined) Object.assign(out, { [k]: v })
  }
  return out
}
