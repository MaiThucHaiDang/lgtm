import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, Points, Quaternion, ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, TetrahedronGeometry, Vector3, Euler } from 'three'
import { type Clock, ease } from './clock'

const MAX = 700
const SHARDS = 140
const FONT = '800 96px "JetBrains Mono", monospace'

/** Chấm sáng mềm dùng cho hạt, quầng và sao. */
function softDot() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, '#fff')
  r.addColorStop(0.25, 'rgba(255,255,255,.65)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new CanvasTexture(c)
}
export interface Orb extends Group { color(c: number): void; drop(): void }
export interface Emit { speed?: number; up?: number; life?: number; size?: number; gravity?: number; cone?: Vector3; drag?: number }

/** Mọi hiệu ứng của sân khấu 3D. Hạt gom vào một lần vẽ, mảnh vỡ gom vào một lần vẽ khác. */
const RING_V = 'varying vec2 v; void main() { v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
// Vành sắc ở mép ngoài, nhạt dần vào trong như sóng xung kích.
const RING_F = 'uniform vec3 color; uniform float power, thin; varying vec2 v; void main() { float r = length(v) - 1.; float edge = exp(-r * r / (thin * thin * .25)); float wake = r < 0. ? exp(r / (thin * 3.)) * .28 : 0.; gl_FragColor = vec4(color * (edge + wake) * power, 1.); }'

export class Fx {
  readonly root = new Group()
  readonly dot = softDot()
  private readonly pos = new Float32Array(MAX * 3)
  private readonly col = new Float32Array(MAX * 3)
  private readonly size = new Float32Array(MAX)
  private readonly vel = new Float32Array(MAX * 3)
  private readonly life = new Float32Array(MAX)
  private readonly full = new Float32Array(MAX)
  private readonly big = new Float32Array(MAX)
  private readonly grav = new Float32Array(MAX)
  private readonly drag = new Float32Array(MAX)
  private readonly points: Points<BufferGeometry, ShaderMaterial>
  private next = 0
  private readonly bits: InstancedMesh
  private readonly bit = Array.from({ length: SHARDS }, () => ({ p: new Vector3(0, -99, 0), v: new Vector3(), r: new Euler(), w: new Vector3(), s: 0, t: 0 }))
  private bitNext = 0
  private loose: { o: Mesh; v: Vector3; w: Vector3; t: number }[] = []
  private tags: { sprite: Sprite; at: Object3D | undefined }[] = []
  private readonly m = new Matrix4()
  private readonly q = new Quaternion()

