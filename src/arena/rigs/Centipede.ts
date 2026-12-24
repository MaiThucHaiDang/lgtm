import type Phaser from 'phaser'
import type { PipeItem } from '../../content/schema'
import type { PipeRun } from '../../engine/pipeline'
import { rendered } from '../art'
import type { Pt } from '../svg'
import { BossRig, damp, lerp, setUnit, type Stage } from './BossRig'
import { lights } from './centipede.art'

const ORIGIN: Pt = [250, 420]
/** Dáng cuộn, từ đốt sát đầu tới đốt sát đuôi: x, y, góc, cỡ. */
const COIL = [
  [190, 290, 24, 1.1], [266, 334, 8, 1.03], [348, 318, -12, 0.95], [404, 256, -34, 0.86], [424, 182, -46, 0.75], [446, 112, -34, 0.64],
] as const
const HEAD: Pt = [158, 176]
const TAIL = [468, 60, -68, 0.7] as const
const ROW_Y = 352
const CYAN = 0x38d9ff
const MINT = 0x3cf2b0
const RED = 0xff4d6d

interface Segment {
  box: Phaser.GameObjects.Container
  body: Phaser.GameObjects.Image
  core: Phaser.GameObjects.Image
  legs: Phaser.GameObjects.Image[]
  label: Phaser.GameObjects.Text
  heat: number
}

export class Centipede extends BossRig {
  static readonly art = { ...rendered('centipede', ['feeler', 'joint', 'leg', 'tail', 'segment', 'head', 'fang', 'fangLow', 'eye']), ...lights }
  private readonly segments: Segment[]
  private readonly joints: Phaser.GameObjects.Image[]
  private readonly tail: Phaser.GameObjects.Image
  private readonly head: Phaser.GameObjects.Container
  private readonly feelers: Phaser.GameObjects.Image[]
  private readonly skull: Phaser.GameObjects.Image
  private readonly fang: Phaser.GameObjects.Image
  private readonly fangLow: Phaser.GameObjects.Image
  private readonly eye: Phaser.GameObjects.Image
  private readonly pupil: Phaser.GameObjects.Image
  private items: PipeItem[] | null = null
  private running = false
  private row = 0

  constructor(stage: Stage) {
    super(stage, 'centipede', ORIGIN)
    const { scene } = stage
    this.tail = this.image('tail')
    this.joints = COIL.map(() => this.image('joint'))
    // Vẽ từ đuôi lên đầu để đốt gần đè lên đốt xa.
    this.segments = [...COIL.keys()].toReversed().map(() => {
      const box = scene.add.container(0, 0)
      this.root.add(box)
      const legs = [this.image('leg', box, -20, 20), this.image('leg', box, 20, 20)]
      const body = this.image('segment', box)
      const core = this.image('core', box)
      const label = scene.add.text(0, 40, '', { fontFamily: 'JetBrains Mono', fontSize: '17px', fontStyle: '700', color: '#FFE6BF', stroke: '#0A0610', strokeThickness: 5 })
      label.setOrigin(0.5, 0).setAlpha(0)
      box.add(label)
      return { box, body, core, legs, label, heat: 0 }
    }).toReversed()
    this.head = scene.add.container(0, 0)
    this.root.add(this.head)
    this.feelers = [this.image('feeler', this.head, -20, -52), this.image('feeler', this.head, 6, -58)]
    this.fangLow = this.image('fangLow', this.head, -62, 30)
    this.skull = this.image('head', this.head)
    this.fang = this.image('fang', this.head, -68, 14)
    this.eye = this.image('eye', this.head, -12, -8)
    this.pupil = this.image('pupil', this.head, -18, -10)
  }

  mouth = (): Pt => [this.head.x - 90, this.head.y + 20]
  center = (): Pt => [this.head.x - 10, this.head.y]

