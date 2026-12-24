import { useEffect, useRef } from 'react'

/** Thanh chạy theo một con số đọc trực tiếp mỗi khung hình, không bắt React vẽ lại. */
export function Meter({ read, className = '' }: { read: () => number; className?: string }) {
  const bar = useRef<HTMLElement>(null)
  const latest = useRef(read)
  useEffect(() => {
    latest.current = read
  })
  useEffect(() => {
    let frame = requestAnimationFrame(function loop() {
      const v = Math.max(0, Math.min(1, latest.current()))
      const el = bar.current
      if (el) {
        el.style.transform = `scaleX(${v})`
        el.parentElement!.classList.toggle('meter-low', v < 0.3)
      }
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [])
  return <span className={`meter ${className}`} aria-hidden><i ref={bar} /></span>
}
