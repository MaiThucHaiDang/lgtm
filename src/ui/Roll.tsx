import { useEffect, useRef } from 'react'

const nf = new Intl.NumberFormat('vi-VN')
/** Con số lăn tới giá trị mới thay vì nhảy cóc, và nảy nhẹ khi tăng. Viết thẳng vào DOM nên React không phải vẽ lại từng khung hình. */
export function Roll({ value }: { value: number }) {
  const el = useRef<HTMLSpanElement>(null)
  const from = useRef(value)
  useEffect(() => {
    const node = el.current!
    const start = from.current
    from.current = value
    if (start === value || document.documentElement.classList.contains('calm')) { node.textContent = nf.format(value); return }
    const t0 = performance.now()
    const ms = Math.min(900, 300 + Math.abs(value - start) * 2)
    let frame = requestAnimationFrame(function loop(t) {
      const k = Math.min(1, (t - t0) / ms)
      node.textContent = nf.format(Math.round(start + (value - start) * (1 - (1 - k) ** 3)))
      if (k < 1) frame = requestAnimationFrame(loop)
    })
    node.animate([{ scale: 1 }, { scale: value > start ? 1.35 : 0.85 }, { scale: 1 }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' })
    return () => { cancelAnimationFrame(frame); node.textContent = nf.format(value) }
  }, [value])
  return <span ref={el} className="roll">{nf.format(value)}</span>
}
