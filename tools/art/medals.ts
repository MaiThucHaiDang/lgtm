/**
 * Đúc huy chương: lấy hình boss dựng sẵn và icon, biến thành mặt chạm nổi rồi chiếu sáng như kim loại.
 * Ảnh ra là bạc trung tính; đồng, bạc, vàng, pha lê hay đen thui là do CSS nhuộm (`.medal` trong hall.css).
 *   npx tsx tools/art/medals.ts [tên …]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { FEATS } from '../../src/content/feats'
import { stops } from '../../src/ui/journey'

const art = new URL('../../src/arena/art/', import.meta.url).pathname
const out = `${art}medals/`
type Box = [x: number, y: number, w: number, h: number]
interface Pic { src: string; box: Box }
/** Vùng lấy làm chân dung: tâm và nửa cạnh, theo hệ toạ độ của rig. */
type View = [cx: number, cy: number, half: number]

const HUMAN = ['back', 'body', 'armR', 'armL', 'padL', 'padR', 'head', 'hat']
const SPHINX = ['halo', 'wingBackL', 'wingBackR', 'wingFrontL', 'wingFrontR', 'body', 'collar', 'nemes', 'jaw', 'face', 'crest']
const VIEWS: Record<string, View> = { sphinx: [240, 138, 104], leech: [0, -8, 150], centipede: [-22, -14, 122] }

const pic = (rig: string, name: string, dx = 0, dy = 0): Pic | null => {
  const info = (JSON.parse(readFileSync(`${art}${rig}/parts.json`, 'utf8')) as Record<string, { box: Box }>)[name]
  if (!info) return null
  const [x, y, w, h] = info.box
  return { src: `data:image/webp;base64,${readFileSync(`${art}${rig}/${name}.webp`).toString('base64')}`, box: [x + dx, y + dy, w, h] }
}
function bust(rig: string): { pics: Pic[]; view: View } {
  const list = rig === 'sphinx' ? SPHINX.map((n) => pic(rig, n))
    : rig === 'leech' ? [...[[-42, -92], [0, -106], [40, -94], [70, -64]].map(([x, y]) => pic(rig, 'feeler', x, y)), ...['throat', 'teethIn', 'teethOut', 'lip'].map((n) => pic(rig, n)), ...[[-80, -74], [80, -74], [-103, -30], [103, -30]].map(([x, y]) => pic(rig, 'eye', x, y))]
      : rig === 'centipede' ? CENTIPEDE()
        : HUMAN.map((n) => pic(rig, n))
  // Lấy sát mặt và mũ, chừa một chút vai: huy chương nhỏ thì phải nhận ra ngay là con nào.
  const face = rig === 'mimic' ? ['head', 'body'] : ['head', 'hat']
  const boxes = face.map((n) => (VIEWS[rig] ? null : pic(rig, n))).filter((p) => p !== null).map((p) => p.box)
  const [x0, y0, x1, y1] = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[0] + b[2])), Math.max(...boxes.map((b) => b[1] + b[3]))]
  const half = Math.max((x1 - x0) * 0.72, (y1 - y0) * 0.68)
  return { pics: list.filter((p) => p !== null), view: VIEWS[rig] ?? [(x0 + x1) / 2, (y0 + y1) / 2 + half * 0.08, half] }
}
const CENTIPEDE = () => [pic('centipede', 'feeler', -20, -52), pic('centipede', 'feeler', 6, -58), pic('centipede', 'fangLow', -62, 30), pic('centipede', 'head'), pic('centipede', 'fang', -68, 14), pic('centipede', 'eye', -12, -8)]

/** Trùm thì vành hình mặt trời, thành tích thì vành cánh hoa, boss thường thì vành tròn. */
type Shape = 'round' | 'sun' | 'petal'
interface Job { name: string; shape: Shape; pics: Pic[]; view: View; icon?: string }
// Chỉ đúc những mặt có màn dùng tới: màn cuối của mỗi màn lớn là trùm.
const bosses = new Set<string>(stops.flatMap((s) => s.levels.slice(0, -1).map((l) => l.rig)))
const trum = new Set<string>(stops.map((s) => s.levels.at(-1)!.rig))
const jobs: Job[] = [
  ...[...bosses].map((rig): Job => ({ name: rig, shape: 'round', ...bust(rig) })),
  ...[...trum].map((rig): Job => ({ name: `${rig}-sun`, shape: 'sun', ...bust(rig) })),
  ...FEATS.map((f): Job => ({ name: `feat-${f.id}`, shape: 'petal', pics: [], view: [0, 0, 1], icon: f.icon })),
]

