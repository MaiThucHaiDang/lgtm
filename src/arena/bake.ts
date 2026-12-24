import type Phaser from 'phaser'
import { toSvg, type Part } from './svg'

/** Hình SVG hoặc ảnh dựng sẵn được nướng thành texture đúng độ nét cần dùng, một lần cho mỗi khoá. */
export interface Baked {
  key: string
  scale: number
  ox: number
  oy: number
}

const registry = new WeakMap<Phaser.Textures.TextureManager, Map<string, Baked>>()

export function baked(scene: Phaser.Scene, key: string): Baked {
  const found = registry.get(scene.textures)?.get(key)
  if (!found) throw new Error(`chưa nướng hình ${key}`)
  return found
}

async function rasterize(src: string, w: number, h: number, filter = 'none'): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.src = src
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  c.imageSmoothingQuality = 'high'
  c.filter = filter
  c.drawImage(img, 0, 0, w, h)
  return canvas
}

export async function bake(scene: Phaser.Scene, key: string, part: Part, scale: number, filter?: string): Promise<void> {
  let map = registry.get(scene.textures)
  if (!map) registry.set(scene.textures, (map = new Map()))
  if (map.has(key)) return
  const [x, y, w, h] = part.box
  const src = part.src ?? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(toSvg(part.box, part.body, scale))}`
  const canvas = await rasterize(src, Math.ceil(w * scale), Math.ceil(h * scale), filter)
  if (!scene.textures?.game?.renderer) return // màn đã đóng trong lúc nướng
  scene.textures.addCanvas(key, canvas)
  map.set(key, { key, scale, ox: (part.pivot[0] - x) / w, oy: (part.pivot[1] - y) / h })
}

/** Vài texture nhỏ cho hạt, vẽ thẳng bằng canvas. */
export function bakeParticles(scene: Phaser.Scene) {
  const make = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    draw(canvas.getContext('2d')!)
    scene.textures.addCanvas(key, canvas)
  }
  const soft = (c: CanvasRenderingContext2D, r: number, stops: [number, number][]) => {
    const g = c.createRadialGradient(r, r, 0, r, r, r)
    for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`)
    c.fillStyle = g
    c.fillRect(0, 0, r * 2, r * 2)
  }
  make('dot', 32, 32, (c) => soft(c, 16, [[0, 1], [0.25, 0.8], [0.6, 0.18], [1, 0]]))
  make('glow', 256, 256, (c) => soft(c, 128, [[0, 0.9], [0.3, 0.42], [0.65, 0.1], [1, 0]]))
  make('smoke', 96, 96, (c) => soft(c, 48, [[0, 0.5], [0.5, 0.2], [1, 0]]))
  make('streak', 64, 8, (c) => {
    const g = c.createLinearGradient(0, 0, 64, 0)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(1, 'rgba(255,255,255,1)')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(0, 4)
    c.lineTo(60, 0)
    c.lineTo(64, 4)
    c.lineTo(60, 8)
    c.fill()
  })
  make('shard', 24, 24, (c) => {
    c.fillStyle = 'rgba(255,255,255,.85)'
    c.beginPath()
    c.moveTo(2, 20)
    c.lineTo(11, 1)
    c.lineTo(22, 15)
    c.fill()
    c.fillStyle = 'rgba(255,255,255,1)'
    c.beginPath()
    c.moveTo(11, 1)
    c.lineTo(22, 15)
    c.lineTo(11, 13)
    c.fill()
  })
  make('ring', 256, 256, (c) => {
    c.lineWidth = 7
    c.strokeStyle = 'rgba(255,255,255,.95)'
    c.shadowColor = '#fff'
    c.shadowBlur = 16
    c.beginPath()
    c.arc(128, 128, 104, 0, Math.PI * 2)
    c.stroke()
  })
}
