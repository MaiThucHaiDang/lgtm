import { useEffect, useRef, useState } from 'react'

/**
 * Dải cuộn ngang dùng được bằng chuột: lăn thì chạy sang bên, giữ chuột thì kéo, bấm mũi tên thì qua một khúc.
 * Ngón tay thì trình duyệt tự lo.
 */
export function useSideways<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [ends, setEnds] = useState({ left: true, right: false })
  const goal = useRef<number | null>(null)

  useEffect(() => {
    const el = ref.current!
    const max = () => el.scrollWidth - el.clientWidth
    const look = () => {
      const next = { left: el.scrollLeft <= 2, right: el.scrollLeft >= max() - 2 }
      setEnds((old) => (old.left === next.left && old.right === next.right ? old : next))
    }
    let used = 0
    const onWheel = (e: WheelEvent) => {
      // Bàn di chuột quẹt ngang thì trình duyệt đã tự cuộn đúng; giữ Ctrl là phóng to trang.
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || max() <= 0) return
      const from = goal.current ?? el.scrollLeft
      const to = Math.max(0, Math.min(max(), from + e.deltaY * (e.deltaMode === 1 ? 40 : 1) * 1.6))
      if (to === from) {
        // Tới cuối phố rồi thì trả con lăn lại cho trang, nhưng đợi ngừng tay một nhịp để trang không giật.
        if (e.timeStamp - used < 350) { used = e.timeStamp; e.preventDefault() }
        return
      }
      e.preventDefault()
      used = e.timeStamp
      goal.current = to
      el.scrollTo({ left: to, behavior: 'smooth' })
    }
    const onEnd = () => { goal.current = null }

    let grab: { x: number; left: number; moved: boolean } | null = null
    const onDown = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.button === 0) grab = { x: e.clientX, left: el.scrollLeft, moved: false } }
    const onMove = (e: PointerEvent) => {
      if (!grab) return
      const by = e.clientX - grab.x
      if (!grab.moved && Math.abs(by) < 6) return
      if (!grab.moved) { grab.moved = true; goal.current = null; el.dataset['held'] = '' }
      el.scrollTo({ left: grab.left - by, behavior: 'instant' })
    }
    const onUp = () => {
      if (grab?.moved) {
        delete el.dataset['held']
        // Kéo xong nhả chuột thì trình duyệt vẫn gửi một cú bấm: chặn, kẻo vào nhầm toà nhà.
        const stop = (e: Event) => { e.stopPropagation(); e.preventDefault() }
        window.addEventListener('click', stop, { capture: true, once: true })
        window.setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0)
      }
      grab = null
    }
    look()
    const size = new ResizeObserver(look)
    size.observe(el)
    el.addEventListener('scroll', look, { passive: true })
    el.addEventListener('scrollend', onEnd)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      size.disconnect()
      el.removeEventListener('scroll', look)
      el.removeEventListener('scrollend', onEnd)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [])
  const step = (way: 1 | -1) => ref.current!.scrollBy({ left: way * ref.current!.clientWidth * 0.7, behavior: 'smooth' })
  return { ref, ends, step }
}
