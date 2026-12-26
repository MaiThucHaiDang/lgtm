import { AdditiveBlending, Color, Group, Mesh, type Object3D, Sprite, SpriteMaterial, Vector3 } from 'three'
import type { PipeItem } from '../content/schema'
import type { PipeRun } from '../engine/pipeline'
import type { Clock } from './clock'
import type { Fx } from './fx'
import { loadModel, type Model } from './models'
import { Limbs, movesOf } from './moves'

/** Px của bản vẽ, y xuống dưới. Mọi con số dáng đứng lấy từ rig 2D để hai bản cùng một con boss. */
export type Pt = readonly [x: number, y: number]
export const U = 0.01
export const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export class Pose { enter = 0; telegraph = 0; strike = 0; hurt = 0; jaw = 0; away = 0 }
export interface Stage3D { clock: Clock; fx: Fx; calm: boolean; cue: (name: string, step?: number) => void }
/** Hướng boss đang nhìn, -1..1. */
export type Gaze = readonly [x: number, y: number]

/** Khung chung: nạp mô hình, đặt mảnh đúng chỗ, loé sáng, rụng giáp, tan rã. */
export abstract class Rig3D {
  readonly root = new Group()
  readonly pose = new Pose()
  model!: Model
  /** Quay mặt về phía người chơi bao nhiêu. */
  yaw = -0.2
  protected t = 0
  protected dead = false
  constructor(protected readonly stage: Stage3D, readonly name: string, protected readonly origin: Pt, private readonly cloth: readonly string[] = []) { this.root.visible = false }

  async load() {
    const m = await loadModel(this.name, this.cloth)
    this.model = m
    m.skin.u.melt.value = 0
    m.skin.u.flash.value.setScalar(0)
    m.skin.u.mood.value.setRGB(1, 1, 1)
    for (const p of Object.values(m.parts)) { p.visible = true; p.rotation.set(0, 0, 0); p.scale.set(1, 1, 1) }
    this.build()
  }
  protected abstract build(): void
  protected abstract animate(t: number, dt: number, gaze: Gaze): void
  abstract mouth(): Vector3
  abstract center(): Vector3
  protected abstract armor(stage: number): Object3D[]

  private glints: Sprite[] = []
  /** Hai đốm sáng trong mắt, sáng dần khi sắp ra đòn. */
  protected addEyes(to: Object3D, color: number, spots: readonly (readonly [x: number, y: number, z: number])[], size: number) {
    this.glints = spots.map(([x, y, z]) => {
      const s = new Sprite(new SpriteMaterial({ map: this.stage.fx.dot, color: new Color(color).multiplyScalar(2.4), blending: AdditiveBlending, transparent: true, depthWrite: false }))
      s.position.set(x, y, z)
      s.userData['size'] = size
      to.add(s)
      return s
    })
  }
  private blink(t: number) {
    const open = t % 4.1 < 0.12 ? 0 : 1
    for (const s of this.glints) { s.material.opacity = open * (0.5 + this.pose.telegraph * 0.3 + Math.sin(t * 3) * 0.08) * this.pose.enter; s.scale.setScalar((s.userData['size'] as number) * (0.8 + this.pose.telegraph * 0.4)) }
  }

  part(name: string) { return this.model.parts[name] }
  /** Đặt mảnh vào chỗ của nó trong bản vẽ; `px` là điểm xoay trong hệ px. */
  protected set(o: Object3D, x: number, y: number, z = 0) { o.position.set((x - this.origin[0]) * U, (this.origin[1] - y) * U, z) }
  protected world(x: number, y: number, z = 0) { return this.root.localToWorld(new Vector3((x - this.origin[0]) * U, (this.origin[1] - y) * U, z)) }

  update(dt: number, gaze: Gaze) {
    this.model.skin.u.wind.value += dt * (1 + this.pose.telegraph * 2.5)
    if (this.dead) return
    this.t += dt
    this.animate(this.t, dt, gaze)
    this.blink(this.t)
  }
  setMood(color: number) {
    const c = new Color(color)
    this.model.skin.u.mood.value.set(lerp(1, c.r, 0.6), lerp(1, c.g, 0.6), lerp(1, c.b, 0.6))
  }
  flash(power = 0.5, ms = 90) {
    const f = this.model.skin.u.flash.value
    void this.stage.clock.run(ms * 2, (k) => f.setScalar(power * (1 - k)))
  }
  /** Vỡ giáp: mảnh rời khỏi thân, văng xoáy, đập xuống sàn rồi tan. */
  /** Mảnh giáp kiêm khớp nối của boss này. */
  protected joints3: readonly string[] = []
  protected chip(o: Object3D) { o.scale.setScalar(0.62) }
  breakArmor(index: number) {
    for (const o of this.armor(index)) {
      if (!o.visible || !(o instanceof Mesh)) continue
      o.updateWorldMatrix(true, false)
      this.stage.fx.debris(o)
      // Giáp nối tay vào thân thì chỉ bong lớp ngoài, còn lại khớp vai nhỏ; giấu hẳn là tay lơ lửng.
      if (this.joints3.includes(o.name)) this.chip(o)
      else o.visible = false
    }
  }
  die() {
    this.dead = true
    for (const s of this.glints) s.visible = false
    const { u } = this.model.skin
    u.edge.value.setRGB(1, 0.55, 0.2)
    this.flash(0.3, 300)
    void this.stage.clock.run(1300, (k) => { u.melt.value = k; this.root.position.y = k * 0.25 }).then(() => { this.root.visible = false })
  }
  /** Hiệu ứng nghề lúc ra đòn, bay về phía `to`. Trả về độ rung thêm của sàn. */
  attack(_to: Vector3): number { return 0 }
  showcase(_kind: string, _choice: string | null): void {}
  pipeline(_items: PipeItem[] | null): void {}
  async runPipeline(_run: PipeRun, _from: Vector3): Promise<void> {}
}