const only = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const work = jobs.filter((j) => !only.length || only.includes(j.name))
await Promise.all([0, 1, 2, 3].map(async () => {
  const page = await browser.newPage()
  await page.addScriptTag({ content: 'window.__name = (f) => f' })
  for (let j = work.shift(); j; j = work.shift()) {
    const data = await page.evaluate(cast, j)
    writeFileSync(`${out}${j.name}.webp`, Buffer.from(data, 'base64'))
  }
}))
await browser.close()

/** Chạy trong trang: dựng bản đồ độ cao rồi chiếu sáng. */
async function cast({ shape, pics, view, icon }: Job): Promise<string> {
  const N = 960
  const OUT = 288
  const layer = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true })! }
  const blur = (src: Float32Array, r: number) => {
    // Ba lượt làm mờ hộp là gần đúng Gauss.
    let a = src
    const n = Math.max(1, Math.round(r))
    for (let pass = 0; pass < 3; pass++) for (const vertical of [false, true]) {
      const b = new Float32Array(N * N)
      const at = vertical ? (i: number, j: number) => j * N + i : (i: number, j: number) => i * N + j
      for (let i = 0; i < N; i++) {
        let sum = 0
        for (let j = -n; j <= n; j++) sum += a[at(i, Math.min(N - 1, Math.max(0, j)))]!
        for (let j = 0; j < N; j++) {
          b[at(i, j)] = sum / (2 * n + 1)
          sum += a[at(i, Math.min(N - 1, j + n + 1))]! - a[at(i, Math.max(0, j - n))]!
        }
      }
      a = b
    }
    return a
  }
  const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

  // 1. Hình nổi: độ mờ cho khối tròn trịa, độ sáng của ảnh dựng cho chi tiết.
  const g = layer()
  if (icon) {
    g.translate(N / 2, N / 2 + 4)
    g.scale(N / 40, N / 40)
    g.translate(-12, -12)
    g.lineWidth = 2.2
    g.lineCap = g.lineJoin = 'round'
    g.strokeStyle = '#fff'
    g.globalAlpha = 0.45
    g.fillStyle = '#fff'
    // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- đây là fill của canvas
    g.fill(new Path2D(icon))
    g.globalAlpha = 1
    g.stroke(new Path2D(icon))
  } else {
    const k = N / (view[2] * 2)
    g.imageSmoothingQuality = 'high'
    for (const p of pics) {
      const img = Object.assign(new Image(), { src: p.src })
      await img.decode()
      g.drawImage(img, (p.box[0] - view[0] + view[2]) * k, (p.box[1] - view[1] + view[2]) * k, p.box[2] * k, p.box[3] * k)
    }
  }
  const px = g.getImageData(0, 0, N, N).data
  const alpha = new Float32Array(N * N)
  const lum = new Float32Array(N * N)
  const bright: number[] = []
  for (let i = 0; i < N * N; i++) {
    alpha[i] = px[i * 4 + 3]! / 255
    lum[i] = Math.sqrt((px[i * 4]! * 0.35 + px[i * 4 + 1]! * 0.5 + px[i * 4 + 2]! * 0.15) / 255) * alpha[i]!
    if (i % 37 === 0 && alpha[i]! > 0.9) bright.push(lum[i]!)
  }
  bright.sort((a, b) => a - b)
  const top = bright[Math.floor(bright.length * 0.96)] || 1
  const soft = blur(alpha, icon ? 5 : 7)
  const fat = blur(alpha, icon ? 16 : 44)
  const fine = blur(lum, 1.6)
  const form = blur(lum, 11)

  // 2. Cả mặt huy chương.
  const h = new Float32Array(N * N)
  const cover = new Float32Array(N * N)
  const relief = new Float32Array(N * N)
  const plain = new Float32Array(N * N)
  const R = 0.965
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x
    const u = (x + 0.5) / N * 2 - 1
    const v = (y + 0.5) / N * 2 - 1
    const r = Math.hypot(u, v)
    const t = Math.atan2(v, u)
    const wave = shape === 'sun' ? 0.085 * (1 - Math.abs(((t / Math.PI * 12 + 48.5) % 1) * 2 - 1)) : shape === 'petal' ? 0.075 * Math.sqrt(Math.abs(Math.cos(t * 5))) : 0
    const edge = shape === 'round' ? R : R - 0.085 + wave
    const d = edge - r
    cover[i] = step(-0.003, 0.003, d)
    const inner = (shape === 'round' ? R : R - 0.095) - r
    let z = 0.05 * step(0, 0.045, d)
    if (shape !== 'round') z += 0.014 * step(0.0, 0.05, d) * step(0.02, -0.02, inner) * (0.5 + 0.5 * Math.cos(t * (shape === 'sun' ? 24 : 10)))
    z += 0.05 * step(0.0, 0.03, inner) * step(0.105, 0.07, inner)
    // Chuỗi hạt chạy vòng trong vành.
    const beads = 60
    const a = (((t / (2 * Math.PI)) * beads) % 1 + 1) % 1 - 0.5
    const along = a * 2 * Math.PI * r / beads
    const across = inner - 0.135
    const q = 1 - (along * along + across * across) / (0.0235 * 0.0235)
    if (q > 0) z += 0.03 * Math.sqrt(q)
    const field = step(0.16, 0.2, inner)
    // Tia toả mảnh trên nền để mặt phẳng không trơ.
    const body = alpha[i]! * field
    z += field * (1 - Math.min(1, soft[i]! * 2.2)) * 0.0026 * Math.cos(t * 60) * step(0.1, 0.5, r)
    relief[i] = body
    plain[i] = field * (1 - body)
    const puff = icon ? 0.1 * Math.sqrt(soft[i]!) + 0.05 * fat[i]! : 0.05 * Math.sqrt(soft[i]!) + 0.05 * fat[i]!
    z += body * (puff + (icon ? 0 : 0.085 * Math.min(1.15, form[i]! / top) + 0.026 * Math.min(1.2, fine[i]! / top)))
    h[i] = z
  }
  const low = blur(h, 9)
  const wide = blur(h, 26)

  // 3. Chiếu sáng: phản chiếu một phòng chụp có hộp đèn trên trái, dải tối ngang mắt và ánh hắt từ dưới.
  const pixels = new ImageData(N, N)
  const K = N / 2
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x
    const gx = (h[y * N + Math.min(N - 1, x + 1)]! - h[y * N + Math.max(0, x - 1)]!) * 0.5 * K
    const gy = (h[Math.min(N - 1, y + 1) * N + x]! - h[Math.max(0, y - 1) * N + x]!) * 0.5 * K
    const l = 1 / Math.hypot(gx, gy, 1.15)
    const nx = -gx * l
    const ny = -gy * l
    const nz = 1.15 * l
    const rx = 2 * nz * nx + (x / N - 0.5) * 0.35
    const ry = 2 * nz * ny + (y / N - 0.5) * 0.5
    const box = Math.exp(-((rx + 0.42) ** 2 * 3.2 + (ry + 0.62) ** 2 * 4.5))
    const side = Math.exp(-((rx - 0.85) ** 2 * 9 + (ry + 0.1) ** 2 * 2))
    const floor = Math.exp(-((ry - 0.8) ** 2 * 7))
    const band = Math.exp(-((ry - 0.28) ** 2 * 26)) * (1 - 0.5 * Math.abs(rx))
    const diffuse = Math.max(0, -nx * 0.42 - ny * 0.6 + nz * 0.68)
    let c = 0.12 + 0.36 * diffuse + 0.72 * box + 0.3 * side + 0.24 * floor - 0.2 * band
    c += 0.75 * Math.max(0, -nx * 0.38 - ny * 0.52 + nz * 0.765) ** 60
    c *= Math.min(1.18, Math.max(0.3, 1 - (low[i]! - h[i]!) * 15 - (wide[i]! - h[i]!) * 5))
    // Nền mờ và tối, hình nổi thì đánh bóng; chỗ ảnh gốc tối (hốc mắt, kẽ giáp) thì xỉn màu như bạc cũ.
    c *= 1 - 0.5 * plain[i]!
    if (!icon) c *= 1 - relief[i]! * 0.55 * (1 - Math.min(1, fine[i]! / top) ** 0.8)
    c *= 1 + 0.18 * relief[i]!
    // Hạt kim loại rất mịn.
    const grain = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
    c += (grain - Math.floor(grain) - 0.5) * 0.02
    const s = Math.min(1, Math.max(0, c)) ** 0.92 * 255
    pixels.data.set([s, s, s, cover[i]! * 255], i * 4)
  }
  const big = layer()
  big.putImageData(pixels, 0, 0)
  const small = document.createElement('canvas')
  small.width = small.height = OUT
  const s = small.getContext('2d')!
  s.imageSmoothingQuality = 'high'
  s.drawImage(big.canvas, 0, 0, OUT, OUT)
  return small.toDataURL('image/webp', 0.84).split(',')[1]!
}
