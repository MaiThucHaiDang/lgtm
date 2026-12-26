import { Color, DirectionalLight, Group, HemisphereLight, type Material, Mesh, MeshBasicMaterial, NoToneMapping, PCFShadowMap, PerspectiveCamera, PointLight, Scene, SphereGeometry, Sprite, SRGBColorSpace, Texture, Vector3, WebGLRenderer, type WebGLRenderTarget } from 'three'
import { lookOf, type Look } from '../content/shop'
import type { Level, PipeItem, World } from '../content/schema'
import type { BattleFx } from '../engine/battle'
import type { PipeRun } from '../engine/pipeline'
import { Hero3D, Minion3D } from './actors'
import { Clock, ease } from './clock'
import { Fx, type Orb } from './fx'
import { ORBIT, orbitAt } from '../arena/orbit'
import { trimModels } from './models'
import { studio } from './studio'
import { MOODS, Place3D } from './place'
import { Post } from './post'
import { damp, makeRig, type Rig3D } from './rigs'

export interface Arena3DOptions { level: Level; world: World; calm: boolean; shake: boolean; look?: Look; cue: (name: string, step?: number) => void }
const RED = 0xff4d6d, GOLD = 0xffc857
const TINTS: Record<World['scene'], [number, number, number]> = { castle: [0xffffff, 0xffb0d8, 0xff8a9c], reactor: [0xffffff, 0xffb48a, 0xff7a6a], cavern: [0xffffff, 0xffa8c8, 0xff7a90] }
const hex = (c: string) => parseInt(c.slice(1), 16)
const FOV = 26
/** Boss cao chừng 4,2 mét; khung hình lúc đứng yên phải chứa ngần này. */
const NEED_W = 7.1, NEED_H = 5.5

/** Mức hình: máy yếu thì tự hạ, từ nét nhất xuống. */
const LEVELS = [
  { dpr: 2, samples: 4, shadow: 2048 },
  { dpr: 1.6, samples: 4, shadow: 1024 },
  { dpr: 1.25, samples: 2, shadow: 1024 },
  { dpr: 1, samples: 0, shadow: 512 },
  { dpr: 0.75, samples: 0, shadow: 512 },
] as const
const REMEMBER = 'lgtm-3d-level'

