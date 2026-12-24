import { useCallback, useEffect, useRef, useState } from 'react'
import type { Level } from '../content/schema'
import { createBattle, step, type BattleEvent, type BattleFx, type BattleOptions, type BattleState, type Step } from '../engine/battle'

/**
 * Nối engine với màn hình. Đồng hồ chạy theo từng khung hình nhưng React chỉ vẽ lại khi có chuyện
 * thật sự xảy ra; các thanh thời gian tự đọc `live` để chạy mượt.
 */
export function useBattle(level: Level, options: BattleOptions, paused: boolean, onFx: (fx: BattleFx, s: BattleState) => void) {
  const [first] = useState(() => createBattle(level, options))
  const [state, setState] = useState<BattleState>(first.state)
  const live = useRef<BattleState>(first.state)
  /** Tin mở màn, chờ tới khi trận thật sự chạy mới phát. */
  const opening = useRef<Step | null>(first)
  const listener = useRef(onFx)
  useEffect(() => {
    listener.current = onFx
  })

  const send = useCallback((e: BattleEvent) => {
    const before = live.current
    const { state: next, fx } = step(before, e)
    live.current = next
    if (e.type !== 'tick' || fx.length > 0 || next.status !== before.status) setState(next)
    for (const f of fx) listener.current(f, next)
  }, [])

  /** Đổi sang trận khác khi còn ở màn ra mắt, ví dụ từ đánh thật sang học. */
  const restart = useCallback((lv: Level, o: BattleOptions) => {
    const s = createBattle(lv, o)
    opening.current = s
    live.current = s.state
    setState(s.state)
  }, [])

  useEffect(() => {
    if (paused) return
    const open = opening.current
    if (open) {
      opening.current = null
      for (const f of open.fx) listener.current(f, open.state)
    }
    let last = performance.now()
    let frame = requestAnimationFrame(function loop(now) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
      last = now
      send({ type: 'tick', dt })
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [paused, send])

  return { state, live, send, restart }
}
