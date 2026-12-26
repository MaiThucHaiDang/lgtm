import { type MouseEvent, useCallback, useLayoutEffect, useRef } from 'react'

const TWICE = 350
const NEAR = 44

/**
 * Chạm đúp: cú thứ hai rơi trúng nút của màn vừa hiện ra ở đúng chỗ cũ thì bỏ qua.
 * Chỉ chặn khi vừa đổi màn giữa hai cú chạm sát nhau, nên bấm nhanh có chủ ý thì không bị vướng.
 */
export function useOneTap(view: string) {
  const last = useRef({ t: -1e9, x: 0, y: 0 })
  const changed = useRef(-1e9)
  const seen = useRef('')
  useLayoutEffect(() => {
    if (seen.current === view) return
    seen.current = view
    changed.current = performance.now()
  }, [view])
  return useCallback((e: MouseEvent) => {
    // Bấm bằng phím thì không có toạ độ, và không có chuyện chạm nhầm.
    if (e.detail === 0) return
    // Giờ ngón tay chạm, không phải giờ xử lý: máy đang khựng thì hai cú chạm xa nhau vẫn bị xử lý sát nhau.
    const now = e.timeStamp
    const p = last.current
    if (now - p.t < TWICE && changed.current >= p.t && Math.hypot(e.clientX - p.x, e.clientY - p.y) < NEAR) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    last.current = { t: now, x: e.clientX, y: e.clientY }
  }, [])
}
