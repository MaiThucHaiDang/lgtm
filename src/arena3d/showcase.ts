import { ACESFilmicToneMapping, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer, type WebGLRenderTarget } from 'three'
import type { Look } from '../content/shop'
import { Hero3D } from './actors'
import { Clock } from './clock'
import { Fx } from './fx'
import { trimModels } from './models'
import { MOODS } from './place'
import { damp } from './rigs'
import { studio } from './studio'

/** Bục trưng bày trong Tiệm: nhân vật đứng thở, kéo ngang để xoay. Chỉ xoay vừa phải vì mô hình không có mặt sau. */
const TURN = 0.75

export class Showcase {
  private readonly gl = new WebGLRenderer({ alpha: true, antialias: true })
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(24, 1, 0.1, 40)
  private readonly clock = new Clock()
  private readonly fx = new Fx(this.clock, true)
  private readonly env: WebGLRenderTarget
  private hero: Hero3D | null = null
  private winged = false
  private wide = 1
  private alive = true
  private raf = 0
  private last = 0
  private turn = 0
  private want = 0
  private readonly observer: ResizeObserver
  /** Đang kéo thì theo tay, thả ra thì tự đong đưa. */
  held = false

  constructor(private readonly parent: HTMLElement, private readonly calm: boolean) {
    const { gl, scene } = this
    gl.outputColorSpace = SRGBColorSpace
    gl.toneMapping = ACESFilmicToneMapping
    gl.toneMappingExposure = 1.15
    gl.setPixelRatio(Math.min(devicePixelRatio, 2))
    gl.domElement.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%'
    parent.append(gl.domElement)
    const M = MOODS.castle
    this.env = studio(gl, M)
    scene.environment = this.env.texture
    scene.environmentIntensity = 0.7
    const lamp = (color: number, power: number, x: number, y: number, z: number) => { const l = new DirectionalLight(color, power); l.position.set(x, y, z); l.target.position.set(0, 0.7, 0); scene.add(l, l.target) }
    lamp(M.key, 2.4, -3, 5, 6)
    lamp(M.rimL, 4, -5, 3, -4)
    lamp(M.rimR, 4, 5, 3, -4)
    scene.add(new HemisphereLight(M.sky, M.ground, 0.7), this.fx.root)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(parent)
  }
  private resize() {
    const w = Math.max(1, this.parent.clientWidth), h = Math.max(1, this.parent.clientHeight)
    this.gl.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  private turnNo = 0
  /** Trả về `false` nếu trong lúc tải đã có món khác được chọn. */
  async wear(look: Look): Promise<boolean> {
    const me = ++this.turnNo
    const next = new Hero3D(look, this.fx)
    await next.load()
    // Bấm lướt nhiều món: món bấm trước mà tải xong sau thì bỏ, không đè lên món đang xem.
    if (!this.alive || me !== this.turnNo) { next.dispose(); return false }
    if (this.hero) { this.hero.root.removeFromParent(); this.hero.dispose() }
    this.hero = next
    this.winged = next.winged
    this.scene.add(next.root)
    if (!this.calm) { next.pose.swing = 1; void this.clock.tween(next.pose, { swing: 0 }, 520) }
    if (!this.raf) this.raf = requestAnimationFrame(this.loop)
    return true
  }
  /** `v` từ -1 (kéo hết sang trái) tới 1. */
  drag(v: number) { this.want = Math.max(-1, Math.min(1, v)) * TURN }
  private readonly loop = (now: number) => {
    if (!this.alive) return
    this.raf = requestAnimationFrame(this.loop)
    if (document.hidden || !this.hero) return
    const dt = this.clock.tick(this.last ? now - this.last : 16)
    this.last = now
    const t = this.clock.t
    if (!this.held) this.want = this.calm ? 0 : Math.sin(t * 0.55) * 0.42
    this.turn = damp(this.turn, this.want, this.held ? 14 : 2.5, dt)
    this.hero.update(t, dt, 0, true)
    this.hero.root.rotation.y = this.turn
    this.wide = damp(this.wide, this.winged ? 1.28 : 1, 6, dt)
    this.camera.position.set(0, 1.05, 4.7 * this.wide)
    this.camera.lookAt(0.1, 0.78 * (this.winged ? 1.06 : 1), 0)
    this.fx.update(dt)
    this.gl.render(this.scene, this.camera)
  }
  destroy() {
    this.alive = false
    cancelAnimationFrame(this.raf)
    this.observer.disconnect()
    this.clock.clear()
    this.fx.dispose()
    this.hero?.dispose()
    this.env.dispose()
    this.gl.dispose()
    this.gl.forceContextLoss()
    this.gl.domElement.remove()
    // Xem thử cả chục bộ thì chừng ấy mô hình nằm lại trong máy: rời Tiệm là bỏ, chỉ giữ người thường.
    trimModels(['player'])
  }
}