/** Sân khấu 3D thời gian thực. Nhận đúng những lệnh mà `ArenaScene` nhận, nên giao diện không cần biết đang chạy bản nào. */
export class Arena3D {
  private readonly gl: WebGLRenderer
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.5, 80)
  private readonly post: Post
  private readonly clock = new Clock()
  private readonly fx: Fx
  private readonly place: Place3D
  private readonly boss: Rig3D
  private readonly hero: Hero3D
  private readonly minion: Minion3D
  private readonly bolt: Orb
  private readonly spikes = new Group()
  /** Ký tự bay quanh đòn, đổi theo kiểu câu. */
  private readonly orbit = new Group()
  private readonly lamp = new PointLight(0xffffff, 0, 14, 1.6)
  private readonly blast = new PointLight(0xffffff, 0, 18, 1.6)
  private readonly sun: DirectionalLight
  private env: WebGLRenderTarget | null = null
  private raf = 0
  private last = 0
  private level = 1
  private slowFrames = 0
  private alive = true

  private tension = 0
  private charging = false
  private combo = 0
  private minionOn = false
  private stepAside = false
  private awayNow = 1
  private readonly eye = new Vector3(0, 2.1, 13)
  private readonly rest = { x: 0, y: 2.1, z: 13 }
  /** Máy quay: các núm được tween, còn mỗi khung hình thì trộn lại. */
  private readonly cam = { push: 0, side: 0, up: 0, look: 0, roll: 0, shake: 0 }
  private readonly bossHome = new Vector3(0.35, 0, 0)
  private readonly heroHome = new Vector3(-2.4, 0, 1.5)
  private readonly minionAt = new Vector3(0.6, 2.2, 1.4)
  private readonly boltFrom = new Vector3()
  private boltFree = false
  /** Câu thứ mấy: đòn của câu cũ còn đang diễn mà câu mới đã lên thì thôi, đừng giật mất đòn của câu mới. */
  private asked = 0
  private finale: { w: number; group: Group } | null = null
  /** Đèn riêng rọi người chơi: ấm lúc thắng, đỏ thẫm lúc gục. */
  private readonly spot = { power: 0, sun: 1, party: 0 }
  private sunPower = 0
  readonly ready: Promise<void>
  currentKind = 'parry'

  constructor(private readonly parent: HTMLElement, private readonly o: Arena3DOptions) {
    this.gl = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false, depth: false })
    this.gl.outputColorSpace = SRGBColorSpace
    this.gl.toneMapping = NoToneMapping
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = PCFShadowMap
    this.gl.setClearColor(0x05060f)
    this.gl.domElement.style.cssText = 'display:block;width:100%;height:100%'
    parent.append(this.gl.domElement)
    this.level = this.firstLevel()
    this.post = new Post(this.gl, LEVELS[this.level]!.samples)
    this.fx = new Fx(this.clock, o.calm)
    this.scene.add(this.fx.root)

    const place = o.world.scene
    const M = MOODS[place]
    this.place = new Place3D(place)
    this.scene.add(this.place.root)
    // Đèn chính trước trên bên trái, hai đèn ven màu cảnh ở sau lưng, trời và đất hắt nhẹ.
    this.sun = new DirectionalLight(M.key, M.keyPower)
    this.sunPower = M.keyPower
    this.sun.position.set(-3.2, 7.5, 7)
    this.sun.target.position.set(-0.3, 1.2, 0)
    this.sun.castShadow = true
    const s = this.sun.shadow
    Object.assign(s.camera, { left: -5, right: 5, top: 5.4, bottom: -3.4, near: 1, far: 22 })
    s.bias = -0.0006
    s.normalBias = 0.03
    s.radius = 3
    const rim = (color: number, x: number) => { const l = new DirectionalLight(color, M.rim); l.position.set(x, 3.4, -5); l.target.position.set(0, 2, 0); this.scene.add(l, l.target) }
    rim(M.rimL, -7)
    rim(M.rimR, 7)
    this.scene.add(this.sun, this.sun.target, new HemisphereLight(M.sky, M.ground, M.fill), this.lamp, this.blast)
    this.lamp.position.set(0, 2, 2)

    const params = import.meta.env.DEV ? new URLSearchParams(location.search).get('rig') : null
    const stage = { clock: this.clock, fx: this.fx, calm: o.calm, cue: o.cue }
    this.boss = makeRig(params ?? o.level.boss.rig, stage)
    this.hero = new Hero3D(o.look ?? lookOf(undefined), this.fx)
    this.minion = new Minion3D(place)
    this.scene.add(this.boss.root, this.hero.root, this.minion.root)
    this.bolt = this.fx.orb(RED)
    this.bolt.visible = false
    const spike = new Mesh(new SphereGeometry(0.2, 6, 4), new MeshBasicMaterial({ color: new Color(5, 2, 2.4), wireframe: true, transparent: true, opacity: 0.75 }))
    this.spikes.add(spike)
    this.bolt.add(this.spikes, this.orbit)

    this.ready = this.load()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(parent)
    document.addEventListener('visibilitychange', this.onHide)
  }
  private readonly observer: ResizeObserver
  private readonly onHide = () => { this.last = 0 }

  private firstLevel() {
    const kept = Number(localStorage.getItem(REMEMBER) ?? NaN)
    if (kept >= 0 && kept < LEVELS.length) return kept
    return matchMedia('(pointer: coarse)').matches ? 2 : 1
  }

  private async load() {
    await Promise.all([this.boss.load(), this.hero.load(), this.minion.load(), this.place.load(), document.fonts?.load('800 96px "JetBrains Mono"')])
    if (!this.alive) return
    this.light()
    this.boss.setMood(0xffffff)
    this.resize()
    // Dịch shader và đẩy ảnh lên GPU trước, để cảnh ra mắt không khựng.
    this.boss.root.visible = this.minion.root.visible = this.bolt.visible = true
    // Dịch đúng bản shader cho ảnh đích của hậu kỳ, không phải cho màn hình; ảnh thì mỗi khung đẩy một tấm.
    this.gl.setRenderTarget(this.post.target3d)
    const compiled = this.gl.compileAsync(this.scene, this.camera)
    this.gl.setRenderTarget(null)
    await compiled
    if (!this.alive) return
    for (const t of this.maps()) { this.gl.initTexture(t); await new Promise(requestAnimationFrame); if (!this.alive) return }
    this.frame(16)
    this.boss.root.visible = this.minion.root.visible = this.bolt.visible = false
    this.raf = requestAnimationFrame(this.loop)
  }

  private light() {
    this.env = studio(this.gl, this.place.mood)
    this.scene.environment = this.env.texture
    this.scene.environmentIntensity = 0.5
  }

  private resize() {
    if (!this.alive) return
    const w = Math.max(1, this.parent.clientWidth), h = Math.max(1, this.parent.clientHeight)
    const q = LEVELS[this.level]!
    const dpr = Math.min(window.devicePixelRatio || 1, q.dpr)
    this.gl.setPixelRatio(1)
    const [pw, ph] = [Math.round(w * dpr), Math.round(h * dpr)]
    this.gl.setSize(pw, ph, false)
    this.post.resize(pw, ph, q.samples)
    if (this.sun.shadow.mapSize.x !== q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null }
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const tan = Math.tan((FOV / 2) * (Math.PI / 180))
    const z = Math.max(NEED_H / 2 / tan, NEED_W / 2 / (tan * this.camera.aspect))
    const [vh, vw] = [2 * z * tan, 2 * z * tan * this.camera.aspect]
    // Sàn chiếm phần dưới khung: chân boss cách mép dưới khoảng một phần tám.
    this.rest.z = z
    this.rest.y = vh / 2 - vh * 0.125
    this.fx.pixelScale = ph / (2 * tan)
    const wide = vw / vh
    this.bossHome.x = this.stepAside && wide > 1.25 ? -vw * 0.06 : vw * 0.11
    this.heroHome.set(-vw * (this.hero.winged ? 0.27 : 0.31), 0, 1.5)
    this.hero.root.scale.setScalar(1.42)
    this.minionAt.set(vw * 0.02, Math.min(2.3, vh * 0.42), 1.5)
    this.place.frame(new Vector3(0, this.rest.y, z), vw, vh)
    if (this.finale) this.finale.group.scale.setScalar(Math.min(1, (this.lineRoom() * 0.84) / this.finale.w))
  }

  /** Bề ngang nhìn thấy ở chỗ dòng code đứng; chỗ đó gần máy quay hơn sàn nên hẹp hơn. */
  private lineRoom() { return 2 * (this.rest.z * 0.97 - LINE_Z) * Math.tan((FOV * Math.PI) / 360) * this.camera.aspect }

  // ── Mỗi khung hình ───────────────────────────────────────────────

  private readonly loop = (now: number) => {
    if (!this.alive) return
    this.raf = requestAnimationFrame(this.loop)
    const gap = this.last ? now - this.last : 16
    this.last = now
    this.watch(gap)
    this.frame(gap)
  }
  /** Mọi tấm ảnh các chất liệu trong cảnh đang dùng. */
  private maps(): Set<Texture> {
    const out = new Set<Texture>()
    const add = (v: unknown) => { if (v instanceof Texture && v.image) out.add(v) }
    this.scene.traverse((o) => {
      const m = o instanceof Mesh ? (o.material as Material & { uniforms?: Record<string, { value: unknown }> }) : null
      if (!m) return
      Object.values(m).forEach(add)
      for (const u of Object.values(m.uniforms ?? {})) add(u.value)
    })
    return out
  }
  /** Chậm liền một giây rưỡi thì hạ một mức; nhớ lại cho lần sau. */
  private watch(gap: number) {
    // Khoảng nghỉ dài là do ẩn tab; còn khung vài trăm mili giây là máy quá yếu, càng phải hạ.
    if (gap > 3000) return
    if (gap > 24) this.slowFrames += Math.min(gap, 400); else this.slowFrames = Math.max(0, this.slowFrames - gap * 1.5)
    if (this.slowFrames > 1500 && this.level < LEVELS.length - 1) {
      this.level++
      this.slowFrames = 0
      localStorage.setItem(REMEMBER, String(this.level))
      this.resize()
    }
  }

  private frame(ms: number) {
    const dt = this.clock.tick(ms)
    const { t } = this.clock
    const { pose, root } = this.boss
    const calm = this.o.calm
    pose.telegraph = damp(pose.telegraph, this.charging && !this.minionOn ? this.tension : 0, 6, dt)
    this.awayNow = damp(this.awayNow, pose.away, 4, dt)
    const k = (0.6 + pose.enter * 0.4) * (1 - this.awayNow * 0.12)
    root.scale.setScalar(k)
    root.position.set(this.bossHome.x + this.awayNow * 0.5, -(1 - pose.enter) * 1.6 + (root.visible ? 0 : 0), -this.awayNow * 1.7)
    root.rotation.y = this.boss.yaw
    // Mắt nhìn theo người chơi.
    this.boss.update(dt, [-0.75 + Math.sin(t * 0.5) * 0.08, 0.35])
    this.hero.root.position.copy(this.heroHome)
    this.hero.update(t, dt, this.combo, calm)
    this.updateMinion(t, dt)
    this.updateBolt(t, dt)
    if (!calm && Math.random() < dt * 9) this.dust()
    this.fx.update(dt)

    this.blast.intensity *= Math.exp(-dt * 7)
    const boltLight = this.bolt.visible ? 5 + this.tension * 11 : this.spot.power
    this.sun.intensity = this.sunPower * this.spot.sun
    if (this.spot.power > 0 && !this.bolt.visible) this.lamp.position.copy(this.heroHome).add(HALO)
    if (this.spot.party > 0 && Math.random() < dt * 34 * this.spot.party) this.petal()
    this.lamp.intensity = damp(this.lamp.intensity, boltLight, 14, dt)
    if (this.bolt.visible) this.lamp.position.copy(this.bolt.position)
    const strong = this.blast.intensity > this.lamp.intensity ? this.blast : this.lamp
    this.place.light(strong.position, LIGHT.copy(strong.color).multiplyScalar(strong.intensity * 0.09))

    this.moveCamera(t, dt, ms)
    const { u } = this.post
    u.time.value = t % 10
    u.split.value *= Math.exp(-ms / 90)
    u.blur.value *= Math.exp(-ms / 110)
    u.flash.value.multiplyScalar(Math.exp(-ms / 90))
    this.post.render(this.scene, this.camera)
  }

  /** Giấy vụn sáng rơi lúc ăn mừng. */
  private petal() {
    const w = this.rest.z * 0.5
    this.fx.spark(P1.set((Math.random() - 0.5) * w, this.rest.y * 2.1, -0.6 + Math.random() * 1.6), LIGHT.set([GOLD, this.color, 0xffffff][Math.floor(Math.random() * 3)]!).multiplyScalar(1.6), P2.set((Math.random() - 0.5) * 0.8, -1 - Math.random(), 0), 2.6 + Math.random(), 0.1 + Math.random() * 0.08)
  }
  private dust() {
    const w = this.rest.z * 0.55
    this.fx.spark(P1.set((Math.random() - 0.5) * w, Math.random() * 4, (Math.random() - 0.5) * 5), LIGHT.set(this.place.mood.glow).multiplyScalar(0.9), P2.set((Math.random() - 0.5) * 0.12, 0.1 + Math.random() * 0.12, 0), 5 + Math.random() * 3, 0.05 + Math.random() * 0.06)
  }

  private moveCamera(t: number, dt: number, ms: number) {
    const c = this.cam
    const drift = this.o.calm ? 0 : 1
    const x = this.rest.x + Math.sin(t * 0.21) * 0.34 * drift + c.side
    const y = this.rest.y + Math.sin(t * 0.17) * 0.12 * drift + c.up
    const z = this.rest.z * (1 - c.push)
    const rate = 1 - Math.exp(-9 * Math.max(dt, ms / 4000))
    this.eye.lerp(P1.set(x, Math.max(0.35, y), z), rate)
    this.camera.position.copy(this.eye)
    // Nhìn thẳng để cảnh nền khớp ảnh; tiến gần thì ngắm dần về phía boss.
    this.camera.lookAt(this.eye.x * 0.55 + c.look * this.bossHome.x, this.rest.y + (this.eye.y - this.rest.y) * 0.4 + c.look * 0.7, 0)
    this.camera.rotation.z += c.roll
    if (c.shake > 0.0005) {
      this.camera.position.x += (Math.random() - 0.5) * c.shake
      this.camera.position.y += (Math.random() - 0.5) * c.shake
      this.camera.rotation.z += (Math.random() - 0.5) * c.shake * 0.05
      c.shake *= Math.exp(-ms / 130)
    }
  }

  private updateMinion(t: number, dt: number) {
    const { root } = this.minion
    if (!root.visible) return
    const pull = this.charging && this.minionOn ? this.tension : 0
    if (this.minionOn) {
      root.position.x = damp(root.position.x, this.minionAt.x + Math.sin(t * 1.4) * 0.16 + pull * 0.24, 8, dt)
      root.position.y = damp(root.position.y, this.minionAt.y + Math.sin(t * 2.7) * 0.12, 8, dt)
      root.position.z = damp(root.position.z, this.minionAt.z + Math.cos(t * 1.1) * 0.2, 8, dt)
    }
    this.minion.update(t, pull)
  }

  private source = () => (this.minionOn ? this.minion.root.localToWorld(P2.set(-0.15, 0, 0.3)).clone() : this.boss.mouth())
  private target = () => (this.minionOn ? this.minion.root.position.clone() : this.boss.center())

  private updateBolt(t: number, dt: number) {
    if (!this.bolt.visible) return
    this.spikes.rotation.set(t * 2, t * (1.5 + this.tension * 7), t)
    const ring = this.orbit.children
    for (const [i, s] of ring.entries()) { const p = orbitAt(i, ring.length, t, this.tension); s.position.set(p.x * 0.95, p.y * 0.95, p.z * 0.95) }
    if (!this.charging || this.boltFree) return
    const k = this.tension
    const travel = Math.max(0, (k - 0.25) / 0.75) ** 1.7 * 0.62
    this.bolt.position.lerpVectors(this.source(), this.hero.heart(), travel)
    this.bolt.position.y += Math.sin(travel * Math.PI) * 0.35
    this.bolt.scale.setScalar(0.55 + k * 0.85 + Math.sin(t * 17) * 0.03 * (1 + k * 2))
    if (Math.random() < dt * (14 + k * 50)) this.fx.spark(P1.copy(this.bolt.position).add(P2.randomDirection().multiplyScalar(0.7)), LIGHT.set(RED).multiplyScalar(2), P2.multiplyScalar(-1.6), 0.4, 0.13)
  }

  // ── Lệnh từ giao diện ────────────────────────────────────────────

  aside(on: boolean) { this.stepAside = on; if (this.place) this.resize() }
  setTension(v: number) { this.tension = v }
  setCombo(v: number) { this.combo = v }
  previewOrder(items: PipeItem[] | null) { this.boss.pipeline(items) }

  private shake(amount: number) { if (this.o.shake && !this.o.calm) this.cam.shake = Math.max(this.cam.shake, amount) }
  private flash(color: number, power: number) { if (!this.o.calm) this.post.u.flash.value.set(color).multiplyScalar(power) }
  private boom(at: Vector3, color: number, power: number) { this.blast.position.copy(at); this.blast.position.z += 0.8; this.blast.color.set(color); this.blast.intensity = power }
  private veil(to: number, ms: number) { void this.clock.tween(this.post.u.veil, { value: to }, ms) }

  async playIntro() {
    const { pose, root } = this.boss
    pose.away = this.awayNow = 0
    root.visible = true
    this.post.u.veil.value = 0.85
    this.veil(0, 1300)
    this.o.cue('rumble')
    if (!this.o.calm) {
      // Máy quay từ sát sàn, gần boss, lượn ra chỗ đứng thường ngày.
      Object.assign(this.cam, { push: 0.42, side: 1.5, up: -1.2, look: 1 })
      this.eye.set(this.rest.x + 1.5, 0.5, this.rest.z * 0.58)
      void this.clock.tween(this.cam, { push: 0, side: 0, up: 0, look: 0 }, 2100, { ease: ease.inOut, delay: 350 })
    }
    void this.clock.tween(pose, { enter: 1 }, 1100)
    this.fx.ring(P1.set(this.bossHome.x, 0, 0), hex(this.o.world.accent[0]), 4, 1200, true)
    await this.clock.wait(950)
    this.roar()
  }
  skipIntro() { this.boss.root.visible = true; this.boss.pose.enter = 1; this.awayNow = this.boss.pose.away }

  roar() {
    const { pose } = this.boss
    this.o.cue('roar')
    void this.clock.tween(pose, { jaw: 1 }, 140, { back: 420 })
    void this.clock.tween(pose, { telegraph: 1 }, 200)
    this.shake(0.16)
    const at = this.boss.mouth()
    this.fx.ring(at, hex(this.o.world.accent[0]), 3, 620)
    this.fx.burst(at, hex(this.o.world.accent[1]), 34, { speed: 4.5, gravity: 1 })
    this.boom(at, hex(this.o.world.accent[0]), 18)
    if (!this.o.calm) { this.post.u.blur.value = 0.12; void this.clock.tween(this.cam, { push: 0.09, look: 0.4 }, 260, { back: 300 }) }
  }

  play(fx: BattleFx, run: PipeRun | null) {
    const heart = () => this.hero.heart()
    switch (fx.type) {
      case 'banner':
        this.previewOrder(null)
        this.boss.pose.away = fx.stage === 'minions' ? 1 : 0
        if (fx.stage === 'boss') {
          this.dropMinion()
          this.recolor(fx.index)
          this.clock.after(500, () => this.roar())
        }
        break
      case 'ask':
        this.asked++
        this.setTension(0)
        if (this.boss.pose.away === 1) this.spawnMinion()
        this.previewOrder(null)
        this.dressBolt()
        this.bolt.color(RED)
        this.bolt.scale.setScalar(0.5)
        this.bolt.visible = true
        this.boltFree = false
        this.lamp.color.set(RED)
        this.charging = true
        this.o.cue('telegraph')
        break
      case 'hit': void this.strikeBack(fx, 'choice' in fx.answer ? fx.answer.choice : null, run); break
      case 'hurt': void this.takeHit(run); break
      case 'meter-full': this.fx.ring(heart(), GOLD, 2.4, 700); this.fx.ring(this.heroHome, GOLD, 2.6, 900, true); this.o.cue('meter'); break
      case 'overdrive-start': this.veil(0.42, 200); this.fx.ring(this.heroHome, GOLD, 4, 900, true); void this.clock.tween(this.cam, { push: 0.1, side: -0.5 }, 400); break
      case 'overdrive-key': if (fx.hit) this.fx.burst(this.hero.hand(), GOLD, 7, { speed: 2.4 }); break
      case 'overdrive-end': this.veil(0, 300); void this.clock.tween(this.cam, { push: 0, side: 0 }, 500); if (fx.success) this.slam(fx.damage); break
      case 'phase-break': this.clock.after(run ? 1500 : 420, () => this.phaseBreak(fx.index)); break
      case 'trick': this.quiet(); this.roar(); this.flash(RED, 0.12); break
      case 'thrown':
        if (fx.ok) {
          void this.clock.tween(this.hero.pose, { swing: 1 }, 80, { back: 40 })
          const to = this.target().add(new Vector3((Math.random() - 0.5), (Math.random() - 0.5), 0.3))
          void this.fx.fly('✉', this.hero.hand(), to, this.color, 260).then(() => { this.fx.burst(to, this.color, 16); this.fx.ring(to, this.color, 1.2, 300); this.boss.flash(0.12, 60); this.o.cue('hit', fx.index) })
        } else this.fx.burst(this.hero.hand(), RED, 14)
        break
      case 'trick-end': if (fx.damage > 0) this.slam(fx.damage); break
      case 'counter': this.quiet(); this.roar(); break
      case 'counter-end': if (fx.success) this.slam(fx.damage); break
      case 'item': this.fx.ring(heart(), GOLD, 2, 600); this.fx.burst(heart(), GOLD, 20, { up: 2.4, gravity: 0 }); this.o.cue('coin'); break
      case 'revive': this.fx.ring(this.heroHome, RED, 4, 900, true); this.fx.burst(heart(), RED, 40, { up: 3, gravity: 0 }); this.boom(heart(), RED, 14); this.relight(); this.o.cue('meter'); break
      case 'boss-down': this.quiet(); break
      case 'defeat': this.quiet(); this.fall(); break
    }
  }
  private get color() { return this.o.look?.bolt ?? 0x3cf2b0 }
  private dressBolt() {
    for (const s of this.orbit.children.slice()) if (s instanceof Sprite) { s.removeFromParent(); s.material.map?.dispose(); s.material.dispose() }
    const o = ORBIT[this.currentKind]
    if (o) this.orbit.add(...o.glyphs.map((g) => this.fx.glyph(g, o.color, 0.62)))
  }
  private quiet() { this.charging = false; this.bolt.visible = false }
  private recolor(i: number) { const c = TINTS[this.o.world.scene][i] ?? 0xffffff; this.boss.setMood(c); this.place.setMood(c) }

  private flyBolt(to: Vector3, ms: number, f = ease.in) {
    this.boltFree = true
    const from = this.boltFrom.copy(this.bolt.position).clone()
    const me = this.asked
    return this.clock.run(ms, (k) => {
      if (me !== this.asked) return
      this.bolt.position.lerpVectors(from, to, f(k))
      this.bolt.scale.setScalar(1.1)
      for (let i = 0; i < 2; i++) this.fx.spark(this.bolt.position, LIGHT.copy(this.lamp.color).multiplyScalar(2.6), P2.randomDirection().multiplyScalar(0.5), 0.35, 0.3)
    })
  }
  private async strikeBack(fx: Extract<BattleFx, { type: 'hit' }>, choice: string | null, run: PipeRun | null) {
    this.charging = false
    const me = this.asked
    if (run) { this.bolt.visible = false; await this.boss.runPipeline(run, this.hero.hand()); if (me !== this.asked) return }
    void this.clock.tween(this.hero.pose, { swing: 1 }, 130, { ease: ease.backIn, back: 60 })
    this.o.cue('swing')
    const at = this.hero.hand()
    if (!run) { await this.flyBolt(at, 130); if (me !== this.asked) return; this.shield(at) } else this.bolt.position.copy(at)
    this.bolt.visible = true
    this.o.cue('parry')
    const color = fx.crit ? GOLD : this.color
    this.fx.burst(at, color, 16)
    this.boom(at, color, 12)
    this.bolt.color(color)
    this.lamp.color.set(color)
    this.boss.showcase(this.currentKind, choice)
    const to = this.target()
    if (!this.o.calm) void this.clock.tween(this.cam, { push: fx.crit ? 0.13 : 0.06, look: 0.5, side: fx.crit ? 0.8 : 0.2, roll: fx.crit ? 0.035 : 0 }, 170, { back: fx.crit ? 420 : 120 })
    await this.flyBolt(to, 170)
    if (me !== this.asked) return
    this.bolt.visible = false
    this.impact(to, fx.damage, fx.crit, fx.combo)
  }
  /** Khiên sáu cạnh loé lên đúng chỗ đỡ. */
  private shield(at: Vector3) {
    for (const [size, ms] of [[0.9, 420], [0.6, 300]] as const) this.fx.ring(at, this.color, size, ms)
  }
  private impact(at: Vector3, damage: number, crit: boolean, combo: number) {
    const color = crit ? GOLD : this.color
    this.clock.hold(60)
    if (crit) { this.clock.slow(260); this.flash(GOLD, 0.12); if (!this.o.calm) this.post.u.blur.value = 0.16 }
    this.shake(crit ? 0.26 : 0.12)
    this.boom(at, color, crit ? 18 : 11)
    this.fx.burst(at, color, crit ? 60 : 32, { speed: crit ? 7 : 5, cone: BACK, size: 0.13 })
    this.fx.burst(at, 0xffffff, crit ? 16 : 8, { speed: 8, life: 0.22, size: 0.26, gravity: 0 })
    this.fx.shards(at, hex(this.o.world.accent[0]), crit ? 22 : 10)
    this.fx.ring(at, color, crit ? 3 : 1.9, 420)
    if (damage > 0) this.fx.word(at.clone().add(new Vector3(0, 0.5, 0.8)), String(damage), crit ? '#FFC857' : '#D9FFF1', crit ? 1.15 : 0.85)
    this.o.cue(crit ? 'crit' : 'hit', combo)
    if (this.minionOn) return damage > 0 ? this.killMinion() : this.dropMinion()
    if (damage === 0) return
    this.boss.flash(crit ? 0.1 : 0.07)
    void this.clock.tween(this.boss.pose, { hurt: 1 }, 70, { back: 140 })
  }
  private async takeHit(run: PipeRun | null) {
    this.charging = false
    const me = this.asked
    if (run) { this.bolt.visible = false; await this.boss.runPipeline(run, this.hero.hand()); if (me !== this.asked) return; this.bolt.position.copy(this.source()); this.bolt.visible = true }
    if (!this.minionOn) void this.clock.tween(this.boss.pose, { strike: 1 }, 170, { ease: ease.backIn, back: 240 })
    if (!this.o.calm) void this.clock.tween(this.cam, { push: 0.07, side: -0.6 }, 210, { back: 160 })
    this.o.cue('launch')
    const to = this.hero.heart()
    const quake = this.minionOn ? 0 : this.boss.attack(to)
    await this.flyBolt(to, 210)
    if (me !== this.asked) return
    this.bolt.visible = false
    this.clock.hold(70)
    this.shake(0.34 + quake)
    this.post.u.split.value = 0.02
    this.flash(RED, 0.16)
    this.lamp.intensity = 3
    this.boom(to, RED, 3)
    this.fx.burst(to, RED, 44, { speed: 5 })
    this.fx.shards(to, 0x3cf2b0, 12)
    this.fx.ring(to, RED, 2.2, 420)
    this.o.cue('hurt')
    this.burn()
    void this.clock.tween(this.hero.pose, { hurt: 1 }, 80, { back: 160 })
    if (this.minionOn) this.dropMinion()
  }
  private burn() { void this.clock.run(260, (k) => this.hero.flash(0.16 * (1 - k))) }
  private slam(damage: number) {
    const at = this.target()
    const seal = this.fx.seal()
    seal.material.opacity = 0
    void this.clock.tween(this.hero.pose, { swing: 1 }, 160, { back: 120 })
    if (!this.o.calm) void this.clock.tween(this.cam, { push: 0.12, look: 0.6, up: 0.5 }, 260, { back: 300 })
    const from = at.clone().add(new Vector3(0, 2.6, 2.6))
    void this.clock.run(280, (k) => { const e = ease.quartIn(k); seal.position.lerpVectors(from, P1.copy(at).add(P2.set(0, 0, 0.9)), e); seal.scale.setScalar(1.9 - e); seal.material.opacity = Math.min(1, k * 2) }).then(() => {
      this.impact(at, damage, true, this.combo)
      this.o.cue('slam')
      return this.clock.run(420, (k) => { seal.material.opacity = 1 - k; seal.scale.setScalar(0.9 + k * 0.3) })
    }).then(() => { seal.removeFromParent(); seal.geometry.dispose(); seal.material.map?.dispose(); seal.material.dispose() })
  }
  private phaseBreak(index: number) {
    this.clock.slow(620)
    this.shake(0.4)
    this.flash(0xffffff, 0.08)
    this.o.cue('break')
    this.boss.flash(0.25, 140)
    const at = this.boss.center()
    this.fx.ring(at, 0xffffff, 5, 800)
    this.fx.ring(this.bossHome, hex(this.o.world.accent[1]), 6, 1000, true)
    this.fx.shards(at, hex(this.o.world.accent[1]), 46, 6)
    this.boom(at, 0xffffff, 22)
    this.boss.breakArmor(index)
    void this.clock.tween(this.boss.pose, { hurt: 1 }, 100, { back: 260 })
    if (!this.o.calm) { this.post.u.blur.value = 0.2; void this.clock.tween(this.cam, { push: 0.2, look: 0.9, side: 1.1, up: -0.5, roll: -0.03 }, 260, { back: 420 }) }
  }

  private spawnMinion() {
    const { root } = this.minion
    this.minion.reset()
    this.minionOn = true
    root.visible = true
    root.position.copy(this.minionAt).add(P1.set(2.4, 1.6, -1.5))
    root.scale.setScalar(0)
    void this.clock.run(420, (k) => root.scale.setScalar(ease.backOut(k) * 2.1))
  }
  private killMinion() {
    if (!this.minionOn) return
    this.minionOn = false
    const { root } = this.minion
    this.minion.flash(0.32)
    this.fx.shards(root.position, hex(this.o.world.accent[0]), 26, 5)
    void this.clock.run(420, (k) => { this.minion.melt(k); this.minion.flash(0.32 * (1 - k)); root.scale.setScalar(2.1 + k * 0.7); root.rotation.z = k * 0.8 }).then(() => { if (!this.minionOn) root.visible = false })
  }
  /** Lính cắn xong thì chuồn. */
  private dropMinion() {
    if (!this.minionOn) return
    this.minionOn = false
    const { root } = this.minion
    const from = root.position.clone(), to = from.clone().add(new Vector3(4, 2, -2.5))
    void this.clock.run(520, (k) => root.position.lerpVectors(from, to, ease.backIn(k))).then(() => { if (!this.minionOn) root.visible = false })
  }

  throwChar(char: string, crit: boolean) {
    const color = crit ? GOLD : this.color
    const to = this.boss.center().add(new Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 1, 0.4))
    void this.clock.tween(this.hero.pose, { swing: 1 }, 70, { back: 30 })
    void this.fx.fly(char, this.hero.hand(), to, color, 300).then(() => {
      this.fx.burst(to, color, crit ? 30 : 16)
      this.fx.ring(to, color, crit ? 1.9 : 1.2, 300)
      this.shake(crit ? 0.14 : 0.07)
      this.boom(to, color, crit ? 16 : 10)
      this.boss.flash(0.14, 60)
      void this.clock.tween(this.boss.pose, { hurt: 0.7 }, 50, { back: 40 })
      this.o.cue(crit ? 'crit' : 'hit', this.combo)
    })
  }
  returnChar(char: string) {
    const to = this.boss.mouth()
    void this.fx.fly(char, this.hero.hand(), to, 0x9aa5c4, 170).then(() => {
      this.fx.burst(to, RED, 10)
      void this.clock.tween(this.boss.pose, { strike: 1 }, 110, { ease: ease.backIn, back: 40 })
      const heart = this.hero.heart()
      return this.fx.fly(char, to, heart, RED, 260).then(() => {
        this.shake(0.24)
        this.post.u.split.value = 0.015
        this.flash(RED, 0.12)
        this.boom(heart, RED, 3)
        this.burn()
        this.fx.burst(heart, RED, 28)
        this.o.cue('hurt')
        void this.clock.tween(this.hero.pose, { hurt: 1 }, 80, { back: 120 })
      })
    })
  }
  nextRound(index: number) { this.phaseBreak(index); this.recolor(index + 1); this.clock.after(700, () => this.roar()) }
  fall() {
    void this.clock.tween(this.hero.pose, { kneel: 1 }, 700)
    // Màu rút khỏi cảnh, chỉ còn một ngọn đèn rọi người vừa gục; máy quay hạ sát sàn, tiến lại gần.
    void this.clock.tween(this.post.u.sat, { value: 0.42 }, 1400)
    this.lamp.color.set(0xff8a7a)
    void this.clock.tween(this.spot, { sun: 0.28, power: 9 }, 1200)
    this.veil(0.12, 1200)
    // Gầm xong mới lia máy: tiếng gầm cũng đẩy máy quay.
    this.clock.after(450, () => this.roar())
    if (!this.o.calm) this.clock.after(1250, () => void this.clock.tween(this.cam, { push: 0.2, side: -0.7, up: -0.9, look: -0.7 }, 2400, { ease: ease.inOut }))
  }
  /** Trả ánh sáng về như lúc đang đánh. */
  private relight() { void this.clock.tween(this.post.u.sat, { value: 1.12 }, 500); void this.clock.tween(this.spot, { sun: 1, power: 0, party: 0 }, 500); this.veil(0, 500) }

  /** Boss cháy tan thành ký tự, ký tự xếp lại thành dòng code đúng, con dấu LGTM đập xuống, máy quay lượn quanh người thắng. */
  async playVictory(line: string) {
    this.previewOrder(null)
    this.quiet()
    this.boss.pose.away = 0
    const at = this.boss.center()
    this.clock.slow(900)
    this.shake(0.5)
    this.flash(0xffffff, 0.1)
    this.boom(at, 0xffffff, 26)
    this.fx.ring(at, 0xffffff, 6, 1000)
    this.fx.ring(this.bossHome, GOLD, 8, 1500, true)
    this.fx.shards(at, hex(this.o.world.accent[0]), 70, 6.5)
    this.fx.burst(at, hex(this.o.world.accent[1]), 110, { speed: 7, life: 1.1 })
    this.o.cue('death')
    this.boss.die()
    if (!this.o.calm) {
      void this.clock.tween(this.cam, { push: 0.1, look: 0.4 }, 900, { ease: ease.inOut })
      void this.clock.tween(this.cam, { push: 0.03, side: -0.3, up: -0.15, look: 0 }, 2600, { ease: ease.inOut, delay: 1000 })
    }
    await this.clock.wait(420)
    const size = 0.5
    const step = size * 0.56
    const group = new Group()
    // Dài quá bề ngang màn hình thì xuống hai dòng, để chữ trên điện thoại vẫn to.
    const rows = wrap(line, Math.floor((this.lineRoom() * 0.84) / step))
    const cols = Math.max(...rows.map((r) => r.length))
    const w = cols * step
    const plate = this.fx.plate(w + 1.8, rows.length * 0.62 + 0.9)
    group.add(plate.mesh)
    void this.clock.tween(plate.power, { value: 0.82 }, 700, { delay: 500 })
    void this.clock.tween(this.spot, { sun: 0.4 }, 900, { delay: 300 })
    this.scene.add(group)
    group.position.set(0, this.rest.y + 0.75 + (rows.length - 1) * 0.22, LINE_Z)
    this.finale = { w, group }
    this.resize()
    const start = group.worldToLocal(at.clone())
    const list = rows.flatMap((r, y) => [...r].map((ch, x) => ({ ch, x: (x - (r.length - 1) / 2) * step, y: ((rows.length - 1) / 2 - y) * 0.62 }))).filter(({ ch }) => ch.trim())
    this.clock.after(1000, () => this.o.cue('assemble'))
    await Promise.all(list.map(({ ch, x, y }, i) => {
      const s = this.fx.glyph(ch, '#D9FFF1', size)
      group.add(s)
      const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 1.3
      const mid = start.clone().add(new Vector3(Math.cos(a) * r, Math.sin(a) * r, Math.random() * 2))
      const end = new Vector3(x, y, 0.02)
      const turn = (Math.random() - 0.5) * 7
      return this.clock.run(1300 + i * 9, (k) => {
        const e1 = ease.out(Math.min(1, k / 0.45)), e2 = ease.inOut(Math.max(0, (k - 0.5) / 0.5))
        s.position.lerpVectors(start, mid, e1).lerp(end, e2)
        s.material.rotation = turn * e1 * (1 - e2)
        s.material.opacity = Math.min(1, k * 6)
      })
    }))
    await this.clock.wait(260)
    const seal = this.fx.seal()
    this.scene.add(seal)
    void this.clock.tween(this.hero.pose, { swing: 1 }, 200, { back: 200 })
    const land = new Vector3(0, this.rest.y - 0.5, 1.6)
    await this.clock.run(240, (k) => { const e = ease.quartIn(k); seal.position.set(land.x, land.y + (1 - e) * 1.4, land.z + (1 - e) * 2); seal.scale.setScalar(0.92 + (1 - e) * 0.7); seal.material.opacity = Math.min(1, k * 2) })
    this.shake(0.36)
    this.o.cue('stamp')
    this.boom(land, this.color, 20)
    // Đóng dấu xong là trời sáng: đèn vàng rọi người thắng, giấy vụn rơi.
    this.lamp.color.set(0xffd9a0)
    void this.clock.tween(this.spot, { sun: 0.75, power: 8, party: this.o.calm ? 0 : 1 }, 700)
    void this.clock.tween(this.post.u.sat, { value: 1.25 }, 700)
    this.flash(this.color, 0.1)
    this.fx.ring(land, this.color, 3.4, 600)
    for (const dx of [-1.4, -0.7, 0, 0.7, 1.4]) this.fx.burst(P1.set(dx, land.y - 0.6, land.z), 0xd9fff1, 12, { up: 2 })
    await this.clock.wait(900)
  }

  /** Dừng hẳn và trả lại bộ nhớ GPU. */
  destroy() {
    this.alive = false
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    document.removeEventListener('visibilitychange', this.onHide)
    this.clock.clear()
    this.fx.dispose()
    this.hero.dispose()
    this.place.dispose()
    this.env?.dispose()
    this.post.dispose()
    this.sun.shadow.map?.dispose()
    this.gl.dispose()
    this.gl.forceContextLoss()
    this.gl.domElement.remove()
    trimModels([this.boss.name, `minion-${this.o.world.scene}`, 'player', `suit-${this.o.look?.suit}`])
  }
}
const LIGHT = new Color()
const P1 = new Vector3(), P2 = new Vector3()
const LINE_Z = 1.2
const HALO = new Vector3(0.5, 2.1, 1.6)
/** Cắt dòng code dài làm hai, ở chỗ dễ đọc gần giữa nhất. */
export function wrap(line: string, cols: number): string[] {
  if (line.length <= cols) return [line]
  const mid = line.length / 2
  let cut = Math.ceil(mid), best = Infinity
  for (let i = 1; i < line.length; i++) {
    const cost = Math.abs(i - mid) + (line[i - 1] === ' ' ? 0 : line[i] === '.' || '(,{'.includes(line[i - 1]!) ? 2 : 99)
    if (cost < best) { best = cost; cut = i }
  }
  return [line.slice(0, cut).trimEnd(), line.slice(cut).trimStart()]
}
const BACK = new Vector3(0.6, 0.2, -0.4)
