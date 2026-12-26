import type { Look } from '../content/shop'
import Phaser from 'phaser'
import type { Level, PipeItem, World } from '../content/schema'
import type { BattleFx } from '../engine/battle'
import type { PipeRun } from '../engine/pipeline'
import { BG_H, BG_W, GROUND, backdrops, type Backdrop } from './backdrop.art'
import { bake, baked, bakeParticles } from './bake'
import { ArenaLife } from './life'
import { addRgbSplit, type RgbSplit } from './rgbSplit'
import { BossRig, damp, setUnit, type Stage } from './rigs/BossRig'
import { heroParts } from './art'
import { motes } from './motes'
import { ORBIT, orbitAt } from './orbit'
import { boltShellArt, minionArt, sealArt, shieldArt } from './rigs/cast.art'
import { Centipede } from './rigs/Centipede'
import { HUMANS } from './rigs/Human'
import { Leech } from './rigs/Leech'
import { Sphinx } from './rigs/Sphinx'
import { num, type Part, type Pt } from './svg'

const RIGS: Partial<Record<Level['boss']['rig'], RigClass>> = {
  sphinx: Sphinx,
  centipede: Centipede,
  leech: Leech,
  ...HUMANS,
}
type RigClass = { new (stage: Stage): BossRig; readonly art: Record<string, Part> }
/** Lúc dựng boss mới: mở game với ?rig=tên để xem nó trong màn có sẵn. */
const rigName = (level: Level) => ((import.meta.env.DEV && new URLSearchParams(location.search).get('rig')) || level.boss.rig) as Level['boss']['rig']
const rigOf = (level: Level): RigClass => RIGS[rigName(level)] ?? Sphinx
const RED = 0xff4d6d
const GOLD = 0xffc857
/** Màu không khí của từng cảnh, phủ lên boss khi nó lùi về sau. */
const HAZE: Record<World['scene'], number> = { castle: 0x7a68b0, reactor: 0x9a5a40, cavern: 0x9a5080 }

export interface ArenaOptions {
  level: Level
  world: World
  calm: boolean // giảm chuyển động
  shake: boolean
  /** Trang phục của người chơi: bộ lọc màu cho từng phần, và màu tia đòn. */
  look: Look
  /** Báo đúng khoảnh khắc cho âm thanh và rung. */
  cue: (name: string, step?: number) => void
  onReady: () => void
}

type Img = Phaser.GameObjects.Image

export class ArenaScene extends Phaser.Scene {
  private world!: Phaser.GameObjects.Container
  private bgLayers: { img: Img; depth: number; baseX: number; baseY: number }[] = []
  private backdrop!: Backdrop
  private life!: ArenaLife
  /** Bóng tiếp xúc của boss. */
  private under!: Phaser.GameObjects.Image
  private light!: Img
  private boss!: BossRig
  private player!: Phaser.GameObjects.Container
  private playerParts!: Record<'cloak' | 'hood' | 'stamp', Img> & Record<'back' | 'scarf', Img | null>
  /** Đứng cách mép trái bao nhiêu phần: bộ có cánh thì nhích vào cho cánh khỏi bị cắt. */
  private spot = 0.15
  /** Hào quang của bộ đang mặc. */
  private motes: Phaser.GameObjects.Particles.ParticleEmitter | null = null
  private aura!: Img
  private shield!: Img
  private minion: { box: Phaser.GameObjects.Container; wings: [Img, Img]; body: Img; eye: Img; homeX: number; homeY: number } | null = null
  private bolt!: Phaser.GameObjects.Container
  private boltGlow!: Img
  private boltShell!: Img
  /** Ký tự bay quanh đòn, đổi theo kiểu câu. */
  private orbit: Phaser.GameObjects.Text[] = []
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter
  private shards!: Phaser.GameObjects.Particles.ParticleEmitter
  private streaks!: Phaser.GameObjects.Particles.ParticleEmitter
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter
  private veil!: Phaser.GameObjects.Rectangle
  private split: RgbSplit | null = null

  private u = 1 // pixel canvas cho mỗi đơn vị sân khấu
  private w = 380
  private h = 300
  private ground = 266
  private bossX = 228
  private bossScale = 0.6
  private t = 0
  private freeze = 0
  private slow = 0
  private tension = 0
  private charging = false
  private combo = 0
  private look: Pt = [-0.6, 0.2]
  private playerPose = { swing: 0, hurt: 0, kneel: 0 }
  private away = 1
  private stepAside = false
  /** Dòng code và con dấu lúc thắng, giữ giữa khung dù khung đổi cỡ. */
  private finale: { box: Phaser.GameObjects.Container; w: number; h: number } | null = null

  constructor(private readonly o: ArenaOptions) {
    super('arena')
  }

  /** Phần của sân khấu mà các rig được phép dùng. */
  private readonly stage: Stage = {
    scene: this,
    burst: (...args) => this.burst(...args),
    wait: (ms) => this.wait(ms),
    cue: (name, step) => this.cue(name, step),
  }

  create() {
    void this.build()
  }