  protected armor(stage: number) {
    const drop = this.segments[stage === 0 ? 5 : 4]!
    drop.label.setVisible(false)
    return stage === 0 ? [drop.body, drop.core, ...drop.legs, this.tail, this.joints[5]!] : [this.feelers[0]!, this.feelers[1]!]
  }

  override die() {
    super.die()
    for (const s of this.segments) s.label.setVisible(false)
  }

  override pipeline(items: PipeItem[] | null) {
    if (this.running) return
    this.items = items
    for (const [i, s] of this.segments.entries()) {
      const item = items?.[i]
      if (item) s.label.setText(item.tag)
    }
  }

  /** Bắn request chạy dọc các đốt; đốt nào nổ thì nổ ngay trước mắt. */
  override async runPipeline(run: PipeRun, from: Pt) {
    const { scene } = this.stage
    this.running = true
    const orb = scene.add.image(from[0], from[1], 'glow').setBlendMode('ADD').setScale(0.16).setTint(CYAN)
    this.root.parentContainer!.add(orb)
    const moveTo = (p: Pt, ms: number) =>
      new Promise<void>((done) => scene.tweens.add({ targets: orb, x: p[0], y: p[1], duration: ms, ease: 'Sine.InOut', onComplete: () => done(), onStop: () => done() }))
    for (const [i, step] of run.steps.entries()) {
      const s = this.segments[i]!
      const at = this.toStage([s.box.x, s.box.y])
      await moveTo(at, i === 0 ? 300 : 230)
      if (!orb.active) return
      const last = i === run.steps.length - 1
      const color = step.kind === 'throw' ? RED : step.kind === 'skip' ? 0x5b6488 : step.kind === 'answer' ? (run.ok ? MINT : RED) : CYAN
      s.heat = 1
      s.core.setTint(color)
      this.stage.cue(step.kind === 'throw' || (last && !run.ok) ? 'boom' : 'step', i)
      if (step.kind === 'throw') orb.setTint(RED)
      this.stage.burst(at[0], at[1], color, step.kind === 'throw' ? 22 : 6)
      await this.stage.wait(90)
      if (!orb.active) return
    }
    const s = this.segments[Math.max(0, run.steps.length - 1)]!
    const [x, y] = this.toStage([s.box.x, s.box.y - 50])
    const text = scene.add.text(x, y, `${run.status}${run.json ? '' : ' HTML'}`, {
      fontFamily: 'JetBrains Mono', fontSize: '26px', fontStyle: '800', color: run.ok ? '#3CF2B0' : '#FF4D6D', stroke: '#070A14', strokeThickness: 7,
    }).setOrigin(0.5).setScale(0.2)
    this.root.parentContainer!.add(text)
    this.stage.burst(x, y, run.ok ? MINT : RED, 20)
    scene.tweens.add({ targets: text, scale: 1, y: y - 16, duration: 260, ease: 'Back.Out' })
    scene.tweens.add({ targets: text, alpha: 0, delay: 1300, duration: 300, onComplete: () => text.destroy() })
    scene.tweens.add({ targets: orb, alpha: 0, scale: 0.6, duration: 260, onComplete: () => orb.destroy() })
    await this.stage.wait(420)
    this.running = false
    if (!this.items) for (const seg of this.segments) seg.core.setTint(this.mood)
  }

