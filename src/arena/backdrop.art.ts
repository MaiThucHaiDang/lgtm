import type { World } from '../content/schema'
import { rendered } from './art'
import type { Part } from './svg'

// Cảnh nền dựng bằng tools/art/places.py: năm lớp thị sai trong khung 1000 × 900, đường chân đất ở y = 770.
// Lớp cuối là tiền cảnh, đặt trước cả nhân vật.
export const BG_W = 1000
export const BG_H = 900
export const GROUND = 770

export interface Layer {
  part: Part
  /** Trôi theo camera: 0 đứng yên, 1 trôi như mặt đất. */
  depth: number
  front?: boolean
}
export interface Backdrop {
  layers: Layer[]
  dust: number
  light: { x: number; y: number; color: number; r: number }
  /** Màu trời theo từng pha của boss. */
  moods: [number, number, number]
}

const DEPTHS = [0.05, 0.18, 0.42, 0.8, 1.5]
const layers = (place: World['scene']): Layer[] => {
  const parts = rendered('places', DEPTHS.map((_, i) => `${place}-${i}`))
  return Object.values(parts).map((part, i) => ({ part, depth: DEPTHS[i]!, front: i === DEPTHS.length - 1 }))
}

export const backdrops: Record<World['scene'], () => Backdrop> = {
  castle: () => ({ layers: layers('castle'), dust: 0xe9c8ff, light: { x: 610, y: 300, color: 0xc47bff, r: 520 }, moods: [0xffffff, 0xffb0d8, 0xff8a9c] }),
  reactor: () => ({ layers: layers('reactor'), dust: 0xffc98a, light: { x: 600, y: 330, color: 0xff8a2c, r: 520 }, moods: [0xffffff, 0xffb48a, 0xff7a6a] }),
  cavern: () => ({ layers: layers('cavern'), dust: 0x9ffbee, light: { x: 600, y: 380, color: 0xff4f9a, r: 480 }, moods: [0xffffff, 0xffa8c8, 0xff7a90] }),
}