  private async build() {
    const { level, world, look } = this.o
    bakeParticles(this)
    this.backdrop = backdrops[world.scene]()
    // Độ nét vừa đủ cho màn này: không nướng to hơn thứ sẽ hiện ra.
    const u = Math.min(this.scale.width / 380, this.scale.height / 300)
    const boss = Math.min(2.4, Math.max(1, u * 0.66))
    const small = Math.min(3, Math.max(1.2, u * 0.9))
    const cover = Math.max(this.scale.width / BG_W, this.scale.height / BG_H)
    this.life = new ArenaLife(this, world.scene, this.o.calm)
    const jobs = [
      ...BossRig.parts(rigName(level), rigOf(level).art).map(([k, p]) => bake(this, k, p, boss)),
      // Trọn bộ có màu riêng, bộ lọc màu chỉ phủ lên mảnh mặc định.
      ...Object.entries(heroParts(look.suit)).map(([k, p]) => bake(this, `player:${k}`, p, small, p.own || k === 'back' ? undefined : look[k === 'hood' ? 'cloak' : (k as 'cloak' | 'scarf' | 'stamp')])),
      ...minionArt(world.scene).map(([k, p]) => bake(this, `minion:${world.scene}:${k}`, p, small)),
      bake(this, 'shield', shieldArt, small),
      ...this.life.bake(small),
      bake(this, 'shell', boltShellArt, small),
      bake(this, 'seal', sealArt, Math.min(3, u)),
      ...this.backdrop.layers.map((l, i) =>
        bake(this, `bg:${world.scene}:${i}`, l.part, Math.min(1.4, Math.max(0.6, cover))),
      ),
    ]
    await Promise.all(jobs)
    if (!this.sys?.isActive() || !this.textures?.game?.renderer) return
    this.assemble()
    this.layout()
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this))
    this.o.onReady()
  }

  private assemble() {
    const { world, level } = this.o
    const { layers, light, dust } = this.backdrop
    const back = layers.filter((l) => !l.front)
    for (const [i, l] of back.entries()) this.bgLayers.push({ img: this.add.image(0, 0, `bg:${world.scene}:${i}`).setOrigin(0), depth: l.depth, baseX: 0, baseY: 0 })
    this.sky(0xffffff)
    this.light = this.add.image(0, 0, 'glow').setBlendMode('ADD').setTint(light.color).setAlpha(0.35)

    this.world = this.add.container(0, 0)
    const rig: BossRig = new (rigOf(level))(this.stage)
    this.boss = rig
    this.dust = this.add.particles(0, 0, 'dot', {
      lifespan: { min: 5000, max: 9000 }, frequency: this.o.calm ? 700 : 190, speedX: { min: -7, max: 7 }, speedY: { min: -12, max: -3 },
      scale: { min: 0.03, max: 0.12 }, alpha: { onEmit: () => 0, onUpdate: (_p, _k, t) => Math.sin(t * Math.PI) * 0.65 }, tint: dust, blendMode: 'ADD', advance: 6000,
      emitZone: { type: 'random', source: new Phaser.Geom.Rectangle(0, 0, 380, 300) },
    })

    const p = (k: string, x = 0, y = 0) => {
      const b = baked(this, `player:${k}`)
      return this.add.image(x, y, b.key).setOrigin(b.ox, b.oy).setScale(1 / b.scale).setData('unit', 1 / b.scale)
    }
    this.aura = this.add.image(0, -56, 'glow').setBlendMode('ADD').setTint(this.o.look.bolt).setAlpha(0)
    const have = heroParts(this.o.look.suit)
    if (have.back) this.spot = 0.21
    this.playerParts = { back: have.back ? p('back', 0, -70) : null, scarf: have.scarf ? p('scarf', 0, -86) : null, cloak: p('cloak', 0, -6), stamp: p('stamp', 12, -62), hood: p('hood', 0, -92) }
    const shadow = this.add.ellipse(0, 2, 84, 13, 0x000000, 0.45)
    this.player = this.add.container(0, 0, [shadow, this.aura, this.playerParts.back, this.playerParts.scarf, this.playerParts.cloak, this.playerParts.stamp, this.playerParts.hood].filter((x) => x !== null))
    this.motes = this.o.look.aura && !this.o.calm ? motes(this, this.o.look.aura).startFollow(this.player, 0, 0) : null

    const s = baked(this, 'shield')
    this.shield = this.add.image(0, 0, s.key).setOrigin(s.ox, s.oy).setData('unit', 1 / s.scale).setBlendMode('ADD').setVisible(false)

    const shell = baked(this, 'shell')
    this.boltGlow = this.add.image(0, 0, 'glow').setBlendMode('ADD').setTint(RED)
    this.boltShell = this.add.image(0, 0, shell.key).setOrigin(shell.ox, shell.oy).setData('unit', 1 / shell.scale).setTint(0xffd0d8)
    this.bolt = this.add.container(0, 0, [this.boltGlow, this.add.image(0, 0, 'glow').setBlendMode('ADD').setScale(0.1), this.boltShell]).setVisible(false)

    const burst = { emitting: false, blendMode: 'ADD', gravityY: 260 } as const
    this.sparks = this.add.particles(0, 0, 'dot', { ...burst, speed: { min: 40, max: 230 }, lifespan: { min: 260, max: 620 }, scale: { start: 0.32, end: 0 } })
    this.shards = this.add.particles(0, 0, 'shard', { emitting: false, gravityY: 420, speed: { min: 60, max: 260 }, lifespan: { min: 500, max: 1000 }, scale: { start: 0.55, end: 0.1 }, rotate: { min: 0, max: 360 }, alpha: { start: 1, end: 0 } })
    this.streaks = this.add.particles(0, 0, 'streak', {
      ...burst, gravityY: 0, speed: { min: 160, max: 420 }, lifespan: { min: 140, max: 300 }, scaleX: { start: 0.7, end: 0.1 }, scaleY: 0.6,
      rotate: { onEmit: (q) => (q ? Phaser.Math.RadToDeg(Math.atan2(q.velocityY, q.velocityX)) : 0) },
    })
    this.veil = this.add.rectangle(0, 0, 10, 10, 0x05060f, 0).setOrigin(0)

    const sky = this.add.container(0, 0)
    this.under = this.add.image(0, 0, 'glow').setTint(0x05030c)
    this.world.add([sky, this.under, this.boss.root, this.dust, this.player, ...(this.motes ? [this.motes] : []), this.shield, this.bolt, this.sparks, this.shards, this.streaks])
    this.life.assemble(sky, this.world)
    for (const [i, l] of layers.entries()) if (l.front) this.bgLayers.push({ img: this.add.image(0, 0, `bg:${world.scene}:${i}`).setOrigin(0), depth: l.depth, baseX: 0, baseY: 0 })
    this.children.moveBelow(this.veil, this.world as unknown as Phaser.GameObjects.GameObject)
    this.split = this.o.calm ? null : addRgbSplit(this)
  }

  /** Màn ra mắt trên máy tính: boss đứng lệch trái, nhường bên phải cho bảng giới thiệu. */
  aside(on: boolean) {
    this.stepAside = on
    this.layout()
  }

  private layout() {
    if (!this.world) return
    const { width: W, height: H } = this.scale
    this.u = Math.min(W / 380, H / 300)
    this.w = W / this.u
    this.h = H / this.u
    this.ground = this.h - Math.max(30, this.h * 0.11)
    this.world.setScale(this.u)
    this.veil.setPosition(-60, -60).setSize(W + 120, H + 120)

    const g = this.ground * this.u
    const k = Math.max(W / BG_W, g / GROUND, (H - g) / (BG_H - GROUND)) * 1.04
    for (const l of this.bgLayers) {
      l.img.setScale((BG_W * k) / l.img.width)
      l.baseX = Phaser.Math.Clamp(W * 0.6 - 600 * k, W - BG_W * k, 0)
      l.baseY = g - GROUND * k
    }
    const { light } = this.backdrop
    this.light.setPosition(this.bgLayers[0]!.baseX + light.x * k, this.bgLayers[0]!.baseY + light.y * k).setScale((light.r * k) / 128)

    this.bossX = this.w * (this.stepAside && this.w / this.h > 1.25 ? 0.44 : 0.61)
    this.bossScale = Math.min((this.ground - 26) / 428, (this.w * 0.82) / 480)
    this.player.setPosition(this.w * this.spot, this.ground + 9).setScale(Math.min(0.78, this.h / 400))
    this.dust.setPosition((this.w - 380) / 2, 0)
    this.placeFinale()
  }

  private placeFinale() {
    if (!this.finale) return
    const { box, w, h } = this.finale
    box.setPosition(this.w / 2, this.h * 0.47).setScale(Math.min(1, this.w / w, (this.h / h) * 1.6))
  }

  burst(x: number, y: number, color: number, count: number, texture = 'dot') {
    const n = this.o.calm ? Math.ceil(count / 3) : count
    const e = texture === 'shard' ? this.shards : this.sparks
    e.setParticleTint(color)
    e.explode(n, x, y)
  }

  wait(ms: number) {
    return new Promise<void>((done) => this.time.delayedCall(ms, done))
  }

  cue(name: string, step?: number) {
    this.o.cue(name, step)
  }

  // ── Mỗi khung hình ───────────────────────────────────────────────

  override update(_time: number, delta: number) {
    if (!this.world) return
    const real = Math.min(delta, 50)
    // Dừng hình và quay chậm làm bằng cách bóp thời gian của cả sân khấu.
    this.freeze = Math.max(0, this.freeze - real)
    this.slow = Math.max(0, this.slow - real)
    const speed = this.freeze > 0 ? 0.02 : this.slow > 0 ? 0.35 : 1
    this.tweens.timeScale = speed
    this.time.timeScale = speed
    this.sparks.timeScale = this.shards.timeScale = this.streaks.timeScale = speed
    const dt = (real / 1000) * speed
    this.t += dt

    const { t } = this
    const drift = this.o.calm ? 0 : 1
    const camX = Math.sin(t * 0.21) * 7 * drift + this.boss.pose.strike * -9
    const camY = Math.cos(t * 0.17) * 3 * drift
    for (const l of this.bgLayers) l.img.setPosition(l.baseX + camX * l.depth * this.u * 0.9, l.baseY + camY * l.depth * this.u * 0.5)
    this.light.alpha = 0.3 + Math.sin(t * 1.3) * 0.05 + Math.sin(t * 7.1) * 0.015 + this.tension * 0.1

    this.updateBoss(dt)
    this.updateMinion(t, dt)
    this.updatePlayer(t, dt)
    this.updateBolt(t)
    this.life.update(t, dt, this.w, this.h, this.ground, this.player, this.charging ? this.tension : 0, this.spot > 0.2)
    if (this.split) {
      this.split.amount *= Math.exp(-real / 90)
      this.split.setActive(this.split.amount > 0.0006)
    }
  }

  /** Màu trời của pha nhân lên màu dịu sẵn có của từng lớp. */
  private sky(mood: number) {
    const mix = (a: number, b: number) => [16, 8, 0].reduce((n, k) => n | (Math.round((((a >> k) & 255) * ((b >> k) & 255)) / 255) << k), 0)
    for (const [i, l] of this.bgLayers.entries()) l.img.setTint(mix(this.backdrop.calm[i] ?? 0xffffff, mood))
  }

  private updateBoss(dt: number) {
    const { pose, root } = this.boss
    pose.telegraph = damp(pose.telegraph, this.charging && !this.minion ? this.tension : 0, 6, dt)
    this.away = damp(this.away, pose.away, 4, dt)
    const k = this.bossScale * (1 - this.away * 0.3) * (0.6 + pose.enter * 0.4)
    root.setScale(k).setPosition(this.bossX + this.away * this.w * 0.07, this.ground + 8 - this.away * 20 + (1 - pose.enter) * 90)
    root.alpha = Math.min(1, pose.enter * 1.6)
    this.boss.sink(this.away * 0.85, HAZE[this.o.world.scene])
    // Bóng mềm dưới chân: có nó thì boss đứng trên sàn chứ không dán vào nền.
    this.under.setPosition(root.x, this.ground + 10 - this.away * 20).setScale(k * 1.5, k * 0.24).setAlpha(0.72 * pose.enter * (1 - this.away * 0.35))
    this.boss.update(dt, this.look)
  }

  private updateMinion(t: number, dt: number) {
    const m = this.minion
    if (!m) return
    const flap = Math.sin(t * 13) * 0.42
    m.wings[0].rotation = flap
    m.wings[1].rotation = -flap
    const pull = this.charging ? this.tension : 0
    m.box.x = damp(m.box.x, m.homeX + Math.sin(t * 1.4) * 9 + pull * 14, 8, dt)
    m.box.y = damp(m.box.y, m.homeY + Math.sin(t * 2.7) * 7, 8, dt)
    m.box.rotation = Math.sin(t * 1.4) * 0.08 - pull * 0.16
    setUnit(m.body, 1 + pull * 0.08 + Math.sin(t * 5.4) * 0.02)
    m.eye.x = -3 + this.look[0] * 3
  }

  private updatePlayer(t: number, dt: number) {
    const { back, cloak, hood, scarf, stamp } = this.playerParts
    const { swing, hurt, kneel } = this.playerPose
    const breath = Math.sin(t * 2)
    setUnit(cloak, 1 + breath * 0.012, (1 - breath * 0.012) * (1 - kneel * 0.22))
    hood.setPosition(hurt * -7 + swing * 5, -92 + breath * 1.2 + kneel * 26)
    hood.rotation = hurt * -0.24 + swing * 0.12 + kneel * 0.3
    if (scarf) {
      scarf.setPosition(hood.x, -86 + breath + kneel * 24)
      scarf.rotation = Math.sin(t * 3.1) * 0.12 - swing * 0.35
      setUnit(scarf, 1 + Math.sin(t * 4.3) * 0.06 + swing * 0.3, 1 + Math.sin(t * 6.1) * 0.08)
    }
    if (back) {
      // Cánh, bình khí, vầng sáng: thở chậm hơn người, vung đòn thì xoè ra.
      back.setPosition(hurt * -4 - swing * 3, -70 + breath * 1.8 + kneel * 26)
      back.rotation = Math.sin(t * 1.6) * 0.03 - swing * 0.16 + kneel * 0.12
      setUnit(back, 1 + Math.sin(t * 2.2) * 0.02 + swing * 0.12, 1 + breath * 0.015)
    }
    stamp.setPosition(12 + swing * 14, -62 + breath * 1.6 + kneel * 30)
    stamp.rotation = -0.28 + breath * 0.03 + (swing > 0 ? Math.sin(swing * Math.PI) * -1.3 + swing * 0.7 : 0) + kneel * 0.9
    this.player.x = damp(this.player.x, this.w * this.spot - hurt * 13 + swing * 10, 22, dt)
    const tier = this.combo >= 10 ? 1 : this.combo >= 5 ? 0.6 : this.combo >= 3 ? 0.28 : 0
    this.aura.alpha = damp(this.aura.alpha, tier * (0.55 + Math.sin(t * 6) * 0.08), 5, dt)
    this.aura.setScale(0.75 + tier * 0.4 + Math.sin(t * 5) * 0.03)
    this.aura.setTint(this.combo >= 10 ? GOLD : this.o.look.bolt)
    if (this.combo >= 5 && !this.o.calm && Math.random() < dt * 14) this.burst(this.player.x + (Math.random() - 0.5) * 40, this.player.y - 20 - Math.random() * 60, this.combo >= 10 ? GOLD : this.o.look.bolt, 1)
    if (this.shield.visible) this.shield.rotation = Math.sin(t * 2) * 0.05
  }

  /** Đòn đánh tụ dần ở miệng rồi trườn về phía người chơi theo đúng đồng hồ. */
  private dressBolt() {
    for (const g of this.orbit) g.destroy()
    const o = ORBIT[this.currentKind]
    this.orbit = (o?.glyphs ?? []).map((g) => this.add.text(0, 0, g, { fontFamily: '"JetBrains Mono", monospace', fontSize: '34px', fontStyle: '800', color: o!.color, stroke: '#1a0410', strokeThickness: 7 }).setOrigin(0.5))
    this.bolt.add(this.orbit)
  }

  private updateBolt(t: number) {
    if (!this.charging) return
    const [x, y] = this.source()
    const [px, py] = this.playerHeart()
    const k = this.tension
    const travel = Math.max(0, (k - 0.25) / 0.75) ** 1.7 * 0.62
    this.bolt.setPosition(Phaser.Math.Linear(x, px, travel), Phaser.Math.Linear(y, py, travel) - Math.sin(travel * Math.PI) * 26)
    const size = 0.4 + k * 0.75
    this.boltGlow.setScale(size * (0.36 + Math.sin(t * 17) * 0.02 * (1 + k * 2)))
    this.boltGlow.alpha = 0.6 + k * 0.4
    setUnit(this.boltShell, size * 0.62)
    this.boltShell.rotation = t * (1.5 + k * 7)
    for (const [i, g] of this.orbit.entries()) {
      const p = orbitAt(i, this.orbit.length, t, k)
      g.setPosition(p.x * (30 + k * 34), p.y * (30 + k * 34)).setScale((0.55 + k * 0.45) * (1 + p.z * 0.22)).setAlpha(0.75 + p.z * 0.25)
    }
  }

  private source = (): Pt => (this.minion ? [this.minion.box.x - 14, this.minion.box.y + 4] : this.boss.toStage(this.boss.mouth()))
  private target = (): Pt => (this.minion ? [this.minion.box.x, this.minion.box.y] : this.boss.toStage(this.boss.center()))
  private playerHeart = (): Pt => [this.player.x + 10, this.player.y - 58 * this.player.scaleX]

  // ── Lệnh từ giao diện ────────────────────────────────────────────

  /** 0 là vừa hỏi, 1 là hết giờ. */
  setTension(value: number) {
    this.tension = value
  }

  setCombo(value: number) {
    this.combo = value
  }

  previewOrder(items: PipeItem[] | null) {
    this.boss.pipeline(items)
  }

  async playIntro() {
    const { pose, root } = this.boss
    pose.away = 0
    this.away = 0
    root.setVisible(true)
    this.veil.setAlpha(1).setFillStyle(0x05060f, 0.55)
    this.tweens.add({ targets: this.veil, alpha: 0, duration: 1300 })
    this.cue('rumble')
    this.tweens.add({ targets: pose, enter: 1, duration: 1100, ease: 'Cubic.Out' })
    await this.wait(950)
    this.roar()
  }

  /** Vào thẳng trận (đánh lại sau khi thua), không diễn lại màn ra mắt. */
  skipIntro() {
    this.boss.root.setVisible(true)
    this.boss.pose.enter = 1
  }

  roar() {
    const { pose } = this.boss
    this.cue('roar')
    this.tweens.add({ targets: pose, jaw: 1, duration: 140, yoyo: true, hold: 420, ease: 'Quad.Out' })
    this.tweens.add({ targets: pose, telegraph: 1, duration: 200 })
    this.shakeBy(0.008, 420)
    const [x, y] = this.boss.toStage(this.boss.mouth())
    this.ring(x, y, num(this.o.world.accent[0]), 2.2, 620)
    this.burst(x, y, num(this.o.world.accent[1]), 26)
  }

  private shakeBy(amount: number, ms: number) {
    if (this.o.shake && !this.o.calm) this.cameras.main.shake(ms, amount)
  }

  private ring(x: number, y: number, color: number, size: number, ms: number) {
    const r = this.add.image(x, y, 'ring').setBlendMode('ADD').setTint(color).setScale(0.1)
    this.world.add(r)
    this.tweens.add({ targets: r, scale: size * 0.5, alpha: 0, duration: ms, ease: 'Cubic.Out', onComplete: () => r.destroy() })
  }

  private number(x: number, y: number, text: string, color: string, size: number) {
    const n = this.add.text(x, y, text, { fontFamily: 'JetBrains Mono', fontSize: `${size * 2}px`, fontStyle: '800', color, stroke: '#070A14', strokeThickness: size * 0.36 })
    n.setOrigin(0.5).setScale(0.1).setAngle(Phaser.Math.Between(-9, 9))
    this.world.add(n)
    this.tweens.chain({
      targets: n,
      tweens: [
        { scale: 0.62, duration: 110, ease: 'Quad.Out' },
        { scale: 0.5, duration: 90 },
        { y: y - 34, alpha: 0, duration: 620, delay: 240, ease: 'Quad.In' },
      ],
      onComplete: () => n.destroy(),
    })
  }

  private flash(color: number, alpha: number, ms: number) {
    if (this.o.calm) return
    // Rộng dư nhiều để rung màn hình hay đổi cỡ khung không lộ mép.
    const f = this.add.rectangle(-200, -200, 6000, 6000, color, alpha).setOrigin(0).setBlendMode('ADD')
    this.tweens.add({ targets: f, alpha: 0, duration: ms, onComplete: () => f.destroy() })
  }

  /** Diễn lại điều engine vừa báo. `run` là request chạy qua ống của câu xếp thứ tự. */
  play(fx: BattleFx, run: PipeRun | null) {
    switch (fx.type) {
      case 'banner':
        this.previewOrder(null)
        this.boss.pose.away = fx.stage === 'minions' ? 1 : 0
        if (fx.stage === 'boss') {
          this.dropMinion()
          this.boss.setMood(this.backdrop.moods[fx.index]!)
          this.sky(this.backdrop.moods[fx.index]!)
          this.time.delayedCall(500, () => this.roar())
        }
        break
      case 'ask':
        // Đòn của câu cũ còn đang diễn thì bỏ, đừng để nó giật mất đòn của câu mới.
        this.asked++
        this.tweens.killTweensOf(this.bolt)
        this.setTension(0)
        if (this.boss.pose.away === 1) this.spawnMinion()
        this.previewOrder(null)
        this.dressBolt()
        this.bolt.setVisible(true).setAlpha(1).setScale(1)
        this.boltGlow.setTint(RED)
        this.charging = true
        this.cue('telegraph')
        break
      case 'hit': {
        const answer = fx.answer
        const choice = 'choice' in answer ? answer.choice : null
        void this.strikeBack(fx, choice, run)
        break
      }
      case 'hurt':
        void this.takeHit(run)
        break
      case 'meter-full':
        this.ring(...this.playerHeart(), GOLD, 1.6, 700)
        this.cue('meter')
        break
      case 'overdrive-start':
        this.tweens.add({ targets: this.veil, alpha: 1, duration: 200 })
        this.veil.setFillStyle(0x05060f, 0.62)
        this.ring(...this.playerHeart(), GOLD, 2.6, 900)
        break
      case 'overdrive-key':
        if (fx.hit) this.burst(...this.playerHeart(), GOLD, 5)
        break
      case 'overdrive-end':
        this.tweens.add({ targets: this.veil, alpha: 0, duration: 300 })
        if (fx.success) this.overdriveSlam(fx.damage)
        break
      case 'phase-break':
        this.time.delayedCall(run ? 1500 : 420, () => this.phaseBreak(fx.index))
        break
      case 'trick':
        this.charging = false
        this.bolt.setVisible(false)
        this.roar()
        this.flash(RED, 0.14, 400)
        break
      case 'thrown': {
        const [px, py] = this.playerHeart()
        const [tx, ty] = this.target()
        if (fx.ok) {
          this.tweens.add({ targets: this.playerPose, swing: 1, duration: 80, yoyo: true, hold: 40 })
          this.fly('✉', [px + 20, py - 8], [tx + (Math.random() - 0.5) * 60, ty + (Math.random() - 0.5) * 60], this.o.look.bolt, 260, (x, y) => { this.burst(x, y, this.o.look.bolt, 14); this.ring(x, y, this.o.look.bolt, 0.9, 300); this.cue('hit', fx.index) })
        } else this.burst(px + 30, py - 10, RED, 12)
        break
      }
      case 'trick-end':
        if (fx.damage > 0) this.overdriveSlam(fx.damage)
        break
      case 'counter':
        this.charging = false
        this.bolt.setVisible(false)
        this.roar()
        break
      case 'counter-end':
        if (fx.success) this.overdriveSlam(fx.damage)
        break
      case 'item':
        this.ring(...this.playerHeart(), GOLD, 1.4, 600)
        this.burst(...this.playerHeart(), GOLD, 14)
        this.cue('coin')
        break
      case 'revive':
        this.ring(...this.playerHeart(), RED, 2.8, 900)
        this.burst(...this.playerHeart(), RED, 30)
        this.cue('meter')
        break
      case 'boss-down':
        this.charging = false
        this.bolt.setVisible(false)
        break
      case 'defeat':
        this.charging = false
        this.bolt.setVisible(false)
        this.tweens.add({ targets: this.playerPose, kneel: 1, duration: 700, ease: 'Quad.Out' })
        this.veil.setFillStyle(0x05060f, 0.5)
        this.tweens.add({ targets: this.veil, alpha: 1, duration: 900 })
        this.time.delayedCall(500, () => this.roar())
        break
    }
  }

  private async strikeBack(fx: Extract<BattleFx, { type: 'hit' }>, choice: string | null, run: PipeRun | null) {
    this.charging = false
    const me = this.asked
    if (run) {
      this.bolt.setVisible(false)
      await this.boss.runPipeline(run, this.playerHeart())
      if (me !== this.asked) return
    }
    this.tweens.add({ targets: this.playerPose, swing: 1, duration: 130, ease: 'Back.In', yoyo: true, hold: 60 })
    this.cue('swing')
    const [px, py] = this.playerHeart()
    const [bx, by] = [px + 34, py - 6]

    // Đòn chạm khiên rồi bật ngược về đúng kẻ đã tung ra nó.
    if (!run) {
      await new Promise<void>((done) => this.tweens.add({ targets: this.bolt, x: bx, y: by, duration: 130, ease: 'Quad.In', onComplete: () => done() }))
      this.shield.setPosition(bx - 6, by).setVisible(true).setAlpha(1)
      setUnit(this.shield, 0.5)
      this.tweens.add({ targets: this.shield, alpha: 0, scale: (this.shield.getData('unit') as number) * 0.95, duration: 420, ease: 'Quad.Out', onComplete: () => this.shield.setVisible(false) })
    } else this.bolt.setPosition(bx, by).setVisible(true)
    this.cue('parry')
    this.burst(bx, by, this.o.look.bolt, 12)
    this.boltGlow.setTint(fx.crit ? GOLD : this.o.look.bolt)
    this.boss.showcase(this.currentKind, choice)
    const [tx, ty] = this.target()
    await new Promise<void>((done) => this.tweens.add({ targets: this.bolt, x: tx, y: ty, duration: 170, ease: 'Quad.In', onComplete: () => done() }))
    this.bolt.setVisible(false)
    this.impact(tx, ty, fx.damage, fx.crit, fx.combo)
  }

  /** Kiểu câu đang hỏi, để boss biết phải phô diễn cơ chế nào. */
  currentKind = 'parry'
  private asked = 0

  private impact(x: number, y: number, damage: number, crit: boolean, combo: number) {
    const color = crit ? GOLD : this.o.look.bolt
    this.freeze = 60
    if (crit) {
      this.slow = 210
      this.shakeBy(0.011, 180)
      this.flash(GOLD, 0.16, 200)
    } else this.shakeBy(0.005, 110)
    this.streaks.setParticleTint(color)
    this.streaks.explode(this.o.calm ? 4 : crit ? 22 : 12, x, y)
    this.burst(x, y, color, crit ? 40 : 22)
    this.burst(x, y, num(this.o.world.accent[0]), crit ? 16 : 8, 'shard')
    this.ring(x, y, color, crit ? 1.8 : 1.1, 420)
    this.life.cheer()
    if (damage > 0) this.number(x, y - 26, String(damage), crit ? '#FFC857' : '#D9FFF1', crit ? 34 : 26)
    this.cue(crit ? 'crit' : 'hit', combo)

    if (this.minion) {
      if (damage > 0) this.killMinion()
      else this.dropMinion()
      return
    }
    if (damage === 0) return
    this.boss.flash()
    this.tweens.add({ targets: this.boss.pose, hurt: 1, duration: 70, yoyo: true, hold: 80, ease: 'Quad.Out' })
  }

  private async takeHit(run: PipeRun | null) {
    const me = this.asked
    this.charging = false
    if (run) {
      this.bolt.setVisible(false)
      await this.boss.runPipeline(run, this.playerHeart())
      if (me !== this.asked) return
      const [x, y] = this.source()
      this.bolt.setPosition(x, y).setVisible(true)
    }
    const boss = this.boss.pose
    if (!this.minion) this.tweens.add({ targets: boss, strike: 1, duration: 170, ease: 'Back.In', yoyo: true, hold: 70 })
    const [px, py] = this.playerHeart()
    this.cue('launch')
    await new Promise<void>((done) => this.tweens.add({ targets: this.bolt, x: px, y: py, duration: 210, ease: 'Quad.In', onComplete: () => done() }))
    this.bolt.setVisible(false)
    this.freeze = 70
    this.shakeBy(0.017, 300)
    if (this.split) this.split.amount = 0.016
    this.flash(RED, 0.22, 340)
    this.burst(px, py, RED, 30)
    this.burst(px, py, 0x3cf2b0, 8, 'shard')
    this.ring(px, py, RED, 1.3, 420)
    this.cue('hurt')
    this.life.scare()
    this.tweens.add({ targets: this.playerPose, hurt: 1, duration: 80, yoyo: true, hold: 160, ease: 'Quad.Out' })
    if (this.minion) this.dropMinion()
  }

  private overdriveSlam(damage: number) {
    const [x, y] = this.target()
    const b = baked(this, 'seal')
    const seal = this.add.image(x, y - 130, b.key).setOrigin(b.ox, b.oy).setScale(1.5 / b.scale).setAlpha(0).setBlendMode('ADD')
    this.world.add(seal)
    this.tweens.add({ targets: this.playerPose, swing: 1, duration: 160, yoyo: true, hold: 120 })
    this.tweens.add({
      targets: seal, y, alpha: 1, scale: 0.8 / b.scale, duration: 260, ease: 'Quart.In',
      onComplete: () => {
        this.impact(x, y, damage, true, this.combo)
        this.cue('slam')
        this.tweens.add({ targets: seal, alpha: 0, scale: 1.1 / b.scale, duration: 420, onComplete: () => seal.destroy() })
      },
    })
  }

  private phaseBreak(index: number) {
    this.slow = 500
    this.shakeBy(0.018, 420)
    this.flash(0xffffff, 0.1, 420)
    this.cue('break')
    this.boss.flash(0xffffff, 130)
    const [x, y] = this.boss.toStage(this.boss.center())
    this.ring(x, y, 0xffffff, 3, 800)
    this.burst(x, y, num(this.o.world.accent[1]), 46, 'shard')
    this.boss.breakArmor(index)
    this.tweens.add({ targets: this.boss.pose, hurt: 1, duration: 100, yoyo: true, hold: 260 })
  }

  private spawnMinion() {
    this.dropMinion()
    const s = this.o.world.scene
    const part = (k: string) => {
      const b = baked(this, `minion:${s}:${k}`)
      return this.add.image(0, 0, b.key).setOrigin(b.ox, b.oy).setScale(1 / b.scale).setData('unit', 1 / b.scale)
    }
    const wings: [Img, Img] = [part('wingL'), part('wingR')]
    wings[0].x = -8
    wings[1].x = 8
    const body = part('body')
    const eye = part('eye')
    const homeX = this.w * 0.62
    const homeY = this.ground - Math.min(118, this.h * 0.38)
    const box = this.add.container(homeX + 110, homeY - 90, [this.add.image(0, 0, 'glow').setBlendMode('ADD').setTint(num(this.o.world.accent[0])).setScale(0.8).setAlpha(0.5), ...wings, body, eye])
    box.setScale(0)
    this.world.addAt(box, this.world.getIndex(this.player))
    this.tweens.add({ targets: box, scale: 1.12, duration: 380, ease: 'Back.Out' })
    this.minion = { box, wings, body, eye, homeX, homeY }
  }

  private killMinion() {
    const m = this.minion
    if (!m) return
    this.minion = null
    for (const i of [...m.wings, m.body, m.eye]) i.setTint(0xffe9c8).setTintMode(Phaser.TintModes.MULTIPLY_TWO)
    this.burst(m.box.x, m.box.y, num(this.o.world.accent[0]), 20, 'shard')
    this.tweens.add({ targets: m.box, scale: 1.7, alpha: 0, angle: 40, duration: 260, ease: 'Quad.Out', onComplete: () => m.box.destroy() })
  }

  /** Lính cắn xong thì chuồn. */
  private dropMinion() {
    const m = this.minion
    if (!m) return
    this.minion = null
    this.tweens.add({ targets: m.box, x: this.w + 90, y: m.homeY - 100, alpha: 0, duration: 520, ease: 'Back.In', onComplete: () => m.box.destroy() })
  }

  /** Ký tự gõ đúng bay từ người chơi vào boss. */
  throwChar(char: string, crit: boolean) {
    const [px, py] = this.playerHeart()
    const [tx, ty] = this.boss.toStage(this.boss.center())
    this.tweens.add({ targets: this.playerPose, swing: 1, duration: 70, yoyo: true, hold: 30 })
    this.fly(char, [px + 20, py - 8], [tx + (Math.random() - 0.5) * 70, ty + (Math.random() - 0.5) * 80], crit ? GOLD : this.o.look.bolt, 300, (x, y) => {
      this.burst(x, y, crit ? GOLD : this.o.look.bolt, crit ? 22 : 12)
      this.ring(x, y, crit ? GOLD : this.o.look.bolt, crit ? 1.2 : 0.8, 300)
      this.shakeBy(crit ? 0.006 : 0.003, 80)
      this.boss.flash(0xfff2e0, 60)
      this.tweens.add({ targets: this.boss.pose, hurt: 0.7, duration: 50, yoyo: true, hold: 40 })
      this.cue(crit ? 'crit' : 'hit', this.combo)
      this.life.cheer()
    })
  }

  /** Ký tự gõ sai chạm khiên boss rồi dội ngược về người chơi. */
  returnChar(char: string) {
    const [px, py] = this.playerHeart()
    const [bx, by] = this.boss.toStage(this.boss.mouth())
    this.fly(char, [px + 20, py - 8], [bx - 20, by], 0x9aa5c4, 170, (x, y) => {
      this.burst(x, y, RED, 8)
      this.tweens.add({ targets: this.boss.pose, strike: 1, duration: 110, yoyo: true, hold: 40, ease: 'Back.In' })
      this.fly(char, [x, y], [px, py], RED, 260, (hx, hy) => {
        this.shakeBy(0.012, 220)
        if (this.split) this.split.amount = 0.012
        this.flash(RED, 0.16, 260)
        this.burst(hx, hy, RED, 22)
        this.cue('hurt')
        this.life.scare()
        this.tweens.add({ targets: this.playerPose, hurt: 1, duration: 80, yoyo: true, hold: 120, ease: 'Quad.Out' })
      })
    })
  }

  private fly(char: string, from: Pt, to: Pt, color: number, ms: number, hit: (x: number, y: number) => void) {
    const glow = this.add.image(0, 0, 'glow').setBlendMode('ADD').setTint(color).setScale(0.22)
    const text = this.add.text(0, 0, char, { fontFamily: 'JetBrains Mono', fontSize: '68px', fontStyle: '800', color: '#ffffff', stroke: `#${color.toString(16).padStart(6, '0')}`, strokeThickness: 10 }).setOrigin(0.5).setScale(0.42)
    const box = this.add.container(from[0], from[1], [glow, text])
    this.world.add(box)
    const lift = 30 + Math.random() * 40
    const k = { t: 0 }
    this.tweens.add({
      targets: k, t: 1, duration: this.o.calm ? ms * 0.6 : ms, ease: 'Sine.In',
      onUpdate: () => {
        box.setPosition(Phaser.Math.Linear(from[0], to[0], k.t), Phaser.Math.Linear(from[1], to[1], k.t) - Math.sin(k.t * Math.PI) * lift)
        text.rotation = (k.t - 0.5) * 0.9
        if (Math.random() < 0.6) this.burst(box.x, box.y, color, 1)
      },
      onComplete: () => {
        box.destroy()
        hit(to[0], to[1])
      },
    })
  }

  /** Sang vòng mới: boss vỡ một mảnh, trời đổi màu. */
  nextRound(index: number) {
    this.phaseBreak(index)
    this.boss.setMood(this.backdrop.moods[index + 1]!)
    this.sky(this.backdrop.moods[index + 1]!)
    this.time.delayedCall(700, () => this.roar())
  }

  fall() {
    this.tweens.add({ targets: this.playerPose, kneel: 1, duration: 700, ease: 'Quad.Out' })
    this.time.delayedCall(400, () => this.roar())
  }

  /** Boss vỡ thành ký tự, ký tự xếp lại thành dòng code đúng, rồi con dấu LGTM đập xuống. */
  async playVictory(line: string) {
    this.previewOrder(null)
    this.boss.pose.away = 0
    const [cx, cy] = this.boss.toStage(this.boss.center())
    this.slow = 900
    this.shakeBy(0.02, 700)
    this.flash(0xffffff, 0.18, 700)
    this.ring(cx, cy, 0xffffff, 3.4, 1000)
    this.burst(cx, cy, num(this.o.world.accent[0]), 60, 'shard')
    this.burst(cx, cy, num(this.o.world.accent[1]), 70)
    this.cue('death')
    this.boss.die()
    await this.wait(260)

    const size = Math.min(17, (this.w * 0.9) / (line.length * 0.6))
    const step = size * 0.6
    const left = -((line.length - 1) * step) / 2
    const row = this.h * -0.11
    const box = this.add.container(0, 0)
    this.world.add(box)
    this.finale = { box, w: this.w, h: this.h }
    this.placeFinale()
    const [ox, oy] = [cx - box.x, cy - box.y]
    for (const [i, ch] of [...line].entries()) {
      const g = this.add.text(ox + Phaser.Math.Between(-50, 50), oy + Phaser.Math.Between(-60, 60), ch, {
        fontFamily: 'JetBrains Mono', fontSize: `${size * 3}px`, fontStyle: '700', color: '#D9FFF1',
      }).setOrigin(0.5).setScale(0)
      box.add(g)
      const a = Math.random() * Math.PI * 2
      const r = 50 + Math.random() * 90
      this.tweens.chain({
        targets: g,
        tweens: [
          { x: ox + Math.cos(a) * r, y: oy + Math.sin(a) * r * 0.8, scale: 0.55, angle: Phaser.Math.Between(-200, 200), duration: 620, ease: 'Cubic.Out' },
          { x: left + i * step, y: row, scale: 1 / 3, angle: 0, duration: 620, delay: 160 + i * 9, ease: 'Cubic.InOut' },
        ],
      })
    }
    this.time.delayedCall(1500, () => this.cue('assemble'))
    await this.wait(2050 + line.length * 9)

    const b = baked(this, 'seal')
    const seal = this.add.image(0, this.h * 0.13, b.key).setOrigin(b.ox, b.oy).setScale(3 / b.scale).setAlpha(0)
    box.add(seal)
    this.tweens.add({ targets: this.playerPose, swing: 1, duration: 200, yoyo: true, hold: 200 })
    await new Promise<void>((done) => this.tweens.add({ targets: seal, scale: 0.92 / b.scale, alpha: 1, duration: 240, ease: 'Quart.In', onComplete: () => done() }))
    this.shakeBy(0.02, 260)
    this.cue('stamp')
    this.flash(this.o.look.bolt, 0.16, 260)
    this.ring(this.w / 2, this.h * 0.6, this.o.look.bolt, 2.4, 600)
    for (const dx of [-70, -35, 0, 35, 70]) this.burst(this.w / 2 + dx, this.h * 0.6 + 26, 0xd9fff1, 9)
    await this.wait(900)
  }
}