interface Look { /** Đốm sáng trong mắt: màu, độ cao, khoảng tới giữa mặt. */ eyes: [color: number, y: number, gap: number]; neck?: Pt; mouth: Pt; gape?: number; flap?: number; spin?: boolean; /** Ba bóng đèn trên mặt: xanh lúc rảnh, vàng lúc gồng, đỏ lúc sắp đánh. */ lens?: boolean; cloth?: readonly string[] }
/** Điểm xoay từng mảnh, chép từ PIV trong tools/art/humans.py. */
const PIV: Record<string, Pt> = { back: [240, 200], body: [240, 418], head: [240, 172], hat: [240, 172], armL: [164, 194], armR: [316, 194], padL: [170, 190], padR: [310, 190] }

class Human extends Rig3D {
  private readonly top = new Group()
  private readonly torso = new Group()
  private readonly piv: Record<string, Pt>
  private readonly moves = movesOf(this.name)
  private readonly limbs: Limbs
  private bulbs: Sprite[] = []
  constructor(stage: Stage3D, name: string, private readonly look: Look, piv: Partial<Record<string, Pt>> = {}) {
    super(stage, name, [240, 420], look.cloth ?? ['back'])
    this.limbs = new Limbs(this.moves, stage.calm)
    this.piv = { ...PIV, ...piv } as Record<string, Pt>
  }
  protected build() {
    this.root.clear()
    this.top.clear()
    this.torso.clear()
    this.root.add(this.torso)
    this.torso.add(this.top)
    this.set(this.top, ...this.piv['head']!)
    for (const [k, m] of Object.entries(this.model.parts)) {
      if (k === 'head' || k === 'hat') { this.top.add(m); m.position.set(0, 0, 0) } else { this.torso.add(m); this.set(m, ...(this.piv[k] ?? [240, 418])) }
    }
    const [color, y, gap] = this.look.eyes
    const [, ny] = this.piv['head']!
    this.addEyes(this.top, color, (gap ? [-gap, gap] : [0]).map((g) => [g * U, (ny - y) * U, 0.5] as const), gap > 30 ? 0.7 : 0.42)
    if (this.look.lens) this.bulbs = [0xff2038, 0xffa810, 0x20ff70].map((c, i) => {
      const s = new Sprite(new SpriteMaterial({ map: this.stage.fx.dot, color: new Color(c).multiplyScalar(1.7), blending: AdditiveBlending, transparent: true, depthWrite: false }))
      s.position.set(0, (ny - 68 - i * 40) * U, 0.52)
      this.top.add(s)
      return s
    })
  }
  mouth = () => this.top.localToWorld(new Vector3((this.look.mouth[0] - this.piv['head']![0]) * U, (this.piv['head']![1] - this.look.mouth[1]) * U, 0.5))
  center = () => this.world(240, 230, 0.35)
  // Dơi mà rụng cả đôi cánh thì chỉ còn cục lông: cánh chỉ rách bớt.
  protected override joints3 = ['knight', 'king'].includes(this.name) ? ['padL', 'padR'] : this.name === 'bat' ? ['back'] : []
  private torn = 1
  protected override chip(o: Object3D) { if (o.name === 'back') this.torn *= 0.84; else super.chip(o) }
  protected armor(stage: number) {
    const p = this.model.parts
    return (stage === 0 ? [p['padL'] ?? p['back'], p['padR']] : [p['hat'] ?? p['back']]).filter((x) => x !== undefined)
  }
  /** Đầu vũ khí đang ở đâu trong cảnh. */
  private tip(): Vector3 {
    const [at, x, y, z] = this.moves.tip
    const p = this.model.parts
    return (at === 'head' ? this.top : (p[at === 'L' ? 'armL' : 'armR'] ?? this.top)).localToWorld(new Vector3(x, y, z))
  }
  override attack(to: Vector3): number {
    const { fx, clock, calm } = this.stage
    const { boom, color, text = '' } = this.moves
    const land = 170
    const tip = this.tip()
    const toward = to.clone().sub(tip).normalize()
    switch (boom) {
      case 'rung':
        clock.after(land, () => {
          const feet = this.root.position.clone().add(new Vector3(-0.6, 0.05, 0.9))
          fx.ring(feet, color, 5, 700, true)
          fx.shards(feet, color, 16, 3.4)
          for (const x of [-1, -0.4, 0.4, 1]) fx.burst(feet.clone().add(new Vector3(x, 0, 0)), color, 6, { speed: 1.6, up: 2.6, size: 0.24, life: 0.7 })
        })
        return calm ? 0 : 0.3
      case 'xu':
        fx.shards(tip, color, 26, 1.6, toward.multiplyScalar(7))
        for (const [i, c] of ['$', '$', '1'].entries()) clock.after(i * 45, () => void fx.fly(c, tip, to, color, 260))
        return 0
      case 'muc':
        fx.burst(tip, color, 46, { speed: 3.2, cone: toward.multiplyScalar(1.6), gravity: 9, size: 0.26, life: 0.7 })
        clock.after(land, () => { fx.burst(to, color, 30, { speed: 3, gravity: 9, size: 0.3 }); fx.slash(to, color, 2.4, 0.5, 260) })
        return 0
      case 'song':
        for (const i of calm ? [0] : [0, 1, 2]) clock.after(60 + i * 90, () => fx.ring(this.tip(), color, 1.5 + i * 0.8, 520))
        return 0
      case 'chem': clock.after(land, () => fx.slash(to, color, 3.6, -0.7, 280)); return 0
      case 'keo': clock.after(land - 20, () => { fx.slash(to, color, 3, 0.75, 260); fx.slash(to, color, 3, -0.75, 260) }); return 0
      case 'chu': for (const [i, c] of [...text].entries()) clock.after(i * 55, () => void fx.fly(c, tip, to, color, 240)); return 0
      case 'tia': {
        const mid = tip.clone().lerp(to, 0.5), d = to.clone().sub(tip)
        clock.after(land - 60, () => { fx.slash(mid, color, d.length() * 1.7, Math.atan2(d.y, d.x), 320); fx.burst(tip, color, 18, { speed: 2, gravity: 0 }) })
        return 0
      }
      case 'dau':
        clock.after(land, () => { fx.word(to.clone().add(new Vector3(0.2, 1, 0.4)), text, '#FF4D6D', 0.6, 700); fx.ring(to.clone().setY(0), color, 2.6, 500, true) })
        return calm ? 0 : 0.16
    }
  }
  protected animate(t: number, dt: number, [lx, ly]: Gaze) {
    const { telegraph, strike, hurt, jaw } = this.pose
    const p = this.model.parts
    const { limbs, look } = this
    limbs.update(t, dt, telegraph, strike, hurt)
    const m = limbs.now
    const breath = Math.sin(t * 1.6)
    this.torso.position.set(m[0]!, m[1]!, m[2]!)
    this.torso.rotation.set(m[3]!, m[4]!, m[5]!)
    p['body']?.scale.set(1 + breath * 0.004, 1 + breath * 0.008, 1 + breath * 0.012)
    const back = p['back']
    if (back) {
      const flap = (look.flap ?? 0) * Math.sin(t * (5 + telegraph * 7))
      if (look.spin) back.rotation.z = -t * (0.12 + telegraph * 0.8)
      // Áo choàng trễ hơn thân một nhịp: thân chồm tới thì áo tạt ra sau.
      else { back.rotation.z = Math.sin(t * 1.1) * 0.025 - m[5]! * 0.25; back.rotation.x = m[3]! * 0.4 + flap }
      back.scale.set(1 + telegraph * 0.06 + flap, 1 + telegraph * 0.06 - flap * 0.5, 1).multiplyScalar(this.torn)
    }
    const gape = look.gape ? jaw + telegraph * 0.7 + Math.max(0, strike) : 0
    this.set(this.top, ...this.piv['head']!)
    this.top.position.y += (breath * 2.2 - jaw * 4 + (look.gape ?? 0) * gape) * U
    this.top.rotation.set(m[6]! - ly * 0.12 - jaw * 0.32 - (look.gape ? gape * 0.35 : 0), m[7]! + lx * 0.42, m[8]! + Math.sin(t * 30) * jaw * 0.03)
    p['armL']?.rotation.set(m[9]!, m[10]!, m[11]!)
    p['armR']?.rotation.set(m[12]!, m[13]!, m[14]!)
    // Miếng vai đi theo tay một phần, nên giơ cao không hở khớp.
    for (const [i, pad] of [p['padL'], p['padR']].entries()) if (pad) { pad.rotation.z = m[i ? 14 : 11]! * 0.35; pad.position.y = (this.origin[1] - 190 + breath * 1.9) * U }
    const lit = telegraph > 0.7 || strike > 0.1 ? 0 : telegraph > 0.3 ? 1 : 2
    for (const [i, b] of this.bulbs.entries()) b.scale.setScalar(damp(b.scale.x, i === lit ? 0.7 + telegraph * 0.2 : 0.001, 14, dt))
    this.gather(dt, telegraph, strike)
  }
  /** Đốm sáng tụ vào đầu vũ khí lúc gồng, kéo thành vệt lúc vung. */
  private trail: Vector3 | null = null
  private gather(dt: number, wind: number, hit: number) {
    const { fx, calm } = this.stage
    if (hit < 0.15) this.trail = null
    if (calm || (hit < 0.15 && Math.random() > dt * wind * wind * 34)) return
    const at = this.tip()
    TINT.set(this.moves.color)
    if (hit >= 0.15) {
      // Nối từ chỗ khung trước, không thì vung nhanh là vệt đứt thành từng chấm.
      const from = this.trail ?? at, far = from.distanceTo(at), n = far < 0.03 ? 0 : Math.min(12, Math.ceil(far / 0.1))
      TINT.multiplyScalar(0.9)
      for (let i = 1; i <= n; i++) fx.spark(SPOT.lerpVectors(from, at, i / n), TINT, STILL, 0.2 + (0.1 * i) / n, 0.3)
      this.trail = at
      return
    }
    const v = new Vector3().randomDirection().multiplyScalar(0.6)
    fx.spark(at.add(v), TINT.multiplyScalar(2.6), v.multiplyScalar(-1.8), 0.4, 0.15)
  }
}
const TINT = new Color(), STILL = new Vector3(), SPOT = new Vector3()

