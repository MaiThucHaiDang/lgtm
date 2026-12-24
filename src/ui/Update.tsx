import { useEffect, useState } from 'react'

/** Đăng ký chơi offline. Có bản mới thì đợi người chơi bấm mới đổi, không tự tải lại giữa trận. */
export function Update({ quiet }: { quiet: boolean }) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    let had = !!navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (had) location.reload()
      had = true
    })
    void navigator.serviceWorker.register('./sw.js').then((reg) => {
      const watch = (sw: ServiceWorker | null) => sw?.addEventListener('statechange', () => sw.state === 'installed' && navigator.serviceWorker.controller && setWaiting(sw))
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting)
      watch(reg.installing)
      reg.addEventListener('updatefound', () => watch(reg.installing))
    }).catch((e) => console.warn('không bật được chế độ offline', e))
  }, [])
  if (!waiting || quiet) return null
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- gửi cho service worker, không phải cửa sổ khác
  return <button type="button" className="update" onClick={() => waiting.postMessage('update')}>Có màn mới! Chạm để cập nhật</button>
}
