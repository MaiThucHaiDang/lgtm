import { BufferAttribute, Color, DoubleSide, Mesh, MeshStandardMaterial, type BufferGeometry, type IUniform, type Object3D, Vector3 } from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const files = import.meta.glob<string>('./models/*.glb', { eager: true, query: '?url', import: 'default' })
export const has3D = (name: string) => `./models/${name}.glb` in files
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
/** Khớp với GLOW trong tools/art/glb.py. */
const GLOW = 6

export interface Skin {
  material: MeshStandardMaterial
  /** Loé trắng khi trúng đòn, tan rã khi chết, và nhịp gió cho vải. */
  u: { flash: IUniform<Color>; melt: IUniform<number>; edge: IUniform<Color>; wind: IUniform<number>; mood: IUniform<Color>; /** Viền sáng quanh dáng người. */ rim: IUniform<Color> }
}
export interface Model { parts: Record<string, Mesh>; skin: Skin }

/** Chất liệu chung của cả con: thêm loé sáng, tan rã theo nhiễu có viền cháy, vải lay theo gió. */
function dress(material: MeshStandardMaterial): Skin {
  const u: Skin['u'] = { flash: { value: new Color(0) }, melt: { value: 0 }, edge: { value: new Color(1, 0.6, 0.2) }, wind: { value: 0 }, mood: { value: new Color(1, 1, 1) }, rim: { value: new Color(0) } }
  material.emissiveIntensity = GLOW
  material.side = DoubleSide
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFlash: u.flash, uMelt: u.melt, uEdge: u.edge, uWind: u.wind, uMood: u.mood, uRim: u.rim })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uWind; attribute float sway; varying vec3 vRest;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vRest = (modelMatrix * vec4(position, 1.)).xyz;
if (sway > 0.) { float k = sway * sway; transformed.x += sin(uWind * 2.1 + position.y * 1.7 + position.z) * .09 * k; transformed.z += cos(uWind * 1.7 + position.x * 1.9) * .11 * k; }`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uFlash, uEdge, uMood, uRim; uniform float uMelt; varying vec3 vRest; float gEdge;
float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + 1.), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
gEdge = 0.;
if (uMelt > 0.) { float n = n3(vRest * 3.) * .65 + n3(vRest * 9.) * .35; float cut = uMelt * 1.12 - .06; if (n < cut) discard; gEdge = 1. - smoothstep(cut, cut + .09, n); }
diffuseColor.rgb *= uMood;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += uFlash + uEdge * gEdge * 9. + uRim * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);`)
  }
  return { material, u }
}

/** Lưới nén lưu toạ độ bằng số nguyên kèm phép giãn ở node. Trải ra số thực để khung xương tự do đặt vị trí. */
export function unpack(o: Mesh) {
  o.updateMatrix()
  const p = o.geometry.getAttribute('position'), f = new Float32Array(p.count * 3), v = new Vector3()
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrix).toArray(f, i * 3)
  o.geometry.setAttribute('position', new BufferAttribute(f, 3))
  o.geometry.computeBoundingBox()
  o.geometry.computeBoundingSphere()
  o.position.set(0, 0, 0)
  o.rotation.set(0, 0, 0)
  o.scale.set(1, 1, 1)
}

/** `sway` của mỗi đỉnh: 0 ở điểm treo, 1 ở gấu. Chỉ áo choàng, khăn, cờ mới có. */
function addSway(g: BufferGeometry, cloth: boolean) {
  const p = g.getAttribute('position')
  const a = new Float32Array(p.count)
  if (cloth) {
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    for (let i = 0; i < p.count; i++) a[i] = Math.max(0, (max.y - p.getY(i)) / (max.y - min.y || 1) - 0.12)
  }
  return a
}

const cache = new Map<string, Promise<Model>>()
/** Mỗi trận chỉ nạp vài mô hình; giữ lại để đánh lại thì vào ngay. */
export function loadModel(name: string, cloth: readonly string[] = []): Promise<Model> {
  let m = cache.get(name)
  if (!m) {
    const url = files[`./models/${name}.glb`]
    if (!url) return Promise.reject(new Error(`thiếu mô hình 3D ${name}`))
    m = loader.loadAsync(url).then(({ scene }) => {
      const meshes: Mesh[] = []
      scene.traverse((o: Object3D) => { if (o instanceof Mesh) meshes.push(o) })
      const skin = dress(meshes[0]!.material as MeshStandardMaterial)
      const parts: Record<string, Mesh> = {}
      for (const o of meshes) {
        unpack(o)
        o.geometry.setAttribute('sway', new BufferAttribute(addSway(o.geometry, cloth.includes(o.name)), 1))
        o.material = skin.material
        o.castShadow = o.receiveShadow = true
        parts[o.name] = o
      }
      return { parts, skin }
    })
    m.catch(() => cache.delete(name))
    cache.set(name, m)
  }
  return m
}
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'] as const
/** Rời trận: trả mọi thứ đang nằm trên GPU, và chỉ giữ lại trong máy những mô hình vừa dùng, để điện thoại không đầy bộ nhớ sau vài trận. */
export function trimModels(keep: readonly string[]) {
  // Gỡ khỏi sổ ngay lập tức: trận kế tiếp nạp lại từ đầu chứ không cầm phải mô hình sắp bị xoá.
  for (const [name, m] of cache) {
    const gone = !keep.includes(name)
    if (gone) cache.delete(name)
    void m.then(({ parts, skin }) => {
      for (const k of MAPS) {
        const t = skin.material[k]
        t?.dispose()
        if (gone) (t?.image as Partial<ImageBitmap> | undefined)?.close?.()
      }
      skin.material.dispose()
      for (const p of Object.values(parts)) p.geometry.dispose()
    }).catch(() => {})
  }
}