const GATES = [0xff4d6d, 0xffc857, 0x6fa8ff]
class Sphinx extends Rig3D {
  private readonly head = new Group()
  private readonly pulse = [0, 0, 0]
  private static readonly AT: Record<string, Pt> = { halo: [240, 160], tail: [338, 392], wingBackL: [172, 232], wingBackR: [308, 232], wingFrontL: [176, 238], wingFrontR: [304, 238], body: [240, 400], legs: [240, 420], gate0: [188, 416], gate1: [240, 416], gate2: [292, 416], collar: [240, 215], nemes: [240, 210], jaw: [240, 182], face: [240, 205], crest: [240, 84] }
  constructor(stage: Stage3D) { super(stage, 'sphinx', [240, 420], []); this.yaw = -0.1 }
  protected build() {
    this.root.clear()
    this.head.clear()
    this.root.add(this.head)
    this.set(this.head, 240, 214)
    for (const [k, m] of Object.entries(this.model.parts)) {
      const at = Sphinx.AT[k] ?? [240, 420]
      if (['nemes', 'jaw', 'face', 'crest'].includes(k)) { this.head.add(m); m.position.set((at[0] - 240) * U, (214 - at[1]) * U, 0) } else { this.root.add(m); this.set(m, ...at) }
    }
    this.addEyes(this.head, 0xff4fb0, [[-0.2, 0.8, 1.32], [0.2, 0.8, 1.32]], 0.46)
  }
  mouth = () => this.world(240, 190, 1)
  center = () => this.world(240, 210, 0.6)
  protected armor(stage: number) { const p = this.model.parts; return (stage === 0 ? [p['wingFrontR'], p['wingFrontL']] : [p['crest'], p['wingBackR']]).filter((x) => x !== undefined) }
  override showcase(kind: string, choice: string | null) {
    const i = kind === 'parry' ? ['401', '403', '404'].indexOf(choice ?? '') : -1
    if (i < 0) return
    this.pulse[i] = 1
    this.stage.fx.burst(this.world(188 + i * 52, 370, 1), GATES[i]!, 18)
    void this.stage.clock.run(900, (k) => { this.pulse[i] = 1 - k * k })
  }
  protected animate(t: number, _dt: number, [lx, ly]: Gaze) {
    const { telegraph, strike, hurt, jaw } = this.pose
    const p = this.model.parts
    const breath = Math.sin(t * 1.5)
    if (p['halo']) { p['halo'].rotation.z -= _dt * (0.1 + telegraph * 0.9); p['halo'].scale.setScalar(1 + telegraph * 0.07 + Math.sin(t * 2.2) * 0.012) }
    const flap = Math.sin(t * 1.15) * 0.05 + telegraph * 0.22 - strike * 0.42 + hurt * 0.16
    const flap2 = Math.sin(t * 1.15 - 0.6) * 0.07 + telegraph * 0.16 - strike * 0.5 + hurt * 0.2
    for (const [name, side, f] of [['wingBackL', 1, flap], ['wingBackR', -1, flap], ['wingFrontL', 1, flap2], ['wingFrontR', -1, flap2]] as const) { const w = p[name]; if (w) { w.rotation.z = -side * f; w.rotation.y = side * (f * 1.5 - 0.1) } }
    p['body']?.scale.set(1, 1 + breath * 0.009, 1 + breath * 0.012)
    if (p['tail']) p['tail'].rotation.z = Math.sin(t * 1.8) * 0.12
    this.set(this.head, 240, 214)
    this.head.position.x += (telegraph > 0.75 ? Math.sin(t * 46) * (telegraph - 0.75) * 0.05 : 0) + hurt * 0.1 - strike * 0.18
    this.head.position.y += breath * 0.026 + telegraph * 0.07 - strike * 0.12
    this.head.position.z = strike * 0.55 - hurt * 0.2
    this.head.rotation.set(-ly * 0.1 + telegraph * 0.12 - jaw * 0.2 + strike * 0.22 - hurt * 0.25, lx * 0.14 + Math.sin(t * 0.6) * 0.05, hurt * -0.08)
    if (p['jaw']) p['jaw'].position.y = (214 - 182) * U - (jaw + strike + telegraph * 0.35) * 0.11
    if (p['crest']) p['crest'].scale.setScalar(1 + Math.sin(t * 2.6) * 0.03 + telegraph * 0.14)
    for (let i = 0; i < 3; i++) p[`gate${i}`]?.scale.set(1 + this.pulse[i]! * 0.16, 1 + Math.sin(t * 2 + i * 1.4) * 0.012 + this.pulse[i]! * 0.3, 1 + this.pulse[i]! * 0.5)
  }
}

