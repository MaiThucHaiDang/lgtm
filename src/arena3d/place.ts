import { CanvasTexture, Color, DoubleSide, Group, type IUniform, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, MirroredRepeatWrapping, PlaneGeometry, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Texture, Vector2, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { World } from '../content/schema'
import { unpack } from './models'
import { TONE } from './post'

type Scene = World['scene']
const layers = import.meta.glob<string>('../arena/art/places/*.webp', { eager: true, query: '?url', import: 'default' })
const shapes = import.meta.glob<string>('./models/place-*.glb', { eager: true, query: '?url', import: 'default' })
const floors = import.meta.glob<string>('./floor/*.webp', { eager: true, query: '?url', import: 'default' })
/** Khung ảnh nền: 1000 × 900, chân tường ở y = 770. Giống tools/art/places.py. */
const BG_W = 1000, BG_H = 900, GROUND = 770, FOCUS = 600
/** Chân tường nằm sâu sau lưng boss chừng này. */
const WALL = -3.4

export interface Mood { key: number; keyPower: number; rimL: number; rimR: number; rim: number; sky: number; ground: number; fill: number; floor: number; rough: number; metal: number; glow: number; fog: number; carpet?: number }
export const MOODS: Record<Scene, Mood> = {
  castle: { key: 0xfff0e2, keyPower: 1.75, rimL: 0xb58cff, rimR: 0xff7ac8, rim: 4.6, sky: 0x8d78e6, ground: 0x2a1240, fill: 0.4, floor: 0x8f84c4, rough: 0.55, metal: 0, glow: 0xb98cff, fog: 0x2a1460, carpet: 0x3a0418 },
  reactor: { key: 0xffead2, keyPower: 1.7, rimL: 0x58b0ff, rimR: 0xff7a2a, rim: 5, sky: 0x9a6a52, ground: 0x3a1408, fill: 0.38, floor: 0x9c8a86, rough: 0.6, metal: 0.75, glow: 0xff7a2a, fog: 0x4a1a10 },
  cavern: { key: 0xfff0f4, keyPower: 1.7, rimL: 0x3ff0dc, rimR: 0xff4fa0, rim: 5, sky: 0x9a5aa8, ground: 0x0c2a30, fill: 0.4, floor: 0x8a6aa6, rough: 0.5, metal: 0, glow: 0xff3f94, fog: 0x3a0c38 },
}

const VERT = `uniform vec3 eye; uniform vec4 fit; uniform float wide; varying vec2 vUv; varying vec3 vPos; varying vec3 vN;
void main() {
  vUv = vec2(position.x / 10., 1. + position.y / 9.);
  // Chỗ của điểm này trên ảnh lúc máy đứng yên, rồi kéo ra xa dọc theo tia nhìn: đứng yên thì y như ảnh, máy động thì có chiều sâu thật.
  vec3 flat3 = vec3((5. + (position.x - 5.) * wide - fit.z) * fit.x, (position.y - fit.w) * fit.x + fit.y, 0.);
  float z = position.z * (position.z > 0. ? .6 : 1.3);
  vec3 p = eye + (flat3 - eye) * ((eye.z - z) / eye.z);
  vPos = p; vN = normalize(normal);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`
const FRAG = `uniform sampler2D map; uniform vec3 mood, boltAt, boltColor; uniform float boost, dim, plate; varying vec2 vUv; varying vec3 vPos; varying vec3 vN;
${TONE}
void main() {
  vec4 t = texture2D(map, vUv);
  if (plate > .5 && t.a < .5) discard;
  // Mép khối lệch ra ngoài hình trên ảnh thì mượn màu quanh đó, không để đen.
  if (t.a < .6) { t = textureLod(map, vUv, 4.); if (t.a < .25) t = textureLod(map, vUv, 6.); if (t.a < .1) t = textureLod(map, vUv, 9.); }
  vec3 c = t.rgb / max(t.a, .05);
  vec3 l = boltAt - vPos; float d = dot(l, l);
  c = untone(c * .97) * mood * boost + c * boltColor * (.35 + .65 * max(dot(normalize(vN), normalize(l)), 0.)) / (1. + d * .55);
  gl_FragColor = vec4(c * dim, 1.);
}`

/** Cảnh nền có khối thật, màu chiếu từ ảnh dựng sẵn; sàn thì là vật liệu thật để nhận bóng và ánh sáng. */
export class Place3D {
  readonly root = new Group()
  private readonly textures: Texture[] = []
  private readonly u: Record<string, IUniform>
  private floor!: Mesh<PlaneGeometry, MeshStandardMaterial>
  readonly mood: Mood
  constructor(private readonly scene: Scene) {
    this.mood = MOODS[scene]
    this.u = { eye: { value: new Vector3(0, 2, 14) }, fit: { value: { x: 0.7, y: 0, z: 6, w: -7.7 } }, mood: { value: new Color(1, 1, 1) }, boltAt: { value: new Vector3() }, boltColor: { value: new Color(0) }, dim: { value: 1 } }
  }
  private async texture(url: string, repeat = false, color = true) {
    // Giải nén ảnh ở luồng khác, không chặn hoạt cảnh.
    const t = new Texture(await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    t.flipY = false
    t.needsUpdate = true
    if (color) t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter } else t.wrapS = t.wrapT = MirroredRepeatWrapping // khối ở ngoài mép ảnh thì soi gương, không kéo vệt
    this.textures.push(t)
    return t
  }
  private material(map: Texture, boost: number, wide: number, plate = 0) { return new ShaderMaterial({ uniforms: { ...this.u, map: { value: map }, boost: { value: boost }, wide: { value: wide }, plate: { value: plate } }, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide }) }

  async load() {
    const at = (n: number) => layers[`../arena/art/places/${this.scene}-${n}.webp`]!
    const [t0, t1, t2, t4, gltf, col, nor, rough] = await Promise.all([this.texture(at(0)), this.texture(at(1)), this.texture(at(2)), this.texture(at(4)), new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(shapes[`./models/place-${this.scene}.glb`]!),
      this.texture(floors[`./floor/${this.scene}-col.webp`]!, true), this.texture(floors[`./floor/${this.scene}-nor.webp`]!, true, false), this.texture(floors[`./floor/${this.scene}-rough.webp`]!, true, false)])
    // Trời là một tấm phẳng tận cùng, đặt ở toạ độ ảnh như các lớp khác.
    const sky = new PlaneGeometry(10.8, 9.8)
    sky.translate(5, -4.5, -15)
    const add = (g: Mesh['geometry'], map: Texture, boost: number, order: number, wide = 1, plate = 0) => { const m = new Mesh(g, this.material(map, boost, wide, plate)); m.frustumCulled = false; m.renderOrder = order; this.root.add(m) }
    add(sky, t0, 1.05, -3)
    for (const [name, map, boost] of [['l1', t1, 1], ['l2', t2, 1], ['l4', t4, 1.15]] as const) {
      const m = gltf.scene.getObjectByName(name)
      if (!(m instanceof Mesh)) continue
      unpack(m)
      const g = m.geometry as Mesh['geometry']
      if (!g.getAttribute('normal')) g.computeVertexNormals()
      // Cột, xích ở tiền cảnh dạt ra hai mép để không che boss.
      add(g, map, boost, 0, name === 'l4' ? 1.16 : 1)
      if (name === 'l4') continue
      // Khối chỉ có mặt nhìn thấy, nên lót tấm ảnh phẳng ngay sau để khe hở giữa các tảng đá không lòi trời ra.
      g.computeBoundingBox()
      const back = new PlaneGeometry(10, 9)
      back.translate(5, -4.5, g.boundingBox!.min.z - 0.02)
      add(back, map, boost, -1, 1, 1)
    }
    for (const t of [col, nor, rough]) t.repeat.set(9, 9)
    const M = this.mood
    this.floor = new Mesh(new PlaneGeometry(36, 36), new MeshStandardMaterial({ map: col, normalMap: nor, normalScale: new Vector2(1.3, 1.3), roughnessMap: rough, color: M.floor, roughness: M.rough * 1.3, metalness: M.metal, envMapIntensity: 0.9 }))
    this.floor.rotation.x = -Math.PI / 2
    this.floor.receiveShadow = true
    this.root.add(this.floor, this.pool())
    if (M.carpet !== undefined) {
      const c = new Mesh(new PlaneGeometry(3.4, 20), new MeshStandardMaterial({ color: M.carpet, normalMap: nor, normalScale: new Vector2(0.25, 0.25), roughness: 0.95 }))
      c.rotation.x = -Math.PI / 2
      c.position.set(0.1, 0.012, 2)
      c.receiveShadow = true
      this.root.add(c)
      for (const s of [-1, 1]) { const b = new Mesh(new PlaneGeometry(0.12, 20), new MeshStandardMaterial({ color: 0xb8802a, metalness: 1, roughness: 0.5 })); b.rotation.x = -Math.PI / 2; b.position.set(0.1 + s * 1.62, 0.018, 2); b.receiveShadow = true; this.root.add(b) }
    }
  }
  /** Vũng sáng màu của cảnh hắt lên sàn dưới chân tường. */
  private pool() {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, 'rgba(255,255,255,.55)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
    const map = new CanvasTexture(c)
    map.minFilter = LinearFilter
    this.textures.push(map)
    const m = new Mesh(new PlaneGeometry(16, 7), new ShaderMaterial({ uniforms: { map: { value: map }, color: { value: new Color(this.mood.glow) } }, transparent: true, depthWrite: false, blending: 2, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D map; uniform vec3 color; varying vec2 v; void main() { gl_FragColor = vec4(color * texture2D(map, v).a * .5, 1.); }' }))
    m.rotation.x = -Math.PI / 2
    m.position.set(0, 0.02, WALL + 0.6)
    return m
  }
  /** Khớp ảnh nền với khung hình lúc máy đứng yên ở `eye`, thấy vùng rộng `w` cao `h` tại mặt phẳng của boss. */
  frame(eye: Vector3, w: number, h: number) {
    // Chân tường: điểm sàn ở độ sâu WALL hiện lên mặt phẳng z = 0 ở độ cao này.
    const base = eye.y - eye.y * (eye.z / (eye.z - WALL))
    const [top, bottom] = [eye.y + h / 2, eye.y - h / 2]
    const k = Math.max(w / (BG_W * U), (top - base) / (GROUND * U), (base - bottom) / ((BG_H - GROUND + 60) * U)) * 1.1
    const left = eye.x - w / 2
    // Tâm trăng, lò, miệng hang ở x = 600: đặt nó sau lưng boss, nhưng không để hở mép.
    const x = Math.min(left + FOCUS * U * k, Math.max(left + w - (BG_W - FOCUS) * U * k, 0.3))
    ;(this.u['eye']!.value as Vector3).copy(eye)
    this.u['fit']!.value = { x: k, y: base, z: FOCUS * U - x / k, w: -GROUND * U }
  }
  light(at: Vector3, color: Color) { (this.u['boltAt']!.value as Vector3).copy(at); (this.u['boltColor']!.value as Color).copy(color) }
  setMood(color: number) { const c = new Color(color); (this.u['mood']!.value as Color).set(0.4 + c.r * 0.6, 0.4 + c.g * 0.6, 0.4 + c.b * 0.6) }
  dispose() {
    for (const t of this.textures) t.dispose()
    this.root.traverse((o) => { if (o instanceof Mesh) { (o.geometry as PlaneGeometry).dispose(); (o.material as ShaderMaterial).dispose() } })
  }
}
const U = 0.01