  constructor(private readonly clock: Clock, private readonly calm: boolean) {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage))
    g.setAttribute('color', new BufferAttribute(this.col, 3).setUsage(DynamicDrawUsage))
    g.setAttribute('size', new BufferAttribute(this.size, 1).setUsage(DynamicDrawUsage))
    this.points = new Points(g, new ShaderMaterial({
      uniforms: { map: { value: this.dot }, scale: { value: 800 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexColors: true,
      vertexShader: 'attribute float size; uniform float scale; varying vec3 c; void main() { c = color; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = size * scale / -v.z; }',
      fragmentShader: 'uniform sampler2D map; varying vec3 c; void main() { gl_FragColor = vec4(c * texture2D(map, gl_PointCoord).a, 1.); }',
    }))
    this.points.frustumCulled = false
    this.bits = new InstancedMesh(new TetrahedronGeometry(0.1), new MeshStandardMaterial({ roughness: 0.25, metalness: 0.6, emissiveIntensity: 1.5 }), SHARDS)
    this.bits.frustumCulled = false
    this.bits.castShadow = true
    for (let i = 0; i < SHARDS; i++) { this.bits.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.bits.setColorAt(i, new Color(1, 1, 1)) }
    this.root.add(this.points, this.bits)
  }
  set pixelScale(v: number) { this.points.material.uniforms['scale']!.value = v }

  spark(at: Vector3, color: Color, v: Vector3, life: number, size: number, gravity = 0, drag = 0) {
    const i = this.next
    this.next = (i + 1) % MAX
    at.toArray(this.pos, i * 3)
    v.toArray(this.vel, i * 3)
    color.toArray(this.col, i * 3)
    this.life[i] = this.full[i] = life
    this.big[i] = size
    this.grav[i] = gravity
    this.drag[i] = drag
  }
  burst(at: Vector3, color: number, count: number, o: Emit = {}) {
    const c = new Color(color).multiplyScalar(3.2)
    const v = new Vector3()
    const p = new Vector3()
    for (let i = 0, n = this.calm ? Math.ceil(count / 3) : count; i < n; i++) {
      v.randomDirection().multiplyScalar((o.speed ?? 3.4) * (0.25 + Math.random()))
      if (o.cone) v.addScaledVector(o.cone, (o.speed ?? 3.4) * (0.6 + Math.random()))
      v.y += o.up ?? 0.8
      this.spark(p.copy(at).addScaledVector(v, 0.02), c, v, (o.life ?? 0.55) * (0.5 + Math.random()), (o.size ?? 0.17) * (0.5 + Math.random()), o.gravity ?? 6, o.drag ?? 1.6)
    }
  }
  /** Mảnh vỡ có khối, rơi xuống sàn thì nảy. */
  shards(at: Vector3, color: number, count: number, power = 4, push?: Vector3) {
    const c = new Color(color)
    for (let i = 0, n = this.calm ? Math.ceil(count / 3) : count; i < n; i++) {
      const b = this.bit[this.bitNext]!
      this.bits.setColorAt(this.bitNext, c)
      this.bitNext = (this.bitNext + 1) % SHARDS
      b.p.copy(at)
      b.v.randomDirection().multiplyScalar(power * (0.3 + Math.random()))
      b.v.y += 2.4
      if (push) b.v.add(push)
      b.v.z += 1
      b.w.randomDirection().multiplyScalar(12)
      b.s = 0.4 + Math.random() * 1.3
      b.t = 1 + Math.random() * 0.8
    }
    this.bits.instanceColor!.needsUpdate = true
  }
  /** Một mảnh giáp thật rời khỏi boss. */
  debris(o: Mesh) {
    const c = new Mesh(o.geometry, o.material as Material)
    o.matrixWorld.decompose(c.position, c.quaternion, c.scale)
    c.castShadow = true
    this.root.add(c)
    const side = c.position.x < 0 ? -1 : 1
    this.loose.push({ o: c, v: new Vector3(side * (1.4 + Math.random() * 1.6), 3.4 + Math.random() * 1.4, 1.6 + Math.random()), w: new Vector3((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 6, -side * 4), t: 1.7 })
    this.shards(c.position, 0xffffff, 8, 3)
  }
  ring(at: Vector3, color: number, size: number, ms: number, flat = false) {
    const u = { color: { value: new Color(color) }, power: { value: 1 }, thin: { value: 0.1 } }
    const m = new Mesh(new PlaneGeometry(2.6, 2.6), new ShaderMaterial({ uniforms: u, transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: flat, side: DoubleSide, vertexShader: RING_V, fragmentShader: RING_F }))
    m.position.copy(at)
    if (flat) { m.rotation.x = -Math.PI / 2; m.position.y = 0.03 }
    this.root.add(m)
    void this.clock.run(ms, (k) => { m.scale.setScalar(0.1 + ease.out(k) * size); u.power.value = (1 - k) ** 1.5 * 1.5; u.thin.value = 0.09 - 0.055 * k }).then(() => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose() })
  }
  /** Vệt chém: một nét sáng mảnh kéo dài thật nhanh rồi tắt. */
  slash(at: Vector3, color: number, length: number, angle: number, ms: number) {
    const s = new Sprite(new SpriteMaterial({ map: this.dot, color: new Color(color).multiplyScalar(3), blending: AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, rotation: angle }))
    s.position.copy(at)
    s.renderOrder = 12
    this.root.add(s)
    void this.clock.run(ms, (k) => { s.scale.set(length * ease.out(Math.min(1, k * 2.5)), 0.34 * (1 - k), 1); s.material.opacity = 1 - k * k }).then(() => { s.removeFromParent(); s.material.dispose() })
  }
  private sprite(text: string, color: string, stroke = '#070A14') {
    const c = document.createElement('canvas')
    let g = c.getContext('2d')!
    g.font = FONT
    c.width = Math.ceil(g.measureText(text).width) + 48
    c.height = 140
    g = c.getContext('2d')!
    g.font = FONT
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = 22
    g.strokeStyle = stroke
    g.strokeText(text, c.width / 2, 74)
    g.fillStyle = color
    g.fillText(text, c.width / 2, 74)
    const map = new CanvasTexture(c)
    map.colorSpace = SRGBColorSpace
    const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }))
    s.renderOrder = 20
    s.userData['ratio'] = c.width / c.height
    return s
  }
  /** Một ký tự đứng yên cho màn thắng. Ai gọi thì tự đặt chỗ. */
  glyph(text: string, color: string, size: number) { const s = this.sprite(text, color); this.fit(s, size * 1.25); return s }
  /** Tấm nền tối mềm mép, đặt sau dòng code lúc thắng cho dễ đọc. */
  plate(w: number, h: number) {
    const power = { value: 0 }
    const m = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
      uniforms: { power }, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float power; varying vec2 v; void main() { vec2 e = smoothstep(vec2(0.), vec2(.14, .38), min(v, 1. - v)); gl_FragColor = vec4(.004, .005, .014, e.x * e.y * power); }',
    }))
    m.renderOrder = 14
    return { mesh: m, power }
  }
  private drop(s: Sprite) { s.removeFromParent(); s.material.map?.dispose(); s.material.dispose() }
  private fit(s: Sprite, h: number) { s.scale.set(h * (s.userData['ratio'] as number), h, 1) }
  /** Chữ nảy lên rồi bay đi: sát thương, mã trả lời. */
  word(at: Vector3, text: string, color: string, size: number, ms = 900) {
    const s = this.sprite(text, color)
    s.position.copy(at)
    this.root.add(s)
    s.material.rotation = (Math.random() - 0.5) * 0.3
    void this.clock.run(ms, (k) => {
      const t = k * ms
      this.fit(s, size * (t < 110 ? 0.2 + (t / 110) * 1.05 : t < 200 ? 1.25 - ((t - 110) / 90) * 0.25 : 1))
      const f = Math.max(0, (k - 0.35) / 0.65)
      s.position.y = at.y + f * f * 0.8
      s.material.opacity = 1 - f ** 2
    }).then(() => this.drop(s))
  }
  /** Ký tự bay theo đường cong từ chỗ này sang chỗ kia. */
  async fly(char: string, from: Vector3, to: Vector3, color: number, ms: number) {
    const s = this.sprite(char, '#ffffff', `#${color.toString(16).padStart(6, '0')}`)
    this.root.add(s)
    const lift = 0.5 + Math.random() * 0.7
    const c = new Color(color).multiplyScalar(2)
    await this.clock.run(ms, (k) => {
      const e = k * k * 0.5 + k * 0.5
      s.position.lerpVectors(from, to, e)
      s.position.y += Math.sin(e * Math.PI) * lift
      s.material.rotation = (0.5 - e) * 0.9
      this.fit(s, 0.62)
      this.spark(s.position, c, new Vector3((Math.random() - 0.5) * 0.6, 0.2, 0), 0.35, 0.16)
    })
    this.drop(s)
  }
  labels(list: { text: string; at: Object3D | undefined }[]) {
    for (const t of this.tags) this.drop(t.sprite)
    this.tags = list.map(({ text, at }) => { const sprite = this.sprite(text, '#FFE6BF'); this.fit(sprite, 0.36); this.root.add(sprite); return { sprite, at } })
  }
  orb(color: number): Orb {
    const g = new Group() as unknown as Orb
    const glow = new Sprite(new SpriteMaterial({ map: this.dot, blending: AdditiveBlending, depthWrite: false, transparent: true }))
    const core = new Sprite(new SpriteMaterial({ map: this.dot, blending: AdditiveBlending, depthWrite: false, transparent: true, color: new Color(6, 6, 6) }))
    glow.scale.setScalar(0.9)
    core.scale.setScalar(0.34)
    g.add(glow, core)
    g.color = (c) => glow.material.color.set(c).multiplyScalar(2.4)
    g.drop = () => { g.removeFromParent(); glow.material.dispose(); core.material.dispose() }
    g.color(color)
    this.root.add(g)
    return g
  }
  /** Con dấu LGTM khổng lồ đập từ trên xuống. */
  seal(color = '#3CF2B0') {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 300
    const g = c.getContext('2d')!
    g.strokeStyle = g.fillStyle = color
    g.lineWidth = 16
    g.beginPath()
    g.roundRect(20, 20, 600, 260, 26)
    g.stroke()
    g.lineWidth = 5
    g.beginPath()
    g.roundRect(44, 44, 552, 212, 14)
    g.stroke()
    g.font = '800 170px "JetBrains Mono", monospace'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('LGTM', 320, 158)
    const map = new CanvasTexture(c)
    map.colorSpace = SRGBColorSpace
    const m = new Mesh(new PlaneGeometry(3.2, 1.5), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, color: new Color(2.2, 2.2, 2.2) }))
    m.renderOrder = 15
    m.rotation.z = 0.12
    this.root.add(m)
    return m
  }
  update(dt: number, wind = 0) {
    const { pos, vel, life } = this
    for (let i = 0; i < MAX; i++) {
      if (life[i]! <= 0) { this.size[i] = 0; continue }
      life[i]! -= dt
      const d = Math.exp(-this.drag[i]! * dt)
      vel[i * 3]! *= d
      vel[i * 3 + 1] = vel[i * 3 + 1]! * d - this.grav[i]! * dt
      vel[i * 3 + 2]! *= d
      pos[i * 3]! += (vel[i * 3]! + wind) * dt
      pos[i * 3 + 1]! += vel[i * 3 + 1]! * dt
      pos[i * 3 + 2]! += vel[i * 3 + 2]! * dt
      if (this.grav[i]! > 0 && pos[i * 3 + 1]! < 0.03) { pos[i * 3 + 1] = 0.03; vel[i * 3 + 1]! *= -0.4 }
      const k = Math.max(0, life[i]! / this.full[i]!)
      this.size[i] = this.big[i]! * (this.grav[i]! > 0 ? Math.sqrt(k) : Math.sin(k * Math.PI))
    }
    for (const a of ['position', 'color', 'size']) this.points.geometry.getAttribute(a)!.needsUpdate = true
    let moving = false
    for (const [i, b] of this.bit.entries()) {
      if (b.t <= 0) continue
      moving = true
      b.t -= dt
      b.v.y -= 11 * dt
      b.p.addScaledVector(b.v, dt)
      if (b.p.y < 0.05) { b.p.y = 0.05; b.v.y *= -0.45; b.v.x *= 0.7; b.v.z *= 0.7; b.w.multiplyScalar(0.6) }
      b.r.set(b.r.x + b.w.x * dt, b.r.y + b.w.y * dt, b.r.z + b.w.z * dt)
      this.bits.setMatrixAt(i, this.m.compose(b.p, this.q.setFromEuler(b.r), new Vector3().setScalar(b.s * Math.min(1, Math.max(0, b.t) * 3))))
    }
    if (moving) this.bits.instanceMatrix.needsUpdate = true
    this.loose = this.loose.filter((l) => {
      l.t -= dt
      l.v.y -= 11 * dt
      l.o.position.addScaledVector(l.v, dt)
      if (l.o.position.y < 0.25) { l.o.position.y = 0.25; l.v.y *= -0.38; l.v.x *= 0.6; l.v.z *= 0.6; l.w.multiplyScalar(0.5) }
      l.o.rotation.x += l.w.x * dt
      l.o.rotation.y += l.w.y * dt
      l.o.rotation.z += l.w.z * dt
      if (l.t < 0.4) l.o.scale.setScalar(Math.max(0.001, l.t / 0.4))
      if (l.t <= 0) l.o.removeFromParent()
      return l.t > 0
    })
    for (const [i, t] of this.tags.entries()) if (t.at) { t.at.getWorldPosition(t.sprite.position); t.sprite.position.y -= 0.58 + (i % 2) * 0.26; t.sprite.position.z += 0.8 }
  }
  dispose() {
    // Gom ra trước: vừa duyệt vừa gỡ thì danh sách con ngắn lại giữa chừng.
    const sprites: Sprite[] = []
    this.root.traverse((o) => { if (o instanceof Sprite) sprites.push(o) })
    for (const s of sprites) this.drop(s)
    this.points.geometry.dispose()
    this.points.material.dispose()
    this.bits.dispose()
    this.dot.dispose()
  }
}
