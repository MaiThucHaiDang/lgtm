import type Phaser from 'phaser'
import { rendered } from '../art'
import type { Pt } from '../svg'
import { BossRig, damp, lerp, setUnit, type Stage } from './BossRig'
import { pupil } from './leech.art'

const ORIGIN: Pt = [300, 430]
const BANDS = 8
const HEAD: Pt = [-62, -258]
const EYES = [[-80, -74, 0.9], [80, -74, 0.9], [-103, -30, 0.6], [103, -30, 0.6]] as const
const FEELERS = [[-42, -92, -0.5], [0, -106, -0.08], [40, -94, 0.36], [70, -64, 0.78]] as const

export class Leech extends BossRig {
  static readonly art = { ...rendered('leech', ['feeler', 'band', 'throat', 'teethOut', 'teethIn', 'lip', 'eye', 'capsule']), pupil }
  private readonly bands: Phaser.GameObjects.Image[]
  private readonly head: Phaser.GameObjects.Container
  private readonly throat: Phaser.GameObjects.Image
  private readonly teethIn: Phaser.GameObjects.Image
  private readonly teethOut: Phaser.GameObjects.Image
  private readonly lip: Phaser.GameObjects.Image
  private readonly eyes: { eye: Phaser.GameObjects.Image; pupil: Phaser.GameObjects.Image }[]
  private readonly feelers: Phaser.GameObjects.Image[]
  private readonly capsule: Phaser.GameObjects.Image
  private trapped = 0
  private spin = 0
  private tipX = HEAD[0]
  private tipY = HEAD[1]

  constructor(stage: Stage) {
    super(stage, 'leech', ORIGIN)
    this.bands = Array.from({ length: BANDS }, () => this.image('band'))
    this.head = stage.scene.add.container(HEAD[0], HEAD[1])
    this.root.add(this.head)
    this.feelers = FEELERS.map(([x, y]) => this.image('feeler', this.head, x, y))
    this.throat = this.image('throat', this.head)
    this.teethIn = this.image('teethIn', this.head)
    this.teethOut = this.image('teethOut', this.head)
    this.lip = this.image('lip', this.head)
    this.eyes = EYES.map(([x, y]) => ({ eye: this.image('eye', this.head, x, y), pupil: this.image('pupil', this.head, x, y) }))
    this.capsule = this.image('capsule', this.root, HEAD[0], HEAD[1] + 8).setVisible(false)
  }

  mouth = (): Pt => [this.tipX, this.tipY]
  center = this.mouth

  protected armor(stage: number) {
    return stage === 0 ? [this.teethOut, this.feelers[0]!, this.feelers[3]!] : [this.teethIn, this.eyes[2]!.eye, this.eyes[2]!.pupil, this.feelers[1]!]
  }

  /** Câu rèn hay đoán đúng nhờ $1: lồng kính sập xuống, đỉa quẫy bên trong rồi lồng vỡ. */
  override showcase(kind: string) {
    if (kind !== 'forge') return
    const { scene } = this.stage
    this.capsule.setVisible(true).setAlpha(0)
    this.trapped = 1
    setUnit(this.capsule, 1.5)
    const u = this.capsule.getData('unit') as number
    scene.tweens.add({ targets: this.capsule, scaleX: u, scaleY: u, alpha: 1, duration: 220, ease: 'Back.Out' })
    scene.time.delayedCall(1300, () => {
      const [x, y] = this.toStage([this.capsule.x, this.capsule.y])
      this.stage.burst(x, y, 0x4fe3d0, 30, 'shard')
      this.capsule.setVisible(false)
      this.trapped = 0
    })
  }

  protected animate(t: number, dt: number, [lx, ly]: Pt) {
    const { telegraph, strike, hurt } = this.pose
    const calm = 1 - this.trapped * 0.75
    const swayX = Math.sin(t * 0.9) * 13 * calm + lx * 10
    const swayY = Math.sin(t * 1.7) * 7 * calm
    // Lùi lại lấy đà rồi mới bổ tới.
    const targetX = HEAD[0] + swayX + telegraph * 26 - strike * 118 + hurt * 34
    const targetY = HEAD[1] + swayY - telegraph * 16 + strike * 56 - hurt * 10
    const rate = strike > 0 || hurt > 0 ? 30 : 9
    this.tipX = damp(this.tipX, targetX, rate, dt)
    this.tipY = damp(this.tipY, targetY, rate, dt)
    this.head.setPosition(this.tipX, this.tipY)
    this.head.rotation = Math.sin(t * 0.9 + 0.5) * 0.05 + hurt * 0.14
    this.head.setScale(1 + strike * 0.16 + telegraph * 0.04)

    // Thân: các khoanh chạy dọc một đường cong từ khe đá lên gáy.
    const bend: Pt = [46 + Math.sin(t * 1.1) * 12, -190]
    for (const [i, band] of this.bands.entries()) {
      const k = i / (BANDS - 0.4)
      const q = 1 - k
      band.x = q * q * 30 + 2 * q * k * bend[0] + k * k * (this.tipX + 26)
      band.y = q * q * 26 + 2 * q * k * bend[1] + k * k * (this.tipY + 34)
      const dx = lerp(bend[0] - 30, this.tipX + 26 - bend[0], k)
      const dy = lerp(bend[1] - 26, this.tipY + 34 - bend[1], k)
      band.rotation = Math.atan2(dy, dx) + Math.PI / 2
      // Cục máu dữ liệu chạy dọc thân.
      const gulp = Math.max(0, Math.sin(t * 2.4 - i * 0.8)) * 0.07
      setUnit(band, 1.16 - k * 0.26 + gulp, 1.04 - k * 0.12)
    }

    this.spin += dt * (0.35 + telegraph * 4.5 + strike * 5)
    this.teethOut.rotation = this.spin
    this.teethIn.rotation = -this.spin * 1.4
    const gape = 1 + telegraph * 0.08 + Math.sin(t * 2.1) * 0.015
    if (this.teethOut.visible) setUnit(this.teethOut, gape)
    if (this.teethIn.visible) setUnit(this.teethIn, gape * (1 + telegraph * 0.1))
    setUnit(this.throat, 1 + Math.sin(t * 4) * 0.03 + telegraph * 0.06)
    setUnit(this.lip, 1 + Math.sin(t * 1.7) * 0.012 + telegraph * 0.03, 1 - Math.sin(t * 1.7) * 0.012 + telegraph * 0.03)

    for (const [i, f] of this.feelers.entries()) f.rotation = FEELERS[i]![2] + Math.sin(t * 1.9 + i * 1.3) * 0.14 + telegraph * (i - 1.5) * 0.09
    const blink = t % 3.7 < 0.11 ? 0.1 : 1
    for (const [i, { eye, pupil }] of this.eyes.entries()) {
      const [x, y, s] = EYES[i]!
      setUnit(eye, s, s * blink)
      pupil.setPosition(x + lx * 5 * s, y + ly * 4 * s)
      setUnit(pupil, s * (1 - telegraph * 0.45), s * blink)
    }
  }
}