  protected animate(t: number, dt: number, [lx, ly]: Pt) {
    const { telegraph, strike, hurt } = this.pose
    const n = this.items?.length ?? 0
    this.row = damp(this.row, this.items || this.running ? 1 : 0, 7, dt)
    const row = this.row
    const pitch = Math.min(96, 430 / Math.max(n, 1))
    const first = 250 - ((n - 1) * pitch) / 2

    const spots = this.segments.map((s, i) => {
      const [cx, cy, ca, cs] = COIL[i]!
      const wave = Math.sin(t * 2.1 - i * 0.75)
      const inRow = i < n
      const x = lerp(cx + wave * 3 + hurt * (8 - i), inRow ? first + i * pitch : cx, row)
      const y = lerp(cy + wave * 6 - telegraph * (6 - i) * 2, inRow ? ROW_Y + wave * 1.6 : cy + wave * 6, row)
      const scale = lerp(cs, inRow ? Math.min(0.98, pitch / 92) : cs * 0.9, row)
      s.box.setPosition(x - ORIGIN[0], y - ORIGIN[1]).setScale(scale)
      s.box.rotation = lerp((ca * Math.PI) / 180 + wave * 0.05, 0, inRow ? row : 0)
      s.box.alpha = inRow || row < 0.05 ? 1 : 1 - row * 0.55
      s.label.setAlpha(inRow ? row : 0)
      s.heat = Math.max(0, s.heat - dt * 1.1)
      setUnit(s.core, 0.42 + Math.sin(t * 3 - i * 0.9) * 0.05 + telegraph * 0.16 + s.heat * 0.75)
      const stepA = Math.sin(t * 5 - i * 1.1) * 0.16 * (1 - row * 0.7) + strike * 0.3
      s.legs[0]!.rotation = stepA
      s.legs[1]!.rotation = -stepA
      s.legs[1]!.scaleX = -Math.abs(s.legs[1]!.scaleX)
      return { x, y, scale }
    })
    for (const [i, j] of this.joints.entries()) {
      const a = spots[i]!
      const b = spots[i + 1] ?? { x: TAIL[0], y: TAIL[1], scale: TAIL[3] }
      j.setPosition((a.x + b.x) / 2 - ORIGIN[0], (a.y + b.y) / 2 - ORIGIN[1])
      j.rotation = Math.atan2(b.y - a.y, b.x - a.x)
      const gap = Math.hypot(b.x - a.x, b.y - a.y)
      setUnit(j, Math.min(1.7, gap / 62), a.scale * 0.95)
      // Chỗ nối giữa đốt trong hàng và đốt còn cuộn thì ẩn đi.
      if (j.active) j.alpha = i === n - 1 ? 1 - row : 1
    }
    this.tail.setPosition(TAIL[0] - ORIGIN[0] + Math.sin(t * 2.1 - 4.5) * 8, TAIL[1] - ORIGIN[1] + Math.cos(t * 1.7) * 5)
    this.tail.rotation = (TAIL[2] * Math.PI) / 180 + Math.sin(t * 2.4) * 0.16
    if (this.tail.visible) setUnit(this.tail, TAIL[3])

    const hx = HEAD[0] + Math.sin(t * 1.2) * 6 + telegraph * 26 - strike * 74 + hurt * 24
    const hy = HEAD[1] + Math.sin(t * 2.1) * 5 - telegraph * 16 + strike * 40 - row * 22
    this.head.setPosition(damp(this.head.x, hx - ORIGIN[0], strike > 0 || hurt > 0 ? 28 : 12, dt), damp(this.head.y, hy - ORIGIN[1], strike > 0 || hurt > 0 ? 28 : 12, dt))
    this.head.rotation = -ly * 0.06 + telegraph * 0.12 - strike * 0.24 + hurt * 0.16 + Math.sin(t * 1.2) * 0.02
    this.head.setScale(lerp(1.32, 1.12, row) + strike * 0.12)

    const bite = Math.sin(t * 2.6) * 0.06 + telegraph * 0.42 - strike * 0.3
    this.fang.rotation = bite
    this.fangLow.rotation = -bite
    this.feelers[0]!.rotation = Math.sin(t * 1.6) * 0.1 - telegraph * 0.2
    this.feelers[1]!.rotation = 0.5 + Math.sin(t * 1.6 + 1) * 0.1 + telegraph * 0.2
    setUnit(this.eye, 1.1, (t % 4.1 < 0.1 ? 0.12 : 1.1) * (1 - telegraph * 0.25))
    this.pupil.setPosition(-15 + lx * 7, -9 + ly * 3)
    setUnit(this.pupil, 0.9 + telegraph * 0.7)
    setUnit(this.skull, 1)
  }
}
