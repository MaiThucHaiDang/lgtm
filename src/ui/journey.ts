import { catalog, worlds, type LevelEntry } from '../content'
import { ENGLISH, listenLevels } from '../content/english'
import type { World } from '../content/schema'
import type { Save } from '../save'

export const sorted = catalog.toSorted((a, b) => a.id.localeCompare(b.id))
const START_PATH = sorted.map((l) => l.id)
/** Sắp vấn đáp thì học phần server trước: đó là chỗ thầy hỏi nhiều nhất. Ba màn đầu là ba màn dễ hình dung nhất. */
const FIRST = ['13-05', '09-02', '11-02']
const EXAM_WORLDS = ['w13', 'w09', 'w11', 'w14', 'w15', 'w16', 'w12', 'w10', 'w08']
const rank = (id: string) => { const i = EXAM_WORLDS.indexOf(`w${id.slice(0, 2)}`); return i < 0 ? EXAM_WORLDS.length : i }
const EXAM_PATH = [...FIRST, ...START_PATH.filter((id) => !FIRST.includes(id)).toSorted((a, b) => rank(a) - rank(b) || a.localeCompare(b))]

export const pathOf = (s: Save) => (s.path === 'exam' ? EXAM_PATH : START_PATH)
export const isLearned = (s: Save, id: string) => !!(s.levels[id]?.learned || s.levels[id]?.wins)
/** Màn nên học tiếp: màn đang học dở trước, rồi tới màn chưa học đầu tiên theo lộ trình. */
export const nextLevel = (s: Save): LevelEntry | undefined => {
  const id = pathOf(s).find((x) => !isLearned(s, x) && s.levels[x]?.chapter) ?? pathOf(s).find((x) => !isLearned(s, x))
  return catalog.find((l) => l.id === id)
}
export const knownLevels = (s: Save) => catalog.filter((l) => isLearned(s, l.id))

/** Một trang trên bản đồ: 17 thế giới, và Đài Nghe Đêm là trang cuối. */
export interface Stop { key: string; no: number; title: string; subtitle: string; accent: World['accent']; scene: World['scene']; levels: { id: string; label: string; title: string; rig: LevelEntry['rig'] }[]; english?: boolean }
export const stops: readonly Stop[] = [
  ...worlds.map((w, i): Stop => ({
    key: w.id, no: i + 1, title: w.title, subtitle: w.topic, accent: w.accent, scene: w.scene,
    levels: sorted.filter((l) => l.world === w.id).map((l) => ({ id: l.id, label: `${Number(l.id.slice(0, 2))}.${Number(l.id.slice(3))}`, title: l.title, rig: l.rig })),
  })),
  {
    key: 'en', no: worlds.length + 1, title: ENGLISH.title, subtitle: ENGLISH.subtitle, accent: ENGLISH.accent, scene: ENGLISH.scene, english: true,
    levels: listenLevels.map((l, i) => ({ id: l.id, label: `${worlds.length + 1}.${i + 1}`, title: l.title, rig: l.rig })),
  },
]
/** Ba bối cảnh dùng chung cho 18 trang: xoay sắc độ về màu của từng màn lớn, để mỗi trang có không khí riêng. */
const BASE = { cavern: 325, castle: 268, reactor: 24 } as const
export const hueOf = (s: Stop) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(s.accent[0].slice(i, i + 2), 16)) as [number, number, number]
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b) || 1
  const h = 60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d)
  return Math.round(h - BASE[s.scene])
}
export const stopOf = (level: string) => stops.findIndex((s) => s.levels.some((l) => l.id === level))
const levelIds = stops.flatMap((s) => s.levels.map((l) => l.id))
/** Đếm số màn, kể cả màn nghe, thoả một điều kiện. */
export const doneBy = (s: Save, ok: (s: Save, id: string) => boolean) => levelIds.filter((id) => ok(s, id)).length
export const doneIn = (s: Save, stop: Stop) => stop.levels.filter((l) => isLearned(s, l.id)).length
/** Ba màn lớn hiện ở trang chính: bắt đầu từ màn lớn đầu tiên chưa xong. Người mới thấy đúng 1, 2, 3. */
export const frontThree = (s: Save): readonly Stop[] => {
  const i = stops.findIndex((x) => doneIn(s, x) < x.levels.length)
  const from = Math.min(i < 0 ? 0 : i, stops.length - 3)
  return stops.slice(from, from + 3)
}
export const accentStyle = (a: World['accent'], more?: React.CSSProperties) => ({ '--a1': a[0], '--a2': a[1], ...more }) as React.CSSProperties
