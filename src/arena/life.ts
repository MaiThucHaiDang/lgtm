import type Phaser from 'phaser'
import type { World } from '../content/schema'
import { rendered } from './art'
import { bake, baked } from './bake'
import { damp, setUnit } from './rigs/BossRig'

// Sinh vật nhỏ làm đấu trường bớt trống: Tự Tin bay cạnh người chơi, và mấy con bay lượn sau lưng boss.
// Chỉ để vui mắt. Không con nào mang thông tin của trận đấu.

type Img = Phaser.GameObjects.Image
type Kind = 'letter' | 'bug' | 'key' | 'cog' | 'book'
type Mood = 'calm' | 'happy' | 'shock'

/** Loài nào cánh nấy: đồ giấy, đồ quý bay bằng cánh lông vũ, bọ và máy bay bằng cánh màng. */
const WINGS: Record<Kind, 'wing' | 'gauze'> = { letter: 'wing', key: 'wing', book: 'wing', bug: 'gauze', cog: 'gauze' }
const LOCAL: Record<World['scene'], Kind> = { castle: 'key', reactor: 'cog', cavern: 'book' }

interface Critter {
  box: Phaser.GameObjects.Container
  wings: [Img, Img]
  x: number // 0 tới 1, tính trên bề ngang đã nới ra hai bên
  y: number
  speed: number
  phase: number
  jump: number
}

export class ArenaLife {
  private buddy: Phaser.GameObjects.Container | null = null
  private faces = {} as Record<Mood, Img>
  private critters: Critter[] = []
  private mood: Mood = 'calm'
  private moodLeft = 0
  private spin = 0

  constructor(private readonly scene: Phaser.Scene, private readonly place: World['scene'], private readonly calm: boolean) {}

  bake(scale: number) {
    // Tự Tin và sinh vật dựng 3D ở tools/art/props.py. Bảng câu hỏi vẫn dùng bản vẽ trong ui/Friends.tsx.
    const own = LOCAL[this.place]
    const buddy = rendered('life', ['buddy', 'calm', 'happy', 'shock'])
    const small = rendered('life', ['letter', 'bug', own, 'wing', 'gauze'])
    return [
      ...Object.entries(buddy).map(([k, p]) => bake(this.scene, `life:${k}`, p, scale * 0.7)),
      ...Object.entries(small).map(([k, p]) => bake(this.scene, `life:${k}`, p, scale * 0.6)),
    ]
  }

  private image(key: string) {
    const b = baked(this.scene, key)
    return this.scene.add.image(0, 0, b.key).setOrigin(b.ox, b.oy).setScale(1 / b.scale).setData('unit', 1 / b.scale)
  }

  /** `back` chứa sinh vật bay, nằm sau boss. Tự Tin nằm trong `front`, cạnh người chơi. */
  assemble(back: Phaser.GameObjects.Container, front: Phaser.GameObjects.Container) {
    const own = LOCAL[this.place]
    const cast: [Kind, number, number, number][] = [
      // loài, độ cao, tốc độ (âm là bay sang trái), cỡ
      ['letter', 0.2, 0.05, 0.5], [own, 0.36, -0.038, 0.46], ['bug', 0.52, 0.066, 0.38], ['letter', 0.45, -0.052, 0.36], [own, 0.14, 0.03, 0.34],
    ]
    for (const [i, [kind, y, speed, size]] of cast.entries()) {
      const wings: [Img, Img] = [this.image(`life:${WINGS[kind]}`), this.image(`life:${WINGS[kind]}`)]
      wings[0].x = -12
      wings[1].x = 12
      const box = this.scene.add.container(0, 0, [...wings, this.image(`life:${kind}`)]).setScale(size).setAlpha(0.92)
      back.add(box)
      this.critters.push({ box, wings, x: (i * 0.37 + 0.12) % 1, y, speed, phase: i * 1.7, jump: 0 })
    }
    this.faces = { calm: this.image('life:calm'), happy: this.image('life:happy').setVisible(false), shock: this.image('life:shock').setVisible(false) }
    const glow = this.scene.add.image(0, 0, 'glow').setBlendMode('ADD').setTint(0x6fa8ff).setScale(0.42).setAlpha(0.5)
    this.buddy = this.scene.add.container(-60, 0, [glow, this.image('life:buddy'), ...Object.values(this.faces)]).setScale(0.52)
    front.add(this.buddy)
  }

  private feel(mood: Mood, seconds: number) {
    this.moodLeft = seconds
    if (this.mood === mood) return
    this.mood = mood
    for (const [k, f] of Object.entries(this.faces)) f.setVisible(k === mood)
  }

  cheer() {
    this.feel('happy', 1.6)
    if (this.calm) return
    this.spin = 1
    for (const c of this.critters) c.jump = 1
  }

  scare() {
    this.feel('shock', 1.6)
    if (!this.calm) for (const c of this.critters) c.jump = -0.8
  }

  update(t: number, dt: number, w: number, h: number, ground: number, player: { x: number; y: number }, danger: number, winged: boolean) {
    const move = this.calm ? 0 : 1
    for (const c of this.critters) {
      c.x = (c.x + c.speed * dt * move + 1) % 1
      c.jump = damp(c.jump, 0, 2.2, dt)
      const flap = Math.sin(t * 11 + c.phase) * 0.45 * move
      c.wings[0].rotation = flap
      setUnit(c.wings[1], -1, 1)
      c.wings[1].rotation = -flap
      c.box.setPosition(c.x * (w + 100) - 50, ground * c.y + 24 + Math.sin(t * 1.6 + c.phase) * 8 * move - c.jump * 26)
      c.box.rotation = Math.sin(t * 1.1 + c.phase) * 0.12 * move
    }
    if (!this.buddy) return
    this.moodLeft -= dt
    if (this.moodLeft <= 0) this.feel(danger > 0.72 ? 'shock' : 'calm', 0)
    this.spin = Math.max(0, this.spin - dt * 1.7)
    const tremble = danger > 0.72 ? Math.sin(t * 46) * 1.4 * move : 0
    const homeX = Math.max(20, player.x - (winged ? 46 : 24))
    const homeY = player.y - (winged ? Math.min(158, h * 0.5) : Math.min(118, h * 0.36))
    this.buddy.x = damp(this.buddy.x, homeX + Math.sin(t * 1.3) * 5 * move, 5, dt) + tremble
    this.buddy.y = damp(this.buddy.y, homeY + Math.sin(t * 2.3) * 5 * move - Math.sin(this.spin * Math.PI) * 26, 7, dt)
    this.buddy.rotation = this.spin * Math.PI * 2 + Math.sin(t * 1.3) * 0.08 * move
  }
}