const EYES = [[-80, -74, 0.9], [80, -74, 0.9], [-103, -30, 0.6], [103, -30, 0.6]] as const
const FEELERS = [[-42, -92, -0.5], [0, -106, -0.08], [40, -94, 0.36], [70, -64, 0.78]] as const
class Leech extends Rig3D {
  private readonly head = new Group()
  private bands: Mesh[] = []
  private eyes: Mesh[] = []
  private feelers: Mesh[] = []
  private capsule!: Mesh
  private tip = new Vector3(-0.62, 2.58, 0.9)
  private trapped = 0
  constructor(stage: Stage3D) { super(stage, 'leech', [300, 430], []) }
  private many(name: string, n: number, to: Object3D) { return Array.from({ length: n }, () => { const m = this.model.parts[name]!.clone(); to.add(m); return m }) }
  protected build() {
    this.root.clear()
    this.head.clear()
    this.root.add(this.head)
    this.bands = this.many('band', 9, this.root)
    this.feelers = this.many('feeler', 4, this.head)
    for (const k of ['throat', 'teethIn', 'teethOut', 'lip']) { const m = this.model.parts[k]!; m.position.set(0, 0, 0); this.head.add(m) }
    this.eyes = this.many('eye', 4, this.head)
    this.capsule = this.model.parts['capsule']!
    this.capsule.visible = false
    this.capsule.position.copy(this.tip)
    this.root.add(this.capsule)
  }
  mouth = () => this.head.localToWorld(new Vector3(0, 0, 0.6))
  center = () => this.head.localToWorld(new Vector3(0, 0, 0.3))
  protected armor(stage: number) { const p = this.model.parts; return stage === 0 ? [p['teethOut']!, this.feelers[0]!, this.feelers[3]!] : [p['teethIn']!, this.eyes[2]!, this.feelers[1]!] }
  override showcase(kind: string) {
    if (kind !== 'forge') return
    const { clock, fx } = this.stage
    this.capsule.visible = true
    this.trapped = 1
    void clock.run(220, (k) => this.capsule.scale.setScalar(1.5 - 0.5 * k))
    clock.after(1300, () => { fx.shards(this.center(), 0x4fe3d0, 30); this.capsule.visible = false; this.trapped = 0 })
  }
  protected animate(t: number, dt: number, [lx, ly]: Gaze) {
    const { telegraph, strike, hurt } = this.pose
    const calm = 1 - this.trapped * 0.75
    const goal = new Vector3(-0.62 + (Math.sin(t * 0.9) * 0.16 * calm) + lx * 0.14 + telegraph * 0.3 - strike * 1.25 + hurt * 0.4, 2.58 + Math.sin(t * 1.7) * 0.09 * calm + telegraph * 0.2 - strike * 0.6, 0.9 + Math.cos(t * 0.7) * 0.2 * calm - telegraph * 0.5 + strike * 1.5 - hurt * 0.4)
    const k = 1 - Math.exp(-(strike > 0 || hurt > 0 ? 26 : 8) * dt)
    this.tip.lerp(goal, k)
    this.head.position.copy(this.tip)
    this.head.rotation.set(-ly * 0.1 + telegraph * 0.1 + strike * 0.2, -0.28 + lx * 0.3 + Math.sin(t * 0.9 + 0.5) * 0.08, -Math.sin(t * 0.9 + 0.5) * 0.05 - hurt * 0.14)
    this.head.scale.setScalar(1 + strike * 0.12 + telegraph * 0.04)
    // Thân là các khoanh chạy trên đường cong từ khe đá lên gáy, vòng hẳn ra sau.
    const a = new Vector3(0.75, -0.5, -0.9), b = new Vector3(1.35 + Math.sin(t * 1.1) * 0.14, 1.7, -0.9), c = this.tip.clone().add(new Vector3(0.22, -0.1, -0.45))
    const at = (q: number) => new Vector3().addScaledVector(a, (1 - q) ** 2).addScaledVector(b, 2 * q * (1 - q)).addScaledVector(c, q * q)
    for (const [i, m] of this.bands.entries()) {
      const q = i / (this.bands.length - 0.6)
      m.position.copy(at(q))
      const dir = at(q + 0.02).sub(at(q - 0.02))
      m.rotation.set(Math.atan2(dir.z, dir.y) * 0.75, 0, Math.atan2(-dir.x, dir.y))
      const gulp = Math.max(0, Math.sin(t * 2.4 - i * 0.8)) * 0.08
      m.scale.set(1.18 - q * 0.26 + gulp, 1.06 - q * 0.1, 1.18 - q * 0.26 + gulp)
    }
    const spin = dt * (0.35 + telegraph * 4.5 + strike * 5)
    this.model.parts['teethOut']!.rotation.z -= spin
    this.model.parts['teethIn']!.rotation.z += spin * 1.4
    this.model.parts['throat']!.scale.setScalar(1 + Math.sin(t * 4) * 0.03 + telegraph * 0.06)
    this.model.parts['lip']!.scale.set(1 + Math.sin(t * 1.7) * 0.014 + telegraph * 0.03, 1 - Math.sin(t * 1.7) * 0.014 + telegraph * 0.03, 1)
    for (const [i, f] of this.feelers.entries()) { const [x, y, r] = FEELERS[i]!; f.position.set(x * U, -y * U, -0.15); f.rotation.set(Math.sin(t * 1.3 + i) * 0.2, 0, -r - Math.sin(t * 1.9 + i * 1.3) * 0.16 - telegraph * (i - 1.5) * 0.09) }
    const blink = t % 3.7 < 0.11 ? 0.1 : 1
    for (const [i, e] of this.eyes.entries()) { const [x, y, s] = EYES[i]!; e.position.set(x * U, -y * U, 0.35); e.scale.set(s, s * blink, s); e.rotation.set(-ly * 0.3, lx * 0.4, 0) }
  }
}

