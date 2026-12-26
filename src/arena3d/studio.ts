import { BackSide, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, type WebGLRenderer, type WebGLRenderTarget } from 'three'
import type { Mood } from './place'

/** Phòng chụp thu nhỏ làm ảnh phản chiếu: vài tấm đèn đúng màu của cảnh. */
export function studio(gl: WebGLRenderer, M: Mood): WebGLRenderTarget {
  const room = new Scene()
  const panel = (color: number, power: number, x: number, y: number, z: number, w: number, h: number) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m) }
  room.add(new Mesh(new SphereGeometry(20, 16, 12), new MeshBasicMaterial({ color: new Color(M.sky).multiplyScalar(0.16), side: BackSide })))
  panel(M.key, 9, -4, 7, 6, 5, 3)
  panel(M.key, 3, 5, 4, 8, 3, 5)
  panel(M.rimL, 7, -9, 2, -3, 3, 9)
  panel(M.rimR, 7, 9, 2, -3, 3, 9)
  panel(M.glow, 3, 0, 1, -10, 14, 5)
  panel(M.ground, 1.6, 0, -8, 0, 20, 20)
  const gen = new PMREMGenerator(gl)
  const out = gen.fromScene(room, 0.03)
  gen.dispose()
  room.traverse((m) => { if (m instanceof Mesh) { (m.geometry as PlaneGeometry).dispose(); (m.material as MeshBasicMaterial).dispose() } })
  return out
}
