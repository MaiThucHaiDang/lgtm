import type Phaser from 'phaser'
import type { Aura } from '../content/shop'

const GLYPHS = ['{ }', '/*', '\\d', '=>', '[^]', '$', '?:', ';']

/** Hình của từng loại hạt, vẽ một lần rồi dùng chung. */
function texture(scene: Phaser.Scene, kind: Aura['kind']): { key: string; frame?: string[] } {
  if (kind === 'embers') return { key: 'dot' }
  const key = `mote:${kind}`
  const n = kind === 'glyphs' ? GLYPHS.length : 1
  const frame = kind === 'glyphs' ? GLYPHS.map((_, i) => `${i}`) : undefined
  if (scene.textures.exists(key)) return { key, ...(frame ? { frame } : {}) }
  const S = 48
  const canvas = document.createElement('canvas')
  canvas.width = S * n
  canvas.height = S
  const c = canvas.getContext('2d')!
  c.fillStyle = c.strokeStyle = '#fff'
  if (kind === 'glyphs') {
    c.font = "800 24px 'JetBrains Mono', monospace"
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    GLYPHS.forEach((g, i) => c.fillText(g, S * i + S / 2, S / 2))
  } else if (kind === 'stars') {
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 4 : 22
      c.lineTo(24 + Math.cos((i * Math.PI) / 4) * r, 24 + Math.sin((i * Math.PI) / 4) * r)
    }
    c.fill()
  } else if (kind === 'petals') {
    c.beginPath()
    c.moveTo(24, 4)
    c.bezierCurveTo(42, 14, 38, 36, 24, 44)
    c.bezierCurveTo(12, 36, 8, 16, 24, 4)
    c.fill()
  } else {
    c.lineWidth = 3
    c.globalAlpha = 0.9
    c.beginPath()
    c.arc(24, 24, 19, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.arc(17, 16, 4, 0, Math.PI * 2)
    c.fill()
  }
  const t = scene.textures.addCanvas(key, canvas)!
  frame?.forEach((f, i) => t.add(f, 0, S * i, 0, S, S))
  return { key, ...(frame ? { frame } : {}) }
}

const FLOW: Record<Aura['kind'], Phaser.Types.GameObjects.Particles.ParticleEmitterConfig> = {
  embers: { speedY: { min: -46, max: -16 }, speedX: { min: -10, max: 10 }, lifespan: { min: 700, max: 1500 }, scale: { start: 0.2, end: 0 }, blendMode: 'ADD' },
  glyphs: { speedY: { min: -26, max: -10 }, speedX: { min: -8, max: 8 }, lifespan: { min: 1400, max: 2400 }, scale: { min: 0.22, max: 0.36 }, rotate: { min: -20, max: 20 }, blendMode: 'ADD' },
  stars: { speedY: { min: -18, max: -4 }, speedX: { min: -8, max: 8 }, lifespan: { min: 900, max: 1700 }, scale: { min: 0.1, max: 0.3 }, rotate: { start: 0, end: 90 }, blendMode: 'ADD' },
  petals: { speedY: { min: 12, max: 32 }, speedX: { min: -26, max: -6 }, lifespan: { min: 1400, max: 2300 }, scale: { min: 0.12, max: 0.22 }, rotate: { start: 0, end: 300 } },
  bubbles: { speedY: { min: -32, max: -12 }, speedX: { min: -7, max: 7 }, lifespan: { min: 1300, max: 2300 }, scale: { min: 0.08, max: 0.24 } },
}

/** Hào quang quanh người: nguồn phát đi theo nhân vật nhưng hạt đã bay thì trôi tự do, nên lúc vung đòn có vệt kéo lại. */
export function motes(scene: Phaser.Scene, aura: Aura): Phaser.GameObjects.Particles.ParticleEmitter {
  const { key, frame } = texture(scene, aura.kind)
  const top = aura.kind === 'petals' ? -150 : -110
  return scene.add.particles(0, 0, key, {
    ...FLOW[aura.kind], ...(frame ? { frame } : {}), tint: [...aura.colors], frequency: 1000 / aura.rate,
    alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.85 },
    emitZone: { type: 'random', source: { getRandomPoint: (v: Phaser.Types.Math.Vector2Like) => { const a = Math.random() * Math.PI * 2; const r = Math.sqrt(Math.random()); v.x = Math.cos(a) * 46 * r; v.y = top / 2 + Math.sin(a) * 58 * r } } as Phaser.Types.GameObjects.Particles.RandomZoneSource },
  })
}
