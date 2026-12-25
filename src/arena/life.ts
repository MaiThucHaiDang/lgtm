import type Phaser from 'phaser'
import type { World } from '../content/schema'
import { bake, baked } from './bake'
import { damp, setUnit } from './rigs/BossRig'
import type { Part } from './svg'

// Sinh vật nhỏ làm đấu trường bớt trống: Tự Tin bay cạnh người chơi, và mấy con bay lượn sau lưng boss.
// Chỉ để vui mắt. Không con nào mang thông tin của trận đấu.

const INK = '#1B2347'
type Img = Phaser.GameObjects.Image
type Kind = 'letter' | 'bug' | 'key' | 'cog' | 'book'

const face = (eyes: string): Part => ({
  box: [-26, -20, 52, 40], pivot: [0, 0],
  body: `<g fill="none" stroke="#9FF1FF" stroke-width="3.6" stroke-linecap="round">${eyes}</g>`,
})
const buddyArt = {
  body: {
    box: [-34, -46, 68, 76], pivot: [0, 0],
    body: `<path d="M0 -24V-34" stroke="#6FA8FF" stroke-width="3"/><circle cy="-37" r="5" fill="#FFC857"/><circle r="26" fill="#6FA8FF" stroke="#CFE0FF" stroke-width="2"/>
      <path d="M-20 -14Q-10 -26 6 -23" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6" fill="none"/><rect x="-20" y="-13" width="40" height="28" rx="13" fill="#0A1230"/>`,
  },
  calm: face('<path d="M-9 -4V0M9 -4V0"/><path d="M-5 7Q0 11 5 7" stroke-width="2.6"/>'),
  happy: face('<path d="M-13 0Q-9 -7 -5 0M5 0Q9 -7 13 0"/><path d="M-6 5Q0 13 6 5Z" fill="#9FF1FF" stroke-width="2"/>'),
  shock: face('<circle cx="-9" cy="-2" r="4"/><circle cx="9" cy="-2" r="4"/><ellipse cy="9" rx="3" ry="3.4" stroke-width="2.4"/>'),
} satisfies Record<string, Part>
type Mood = Exclude<keyof typeof buddyArt, 'body'>

const wing: Part = {
  box: [-34, -26, 38, 36], pivot: [0, 0],
  body: `<path d="M0 0Q-8 -24 -30 -22Q-26 -14 -28 -10Q-22 -6 -23 -1Q-14 4 0 4Z" fill="#EAF6FF" stroke="${INK}" stroke-width="2" stroke-linejoin="round" opacity=".92"/>`,
}
const eyes = (y: number) => `<g fill="${INK}"><circle cx="-6" cy="${y}" r="2.6"/><circle cx="6" cy="${y}" r="2.6"/><path d="M-3 ${y + 5}Q0 ${y + 8} 3 ${y + 5}" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>`
const teeth = Array.from({ length: 8 }, (_, i) => `<rect x="-5" y="-22" width="10" height="10" rx="2" transform="rotate(${i * 45})"/>`).join('')
const bodies: Record<Kind, string> = {
  letter: `<rect x="-21" y="-14" width="42" height="29" rx="4" fill="#FFF6DF" stroke="${INK}" stroke-width="2"/><path d="M-20 -12L0 1L20 -12" fill="#FFD98A" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>${eyes(5)}`,
  bug: `<path d="M-5 -14L-10 -23M5 -14L10 -23" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><ellipse rx="15" ry="16" fill="#FF6B6B" stroke="${INK}" stroke-width="2"/><path d="M-13 -7Q0 -13 13 -7" stroke="${INK}" stroke-width="2" fill="none"/><circle cx="-8" cy="9" r="2.6" fill="#B23A48"/><circle cx="8" cy="9" r="2.6" fill="#B23A48"/>${eyes(-1)}`,
  key: `<path d="M-4 8H4V24H12V18H4" fill="#FFC531" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle r="14" cy="-3" fill="#FFD15C" stroke="${INK}" stroke-width="2"/>${eyes(-5)}`,
  cog: `<g fill="#F08A3C" stroke="${INK}" stroke-width="1.6">${teeth}</g><circle r="16" fill="#F7A45A" stroke="${INK}" stroke-width="2"/>${eyes(-2)}`,
  book: `<path d="M-21 -13Q-10 -18 0 -13Q10 -18 21 -13V13Q10 8 0 13Q-10 8 -21 13Z" fill="#C9A4FF" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M0 -13V13" stroke="${INK}" stroke-width="1.6"/>${eyes(-3)}`,
}
const critterArt = (kind: Kind): Part => ({ box: [-28, -30, 56, 60], pivot: [0, 0], body: bodies[kind] })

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
    return [
      ...Object.entries(buddyArt).map(([k, p]) => bake(this.scene, `buddy:${k}`, p, scale * 0.7)),
      bake(this.scene, 'critter:wing', wing, scale * 0.6),
      ...(['letter', 'bug', LOCAL[this.place]] as const).map((k) => bake(this.scene, `critter:${k}`, critterArt(k), scale * 0.6)),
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
      const wings: [Img, Img] = [this.image('critter:wing'), this.image('critter:wing')]
      wings[0].x = -12
      wings[1].x = 12
      const box = this.scene.add.container(0, 0, [...wings, this.image(`critter:${kind}`)]).setScale(size).setAlpha(0.92)
      back.add(box)
      this.critters.push({ box, wings, x: (i * 0.37 + 0.12) % 1, y, speed, phase: i * 1.7, jump: 0 })
    }
    this.faces = { calm: this.image('buddy:calm'), happy: this.image('buddy:happy').setVisible(false), shock: this.image('buddy:shock').setVisible(false) }
    const glow = this.scene.add.image(0, 0, 'glow').setBlendMode('ADD').setTint(0x6fa8ff).setScale(0.42).setAlpha(0.5)
    this.buddy = this.scene.add.container(-60, 0, [glow, this.image('buddy:body'), ...Object.values(this.faces)]).setScale(0.52)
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
