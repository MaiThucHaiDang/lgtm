import { useEffect, useState } from 'react'
import { APK, native, newerApp } from '../native'

/** Đăng ký chơi offline. Có bản mới thì đợi người chơi bấm mới đổi, không tự tải lại giữa trận. */
export function Update({ quiet }: { quiet: boolean }) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)
  const [app, setApp] = useState(false)
  useEffect(() => { void newerApp().then(setApp) }, [])
  useEffect(() => {
    if (native || !import.meta.env.PROD || !('serviceWorker' in navigator)) return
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
  if (quiet) return null
  // Android tự hỏi cài đè; tiến độ nằm trong app nên cài đè không mất gì.
  if (app) return <a className="update" href={APK} target="_blank" rel="noreferrer" onClick={() => setApp(false)}>Có bản mới! Chạm để tải</a>
  if (!waiting) return null
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- gửi cho service worker, không phải cửa sổ khác
  return <button type="button" className="update" onClick={() => waiting.postMessage('update')}>Có màn mới! Chạm để cập nhật</button>
}
