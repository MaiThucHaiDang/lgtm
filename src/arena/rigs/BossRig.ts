import Phaser from 'phaser'
import type { PipeRun } from '../../engine/pipeline'
import type { PipeItem } from '../../content/schema'
import { baked } from '../bake'
import type { Part, Pt } from '../svg'

/** Các núm vặn dáng: tween vặn núm, còn `animate` trộn chúng với nhịp thở để ra chuyển động. */
export class Pose {
  /** 0 ẩn, 1 đã xuất hiện hẳn. */
  enter = 0
  /** Sắp ra đòn, 0..1 theo đồng hồ của câu hỏi. */
  telegraph = 0
  strike = 0
  hurt = 0
  jaw = 0
  /** 1 là lùi về hậu cảnh trong lúc lính đang đánh. */
  away = 0
}

export interface Stage {
  scene: Phaser.Scene
  burst(x: number, y: number, color: number, count: number, texture?: string): void
  wait(ms: number): Promise<void>
  cue(name: string, step?: number): void
}

/** Khung chung cho mọi boss: ghép mảnh, chớp sáng, rụng mảnh, tan rã. Dáng riêng nằm ở `animate`. */
export abstract class BossRig {
  readonly root: Phaser.GameObjects.Container
  readonly pose = new Pose()
  protected readonly images: Phaser.GameObjects.Image[] = []
  protected mood = 0xffffff
  private dying = false
  protected t = 0

  /** `origin` là điểm chạm đất trong hệ toạ độ của hình vẽ. */
  constructor(
    protected readonly stage: Stage,
    private readonly name: string,
    protected readonly origin: Pt,
  ) {
    this.root = stage.scene.add.container(0, 0).setVisible(false)
  }

  static parts(name: string, art: Record<string, Part>): [string, Part][] {
    return Object.entries(art).map(([k, p]) => [`${name}:${k}`, p])
  }

  protected image(part: string, parent: Phaser.GameObjects.Container = this.root, x = 0, y = 0): Phaser.GameObjects.Image {
    const b = baked(this.stage.scene, `${this.name}:${part}`)
    const img = this.stage.scene.add.image(x, y, b.key).setOrigin(b.ox, b.oy).setScale(1 / b.scale)
    img.setData('unit', 1 / b.scale)
    parent.add(img)
    this.images.push(img)
    return img
  }

  /** Mảnh đặt đúng chỗ như trong bản vẽ. */
  protected place(part: string, art: Part, parent = this.root, offset: Pt = this.origin): Phaser.GameObjects.Image {
    return this.image(part, parent, art.pivot[0] - offset[0], art.pivot[1] - offset[1])
  }

  /** Miệng, nơi đòn đánh tụ lại; và tâm, nơi trúng đòn. Toạ độ của rig. */
  abstract mouth(): Pt
  abstract center(): Pt
  /** Mảnh rụng ở mỗi lần đổi pha. */
  protected abstract armor(stage: number): Phaser.GameObjects.Image[]
  protected abstract animate(t: number, dt: number, look: Pt): void

  /** Điểm trong rig → toạ độ sân khấu. */
  toStage([x, y]: Pt): Pt {
    const k = this.root.scaleX
    return [this.root.x + x * k, this.root.y + y * k]
  }

  update(dt: number, look: Pt) {
    if (this.dying) return
    this.t += dt
    this.animate(this.t, dt, look)
  }

  setMood(color: number) {
    this.mood = color
    this.paint()
  }
  private haze = 0
  private hazeColor = 0xffffff
  private lit = false
  private paint() {
    const mix = (s: number) => { const a = (this.mood >> s) & 255, b = (((this.mood >> s) & 255) * ((this.hazeColor >> s) & 255)) / 255; return Math.round(a + (b - a) * this.haze) << s }
    const color = mix(16) | mix(8) | mix(0)
    for (const i of this.images) i.setTint(color).setTintMode(Phaser.TintModes.MULTIPLY)
  }
  /** Lùi ra xa thì chìm vào màu không khí. Không làm mờ: mảnh trong suốt chồng nhau trông như phim X quang. */
  sink(amount: number, color: number) {
    if (Math.abs(amount - this.haze) < 0.02 && color === this.hazeColor) return
    this.haze = amount
    this.hazeColor = color
    if (!this.lit && !this.dying) this.paint()
  }

