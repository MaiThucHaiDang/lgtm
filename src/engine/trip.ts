import type { Trip } from '../content/trips'
import type { Rng } from './rng'

/** Ba trạm để chọn: trạm đúng tiếp theo và hai trạm còn lại phía sau. Trạm đã qua thì không mời nữa. */
export function choices(trip: Trip, at: number, rng: Rng): number[] {
  const later = trip.stops.map((_, i) => i).filter((i) => i > at)
  return rng.shuffle([at, ...rng.shuffle(later).slice(0, 2)])
}

/** Điểm của một chuyến: xếp đường 5, tìm chỗ kẹt 5. Mỗi lần nhầm trừ dần, không xuống dưới 0. */
export function tripScore(stops: number, slips: number, breaks: number, wrong: number): number {
  const road = Math.max(0, 1 - slips / stops)
  const hunt = breaks === 0 ? 0 : Math.max(0, 1 - wrong / (breaks * 2))
  return Math.round((road * 5 + hunt * 5) * 10) / 10
}

/** Kể lại cả chuyến bằng miệng: nhắc tới bao nhiêu trạm thì được bấy nhiêu phần của 10 điểm. */
export const tellScore = (stops: number, told: number): number => Math.round((told / stops) * 100) / 10
