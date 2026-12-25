import { flushSync } from 'react-dom'

/** Kiểu chuyển cảnh: tab trượt ngang, vào sâu thì phóng to, vào trận thì ống kính mở ra từ chỗ vừa chạm. */
export type Move = 'left' | 'right' | 'in' | 'out' | 'iris' | 'fade'

const tap = { x: 0, y: 0 }
/** Nhớ chỗ vừa chạm, để cảnh mới mở ra từ đó, và gợn sóng dưới ngón tay. */
export function watchTaps(): () => void {
  const onDown = (e: PointerEvent) => {
    tap.x = e.clientX
    tap.y = e.clientY
    const b = (e.target as Element).closest?.<HTMLElement>('button:not(:disabled), label.token, summary')
    if (!b || document.documentElement.classList.contains('calm')) return
    const r = b.getBoundingClientRect()
    b.style.setProperty('--tx', `${e.clientX - r.left}px`)
    b.style.setProperty('--ty', `${e.clientY - r.top}px`)
  }
  window.addEventListener('pointerdown', onDown, { passive: true })
  return () => window.removeEventListener('pointerdown', onDown)
}

/** Đổi cảnh bằng View Transitions: trình duyệt chụp cảnh cũ rồi hoà vào cảnh mới trên GPU. Máy không hỗ trợ thì đổi ngay. */
export function swap(move: Move, change: () => void) {
  const root = document.documentElement
  if (!document.startViewTransition || root.classList.contains('calm') || document.visibilityState !== 'visible') return change()
  root.dataset['move'] = move
  root.style.setProperty('--px', `${tap.x}px`)
  root.style.setProperty('--py', `${tap.y}px`)
  let did = false
  const once = () => { if (!did) { did = true; flushSync(change) } }
  const t = document.startViewTransition(once)
  // Máy nghẽn thì trình duyệt có khi chưa chụp xong cảnh cũ: quá nửa giây là đổi luôn, không để nút bấm mà không có gì xảy ra.
  window.setTimeout(once, 600)
  // Bấm liên tục thì chuyển cảnh trước bị bỏ dở: không phải lỗi.
  t.ready.catch(() => {})
  void t.finished.catch(() => {}).then(() => { delete root.dataset['move'] })
}
