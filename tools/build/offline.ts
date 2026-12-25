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
      // Đồ của bản 3D nặng gần bằng cả game: ai chọn 3D thì mới tải sẵn.
      const heavy = (f: string) => {
        const x = bundle[f]!
        return x.type === 'asset' ? x.originalFileNames.some((n) => n.includes('src/arena3d/')) : x.moduleIds.some((m) => /\/node_modules\/three\/|\/src\/arena3d\//.test(m))
      }
      const all = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html')
      const extra = all.filter(heavy)
      const files = ['./', 'manifest.webmanifest', 'icon-64.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', ...all.filter((f) => !extra.includes(f))]
      const version = createHash('sha256').update([...files, ...extra].join('\n')).digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE = 'lgtm-${version}'
const FILES = ${JSON.stringify(files)}
const EXTRA = ${JSON.stringify(extra)}
async function store(cache, list) {
  // File có mã băm trong tên thì bản cũ còn dùng được, khỏi tải lại.
  const queue = [...list]
  const one = async (f) => {
    if (await cache.match(f)) return
    const old = f.startsWith('assets/') && (await caches.match(f))
    if (old) return cache.put(f, old)
    const r = await fetch(f, { cache: 'reload' })
    if (!r.ok) throw new Error(f + ' ' + r.status)
    await cache.put(f, r)
  }
  await Promise.all(Array.from({ length: 6 }, async () => { for (let f = queue.shift(); f; f = queue.shift()) await one(f) }))
}
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await store(cache, FILES)
    // Bản cũ đã có đồ 3D thì mang theo sang bản mới luôn.
    const had = []
    for (const f of EXTRA) if (await caches.match(f)) had.push(f)
    if (had.length > 0) await store(cache, EXTRA).catch(() => {})
  })())
})
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('lgtm-') && k !== CACHE) await caches.delete(k)
    await self.clients.claim()
  })())
})
self.addEventListener('message', (e) => {
  if (e.data === 'update') self.skipWaiting()
  if (e.data === '3d') e.waitUntil(caches.open(CACHE).then((c) => store(c, EXTRA)).catch(() => {}))
})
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
