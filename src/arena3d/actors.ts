import { AdditiveBlending, Color, Group, Mesh, MeshBasicMaterial, type MeshStandardMaterial, PlaneGeometry, Sprite, SpriteMaterial, Vector3 } from 'three'
import type { Look } from '../content/shop'
import type { Fx } from './fx'
import { has3D, loadModel, type Model, type Skin } from './models'
import { damp, U } from './rigs'

/** Lọc màu CSS của món đồ nhỏ → nhân màu gần đúng cho chất liệu 3D. Trọn bộ thì có mô hình riêng. */
function tint(filter: string): Color {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const g = c.getContext('2d', { willReadFrequently: true })!
  const read = (f: string) => { g.clearRect(0, 0, 1, 1); g.filter = f; g.fillStyle = '#128274'; g.fillRect(0, 0, 1, 1); return g.getImageData(0, 0, 1, 1).data }
  const a = read('none'), b = read(filter)
  return new Color((b[0]! + 8) / (a[0]! + 8), (b[1]! + 8) / (a[1]! + 8), (b[2]! + 8) / (a[2]! + 8))
}

/** Người review: đứng trước, nghiêng người về phía boss. */
export class Hero3D {
  readonly root = new Group()
  readonly pose = { swing: 0, hurt: 0, kneel: 0 }
  private parts: Record<string, Mesh> = {}
  private skins: Skin[] = []
  private readonly dyed: MeshStandardMaterial[] = []
  private readonly body = new Group()
  readonly aura: Sprite
  /** Vũng sáng dưới chân khi đang chuỗi dài. */
  private readonly pool: Mesh<PlaneGeometry, MeshBasicMaterial>
  private heat = 0
  constructor(private readonly look: Look, private readonly fx: Fx) {
    this.aura = new Sprite(new SpriteMaterial({ map: fx.dot, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, color: new Color(look.bolt) }))
    this.aura.position.set(0, 0.95, -0.5)
    this.pool = new Mesh(new PlaneGeometry(3, 2), new MeshBasicMaterial({ map: fx.dot, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }))
    this.pool.rotation.x = -Math.PI / 2
    this.pool.position.set(0, 0.03, 0.1)
    this.root.add(this.body, this.aura, this.pool)
  }
  async load() {
    const suit = this.look.suit && has3D(`suit-${this.look.suit}`) ? `suit-${this.look.suit}` : null
    const own: Model | null = suit ? await loadModel(suit, ['scarf', 'cloak', 'back']) : null
    const base = !own || !own.parts['cloak'] || !own.parts['hood'] || !own.parts['stamp'] ? await loadModel('player', ['scarf', 'cloak']) : null
    this.body.clear()
    for (const k of ['back', 'scarf', 'cloak', 'stamp', 'hood'] as const) {
      const from = own?.parts[k] ?? (own && k === 'scarf' ? undefined : base?.parts[k])
      if (!from) continue
      const m = from.clone()
      if (!own?.parts[k] && !own && this.look[k === 'hood' ? 'cloak' : (k as 'cloak' | 'scarf' | 'stamp')] !== 'none') {
        // Mỗi món một màu: chép chất liệu ra để nhuộm riêng, ảnh thì vẫn dùng chung.
        const old = from.material as MeshStandardMaterial
        const mat = old.clone()
        mat.onBeforeCompile = old.onBeforeCompile
        mat.color = tint(this.look[k === 'hood' ? 'cloak' : (k as 'cloak' | 'scarf' | 'stamp')])
        m.material = mat
        this.dyed.push(mat)
      }
      this.parts[k] = m
      this.body.add(m)
    }
    this.skins = [own?.skin, base?.skin].filter((s) => s !== undefined)
    for (const s of this.skins) { s.u.melt.value = 0; s.u.flash.value.setScalar(0); s.u.mood.value.setRGB(1, 1, 1); s.u.rim.value.setScalar(0) }
  }
  get winged() { return !!this.parts['back'] }
  heart = () => this.root.localToWorld(new Vector3(0.12, 0.6, 0.2))
  hand = () => this.root.localToWorld(new Vector3(0.5, 0.75, 0.3))
  /** Trúng đòn thì ửng đỏ, không loé trắng: loé trắng là mất hết hình bộ đồ. */
  flash(power: number) { for (const s of this.skins) s.u.flash.value.setRGB(power, power * 0.08, power * 0.14) }
  update(t: number, dt: number, combo: number, calm: boolean) {
    const { swing, hurt, kneel } = this.pose
    const { back, cloak, hood, scarf, stamp } = this.parts
    const breath = Math.sin(t * 2)
    for (const s of this.skins) s.u.wind.value += dt * (1.6 + swing * 4)
    const at = (m: Mesh | undefined, x: number, y: number, z = 0) => m?.position.set(x * U, -y * U, z)
    this.body.rotation.set(swing * 0.2 - hurt * 0.3 + kneel * 0.32, 0.18 + swing * 0.5 - hurt * 0.2, hurt * 0.12 - swing * 0.08)
    this.body.position.set(swing * 0.16 - hurt * 0.2, 0, -swing * 0.25 + hurt * 0.1)
    if (cloak) { at(cloak, 0, -6); cloak.scale.set(1 + breath * 0.012, (1 - breath * 0.012) * (1 - kneel * 0.22), 1 + breath * 0.012) }
    if (hood) { at(hood, 0, -92 + breath * 1.2 + kneel * 26); hood.rotation.set(kneel * 0.5 - hurt * 0.3, Math.sin(t * 0.6) * 0.1, hurt * 0.24 - swing * 0.12) }
    if (scarf) { at(scarf, 0, -86 + breath + kneel * 24); scarf.rotation.set(0, 0, Math.sin(t * 3.1) * -0.12 + swing * 0.35) }
    if (back) { at(back, 0, -70 + breath * 1.8 + kneel * 26); back.rotation.set(0, 0, 0); back.scale.set(1 + Math.sin(t * 2.2) * 0.03 + swing * 0.14, 1 + breath * 0.015, 1) }
    if (stamp) {
      at(stamp, 12 + swing * 14, -62 + breath * 1.6 + kneel * 30 - swing * 16, 0.4)
      const arc = swing > 0 ? Math.sin(swing * Math.PI) : 0
      stamp.rotation.set(-arc * 1.4 + swing * 0.5, -swing * 0.4, 0.28 - breath * 0.03 + arc * 1.1 - swing * 0.7 - kneel * 0.9)
    }
    // Chuỗi dài: viền bộ đồ sáng lên, vũng sáng dưới chân và hai đốm lửa lượn quanh. Mọi thứ nằm ở rìa hoặc sau lưng, không che người.
    const gold = combo >= 10
    this.heat = damp(this.heat, gold ? 1 : combo >= 5 ? 0.6 : combo >= 3 ? 0.28 : 0, 5, dt)
    const pulse = calm ? 1 : 1 + Math.sin(t * 6) * 0.12
    HEAT.set(gold ? 0xffc857 : this.look.bolt)
    this.aura.material.color.copy(HEAT)
    this.aura.material.opacity = this.heat * 0.34 * pulse
    this.aura.scale.setScalar(2.4 + this.heat * 0.9)
    this.pool.material.color.copy(HEAT)
    this.pool.material.opacity = this.heat * 0.6 * pulse
    for (const s of this.skins) s.u.rim.value.copy(HEAT).multiplyScalar(this.heat * 2.6 * pulse * (1 - hurt))
    if (combo < 5 || calm) return
    for (let i = 0; i < (gold ? 3 : 2); i++) {
      const a = t * 4.2 + (i * Math.PI * 2) / (gold ? 3 : 2), z = Math.sin(a) * 0.55
      // Lượn ra trước thì hạ xuống ngang chân, vòng ra sau mới bay cao.
      const y = z > 0 ? 0.12 : 0.12 - z * 1.9
      this.fx.spark(this.root.localToWorld(SPOT.set(Math.cos(a) * 0.72, y, z)), HOT.copy(HEAT).multiplyScalar(2.2), RISE, 0.32, 0.2)
    }
    if (Math.random() < dt * 14) this.fx.spark(this.root.localToWorld(SPOT.set((Math.random() - 0.5) * 1.1, Math.random() * 0.5, -0.35)), HOT.copy(HEAT).multiplyScalar(2.4), RISE, 1, 0.13)
  }
  dispose() { this.aura.material.dispose(); this.pool.geometry.dispose(); this.pool.material.dispose(); for (const m of this.dyed) m.dispose() }
}