const COIL = [[190, 290, 24, 1.1], [266, 334, 8, 1.03], [348, 318, -12, 0.95], [404, 256, -34, 0.86], [424, 182, -46, 0.75], [446, 112, -34, 0.64]] as const
const CYAN = 0x38d9ff, MINT = 0x3cf2b0, RED = 0xff4d6d
class Centipede extends Rig3D {
  private readonly head = new Group()
  private segs: { box: Group; legs: Mesh[]; heat: number; glow: { value: number } }[] = []
  private joints: Mesh[] = []
  private items: PipeItem[] | null = null
  private running = false
  private held: { items: PipeItem[] | null } | null = null
  private row = 0
  constructor(stage: Stage3D) { super(stage, 'centipede', [250, 420], []) }
  protected build() {
    this.root.clear()
    this.head.clear()
    const p = this.model.parts
    this.root.add(p['tail']!, this.head)
    this.joints = COIL.map(() => { const m = p['joint']!.clone(); this.root.add(m); return m })
    this.segs = COIL.map(() => {
      const box = new Group()
      const legs = [p['leg']!.clone(), p['leg']!.clone()]
      legs[0]!.position.set(-0.2, -0.2, 0.1)
      legs[1]!.position.set(0.2, -0.2, 0.1)
      legs[1]!.scale.x = -1
      box.add(...legs, p['segment']!.clone())
      this.root.add(box)
      return { box, legs, heat: 0, glow: { value: 0 } }
    })
    const f2 = p['feeler']!.clone()
    f2.name = 'feeler2'
    p['feeler']!.position.set(-0.2, 0.52, -0.1)
    f2.position.set(0.06, 0.58, -0.2)
    p['fangLow']!.position.set(-0.62, -0.3, 0)
    p['head']!.position.set(0.4, 0, 0)
    p['fang']!.position.set(-0.68, -0.14, 0.2)
    p['eye']!.position.set(-0.12, 0.08, 0.1)
    this.head.add(p['feeler']!, f2, p['fangLow']!, p['head']!, p['fang']!, p['eye']!)
  }
  mouth = () => this.head.localToWorld(new Vector3(-0.9, -0.2, 0.4))
  center = () => this.head.localToWorld(new Vector3(-0.1, 0, 0.5))
  protected armor(stage: number) {
    const s = this.segs[stage === 0 ? 5 : 4]!
    return stage === 0 ? [...(s.box.children as Mesh[]), this.model.parts['tail']!, this.joints[5]!] : [this.model.parts['feeler']!, this.head.getObjectByName('feeler2')!]
  }
  override pipeline(items: PipeItem[] | null) {
    // Đang diễn mà câu mới đã lên: diễn xong mới cất nhãn, không thì nhãn cũ nằm lại suốt câu sau.
    if (this.running) { this.held = { items }; return }
    this.items = items
    this.stage.fx.labels(items ? items.map((i, k) => ({ text: i.tag, at: this.segs[k]?.box })) : [])
  }
  override async runPipeline(run: PipeRun, from: Vector3) {
    const { clock, fx, cue } = this.stage
    this.running = true
    const orb = fx.orb(CYAN)
    orb.position.copy(from)
    for (const [i, step] of run.steps.entries()) {
      const s = this.segs[i]!
      const a = orb.position.clone()
      await clock.run(i === 0 ? 300 : 230, (k) => orb.position.lerpVectors(a, s.box.getWorldPosition(new Vector3()).add(new Vector3(0, 0.15, 0.9)), k))
      const last = i === run.steps.length - 1
      const color = step.kind === 'throw' ? RED : step.kind === 'skip' ? 0x5b6488 : step.kind === 'answer' ? (run.ok ? MINT : RED) : CYAN
      s.heat = 1
      cue(step.kind === 'throw' || (last && !run.ok) ? 'boom' : 'step', i)
      orb.color(color)
      fx.burst(orb.position, color, step.kind === 'throw' ? 26 : 8)
      if (step.kind === 'throw') fx.ring(orb.position, RED, 1.6, 420)
      await clock.wait(90)
    }
    const s = this.segs[Math.max(0, run.steps.length - 1)]!
    const at = s.box.getWorldPosition(new Vector3()).add(new Vector3(0, 0.7, 0.9))
    fx.word(at, `${run.status}${run.json ? '' : ' HTML'}`, run.ok ? '#3CF2B0' : '#FF4D6D', 0.62, 1500)
    fx.burst(at, run.ok ? MINT : RED, 20)
    orb.drop()
    await clock.wait(420)
    this.running = false
    if (this.held) { this.pipeline(this.held.items); this.held = null }
  }
  protected animate(t: number, dt: number, [lx, ly]: Gaze) {
    const { telegraph, strike, hurt } = this.pose
    const n = this.items?.length ?? 0
    this.row = damp(this.row, this.items || this.running ? 1 : 0, 7, dt)
    const { row } = this
    const pitch = Math.min(96, 430 / Math.max(n, 1))
    const first = 250 - ((n - 1) * pitch) / 2
    const spots = this.segs.map((s, i) => {
      const [cx, cy, ca, cs] = COIL[i]!
      const wave = Math.sin(t * 2.1 - i * 0.75)
      const inRow = i < n
      const x = lerp(cx + wave * 3 + hurt * (8 - i), inRow ? first + i * pitch : cx, row)
      const y = lerp(cy + wave * 6 - telegraph * (6 - i) * 2, inRow ? 352 + wave * 1.6 : cy + wave * 6, row)
      // Thân cuộn hẳn ra sau, duỗi hàng thì ra trước.
      const z = lerp(-0.2 - i * 0.42 + Math.cos(t * 1.4 - i) * 0.08, inRow ? 0.9 : -1.4, row)
      const k = lerp(cs, inRow ? Math.min(0.98, pitch / 92) : cs * 0.9, row)
      this.set(s.box, x, y, z)
      s.heat = Math.max(0, s.heat - dt * 1.1)
      s.box.scale.setScalar(k * (1 + s.heat * 0.14))
      s.box.rotation.set(0, lerp(0.25 + i * 0.12, 0, inRow ? row : 0), -lerp((ca * Math.PI) / 180 + wave * 0.05, 0, inRow ? row : 0))
      const step = Math.sin(t * 5 - i * 1.1) * 0.2 * (1 - row * 0.7) + strike * 0.3
      s.legs[0]!.rotation.set(step, 0, -step)
      s.legs[1]!.rotation.set(-step, 0, step)
      return { x, y, z, k }
    })
    for (const [i, j] of this.joints.entries()) {
      const a = spots[i]!
      const b = spots[i + 1] ?? { x: 468, y: 60, z: -2.6, k: 0.7 }
      this.set(j, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
      j.rotation.set(0, Math.atan2((a.z - b.z) / U, Math.abs(b.x - a.x) + 1) * 0.8, -Math.atan2(b.y - a.y, b.x - a.x))
      j.scale.set(Math.min(1.9, Math.hypot(b.x - a.x, b.y - a.y, (b.z - a.z) / U) / 62), a.k * 0.95, a.k * 0.95)
    }
    const tail = this.model.parts['tail']!
    this.set(tail, 468 + Math.sin(t * 2.1 - 4.5) * 8, 60 - Math.cos(t * 1.7) * 5, -2.6)
    tail.rotation.z = (68 * Math.PI) / 180 - Math.sin(t * 2.4) * 0.16
    tail.scale.setScalar(0.7)
    const rate = strike > 0 || hurt > 0 ? 26 : 12
    const hx = (158 + Math.sin(t * 1.2) * 6 + telegraph * 30 - strike * 90 + hurt * 26 - 250) * U
    const hy = (420 - (176 + Math.sin(t * 2.1) * 5 - telegraph * 18 + strike * 44 - row * 22)) * U
    this.head.position.set(damp(this.head.position.x, hx, rate, dt), damp(this.head.position.y, hy, rate, dt), damp(this.head.position.z, 0.7 - telegraph * 0.5 + strike * 1.3 - hurt * 0.3, rate, dt))
    this.head.rotation.set(telegraph * -0.1 + strike * 0.2, 0.32 + lx * 0.2 + telegraph * 0.15, ly * 0.06 - telegraph * 0.14 + strike * 0.24 - hurt * 0.16 + Math.sin(t * 1.2) * 0.02)
    this.head.scale.setScalar(lerp(1.32, 1.12, row) + strike * 0.12)
    const bite = Math.sin(t * 2.6) * 0.06 + telegraph * 0.42 - strike * 0.3
    const p = this.model.parts
    p['fang']!.rotation.z = -bite
    p['fangLow']!.rotation.z = bite
    p['feeler']!.rotation.set(Math.sin(t * 1.3) * 0.12, 0, -Math.sin(t * 1.6) * 0.1 + telegraph * 0.2)
    this.head.getObjectByName('feeler2')?.rotation.set(Math.sin(t * 1.1 + 1) * 0.12, 0, -0.5 - Math.sin(t * 1.6 + 1) * 0.1 - telegraph * 0.2)
    p['eye']!.scale.set(1.1, 1.1 * (t % 4.1 < 0.1 ? 0.12 : 1) * (1 - telegraph * 0.25), 1.1)
  }
}

const HUMANS: Record<string, [Look, Partial<Record<string, Pt>>?]> = {
  knight: [{ eyes: [0x38d9ff, 120, 14], mouth: [240, 150] }], merchant: [{ eyes: [0xffe08a, 118, 15], mouth: [240, 156] }], keymaster: [{ eyes: [0xff8a2c, 114, 0], mouth: [240, 130] }], squatter: [{ eyes: [0x5cffe4, 123, 19], mouth: [240, 152] }],
  forger: [{ eyes: [0xff4d6d, 121, 16], mouth: [240, 156] }], thief: [{ eyes: [0xff4d6d, 116, 17], mouth: [240, 140] }], counter: [{ eyes: [0x5cd0ff, 126, 13], mouth: [240, 160] }], courier: [{ eyes: [0x3cf2b0, 112, 16], mouth: [200, 180], cloth: [] }],
  echo: [{ eyes: [0x5cffd0, 119, 17], mouth: [240, 160], spin: true, cloth: [] }], clock: [{ eyes: [0xff5a3a, 103, 18], mouth: [240, 140] }],
  mimic: [{ eyes: [0xffc21e, 152, 50], mouth: [240, 214], gape: 9 }, { head: [240, 200], armL: [134, 312], armR: [346, 312] }],
  ice: [{ eyes: [0xff8a2c, 120, 18], mouth: [240, 156] }], judge: [{ eyes: [0xff5f6a, 122, 15], mouth: [240, 154] }], scribe: [{ eyes: [0x6fc8ff, 117, 16], mouth: [240, 150] }], king: [{ eyes: [0x3cf2b0, 127, 15], mouth: [240, 158] }], lamp: [{ eyes: [0xff6a7a, 67, 8], mouth: [240, 120], lens: true }],
  ghost: [{ eyes: [0xff7a2a, 115, 11], mouth: [240, 142] }], tailor: [{ eyes: [0xff7bd5, 122, 15], mouth: [240, 152] }], bat: [{ eyes: [0xff4fa8, 129, 20], mouth: [240, 174], flap: 0.09, cloth: [] }, { head: [240, 190] }],
  octopus: [{ eyes: [0xffb020, 194, 38], mouth: [240, 246], cloth: [] }, { head: [240, 270], hat: [240, 270], armL: [166, 262], armR: [314, 262], back: [240, 290] }],
}
export function makeRig(name: string, stage: Stage3D): Rig3D {
  if (name === 'sphinx') return new Sphinx(stage)
  if (name === 'leech') return new Leech(stage)
  if (name === 'centipede') return new Centipede(stage)
  const [look, piv] = HUMANS[name] ?? HUMANS['knight']!
  return new Human(stage, name in HUMANS ? name : 'knight', look, piv)
}
