import { useEffect, useRef } from 'react'

/** Đang có thứ cần giữ lại (bảng nổi, bài làm dở) thì nút Back và phím Esc gọi `on` thay vì rời trang. */
export function useBack(on: (() => void) | null) {
  const call = useRef(on)
  useEffect(() => { call.current = on })
  const active = on !== null
  useEffect(() => {
    if (!active) return
    const back = (e: Event) => { e.preventDefault(); call.current?.() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); call.current?.() } }
    window.addEventListener('lgtm-back', back)
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener('lgtm-back', back); window.removeEventListener('keydown', key) }
  }, [active])
}