const HEAT = new Color(), HOT = new Color(), SPOT = new Vector3(), RISE = new Vector3(0, 0.9, 0)

/** Lính bay: tượng đá có cánh, máy chuồn chuồn, tinh thể. */
export class Minion3D {
  readonly root = new Group()
  private parts!: Model['parts']
  private skin!: Skin
  constructor(private readonly place: string) { this.root.visible = false }
  async load() {
    const m = await loadModel(`minion-${this.place}`)
    this.parts = m.parts
    this.skin = m.skin
    this.root.add(...Object.values(m.parts))
  }
  reset() { this.skin.u.melt.value = 0; this.skin.u.flash.value.setScalar(0) }
  flash(v: number) { this.skin.u.flash.value.setScalar(v) }
  melt(v: number) { this.skin.u.melt.value = v }
  update(t: number, pull: number) {
    const { wingL, wingR, body, eye } = this.parts
    const flap = Math.sin(t * 13)
    if (wingL) { wingL.position.set(-0.12, 0, 0); wingL.rotation.set(0, flap * 0.7, -flap * 0.3) }
    if (wingR) { wingR.position.set(0.12, 0, 0); wingR.rotation.set(0, -flap * 0.7, flap * 0.3) }
    body?.position.set(0, 0, 0)
    body?.scale.setScalar(1 + pull * 0.08 + Math.sin(t * 5.4) * 0.02)
    eye?.position.set(-0.03, 0, 0.02)
    this.root.rotation.set(pull * 0.2, -0.35 + Math.sin(t * 1.1) * 0.15, -Math.sin(t * 1.4) * 0.08 + pull * 0.16)
  }
}
