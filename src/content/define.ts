import type { Chapter, Concept, Level, Picture, PropName, World } from './schema'

// Chỉ để gợi ý kiểu khi viết nội dung. Zod không theo vào gói tải về máy người chơi:
// nội dung đã được `npm run content:check` kiểm trước khi build.
export const defineConcepts = (c: Concept[]): Concept[] => c
export const defineLevel = (l: Level): Level => l
export const defineWorld = (w: World): World => w
export const defineChapter = (c: Chapter): Chapter => c

type Prop = Picture['props'][number]
/** Viết tranh cho gọn: pic('pitch', at('minh', 60, 150), at('letter', 100, 90, { to: [230, 90] })). */
export const at = (is: PropName, x: number, y: number, more: Omit<Prop, 'is' | 'x' | 'y'> = {}): Prop => ({ is, x, y, ...more })
export const pic = (place: Picture['place'], ...props: Prop[]): Picture => ({ place, props })
