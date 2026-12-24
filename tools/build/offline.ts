import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

/**
 * Chơi được khi mất mạng: lúc build, ghi ra sw.js kèm danh sách mọi file của bản này.
 * Service worker tải hết về máy ở nền, rồi luôn lấy từ máy trước.
 */
export function offline(): Plugin {
  return {
    name: 'lgtm-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_o, bundle) {
      const files = ['./', 'manifest.webmanifest', 'icon-64.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', ...Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html')]
      const version = createHash('sha256').update(files.join('\n')).digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE = 'lgtm-${version}'
const FILES = ${JSON.stringify(files)}
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    // File có mã băm trong tên thì bản cũ còn dùng được, khỏi tải lại.
    const queue = [...FILES]
    const one = async (f) => {
      if (await cache.match(f)) return
      const old = f.startsWith('assets/') && (await caches.match(f))
      if (old) return cache.put(f, old)
      const r = await fetch(f, { cache: 'reload' })
      if (!r.ok) throw new Error(f + ' ' + r.status)
      await cache.put(f, r)
    }
    await Promise.all(Array.from({ length: 6 }, async () => { for (let f = queue.shift(); f; f = queue.shift()) await one(f) }))
  })())
})
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('lgtm-') && k !== CACHE) await caches.delete(k)
    await self.clients.claim()
  })())
})
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting() })
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const hit = e.request.mode === 'navigate' ? await cache.match('./') : await cache.match(e.request, { ignoreSearch: true, ignoreVary: true })
    return hit ?? fetch(e.request)
  })())
})
` })
    },
  }
}