  /** Loé sáng nhưng vẫn còn nét: boss to gần kín khung, tô trắng đặc sẽ chói mắt. */
  flash(color = 0xffe9c8, ms = 80) {
    this.lit = true
    // Sáng gấp đôi chứ không tô trắng: chỗ tối vẫn tối nên boss giữ được khối. Hẹn bằng giờ thật, vì sân khấu lúc này đang quay chậm.
    for (const i of this.images) i.setTint(color).setTintMode(Phaser.TintModes.MULTIPLY_TWO)
    window.setTimeout(() => {
      this.lit = false
      if (!this.dying && this.root.scene) this.paint()
    }, ms)
  }

  /** Vỡ giáp: mảnh văng ra, xoay và rơi khỏi màn. */
  breakArmor(index: number) {
    for (const img of this.armor(index)) {
      if (!img.visible) continue
      const m = img.getWorldTransformMatrix()
      this.images.splice(this.images.indexOf(img), 1)
      img.setVisible(false)
      const parent = this.root.parentContainer
      if (!parent) continue
      // Tách khỏi rig để `animate` không kéo mảnh về chỗ cũ.
      const { scene } = this.stage
      const world = parent.getWorldTransformMatrix()
      const { x, y } = world.applyInverse(m.tx, m.ty)
      this.stage.burst(x, y, 0xffffff, 14, 'shard')
      const loose = scene.add.image(x, y, img.texture.key).setOrigin(img.originX, img.originY)
      loose.setScale(m.scaleX / world.scaleX, m.scaleY / world.scaleY).setRotation(m.rotation)
      parent.add(loose)
      const side = Math.random() < 0.5 ? -1 : 1
      scene.tweens.add({ targets: loose, x: loose.x + side * (40 + Math.random() * 50), angle: loose.angle + side * 160, duration: 1100, ease: 'Sine.Out' })
      scene.tweens.add({ targets: loose, y: loose.y + 190, alpha: 0, duration: 1100, ease: 'Back.In', onComplete: () => loose.destroy() })
    }
  }

  /** Tan rã: mọi mảnh trôi ra rồi tắt. */
  die() {
    this.flash(0xffffff, 200)
    this.dying = true
    for (const img of this.images) {
      const a = Math.random() * Math.PI * 2
      this.stage.scene.tweens.add({
        targets: img, x: img.x + Math.cos(a) * 90, y: img.y + Math.sin(a) * 70 - 30, angle: img.angle + (Math.random() - 0.5) * 160,
        scaleX: 0, scaleY: 0, alpha: 0, delay: 160 + Math.random() * 380, duration: 620, ease: 'Quad.In',
      })
    }
  }

  // Phần chỉ một vài boss có. Mặc định không làm gì.
  /** Boss phô diễn đúng cơ chế của câu vừa trả lời đúng (sập cửa, nhốt lồng…). */
  showcase(_kind: string, _choice: string | null): void {}
  /** Thân rết duỗi ra thành dãy đốt có nhãn; null là cuộn lại. */
  pipeline(_items: PipeItem[] | null): void {}
  async runPipeline(_run: PipeRun, _from: Pt): Promise<void> {}
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Tiến dần tới đích, không phụ thuộc tốc độ khung hình. */
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt))
export const setUnit = (img: Phaser.GameObjects.Image, sx: number, sy = sx) => {
  const u = img.getData('unit') as number
  return img.setScale(sx * u, sy * u)
}
