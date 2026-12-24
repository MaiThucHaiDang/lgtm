// Bút vẽ chung cho mọi hình trong game: mảnh kính nhiều mặt, viền neon, quầng sáng.
// Mỗi mảnh được vẽ trong cùng hệ toạ độ của cả con, nên ghép lại là khớp ngay.

export type Pt = readonly [x: number, y: number]
export type Box = readonly [x: number, y: number, w: number, h: number]

export interface Part {
  /** Vùng của mảnh trong hệ toạ độ của rig. */
  box: Box
  /** Điểm xoay, cùng hệ toạ độ. */
  pivot: Pt
  body: string
  /** Ảnh dựng sẵn; có thì dùng thay cho `body`. */
  src?: string
}

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

/** Pha hai màu: t = 0 là a, t = 1 là b. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)]
  return `#${x.map((v, i) => clamp(v + (y[i]! - v) * t).toString(16).padStart(2, '0')).join('')}`
}

export const num = (hex: string) => parseInt(hex.slice(1), 16)

export const mirror = (pts: readonly Pt[], axis: number): Pt[] => pts.map(([x, y]) => [2 * axis - x, y])
const path = (pts: readonly Pt[]) => `M${pts.map((p) => p.map((n) => +n.toFixed(1)).join(' ')).join('L')}Z`

let uid = 0
const nextId = () => `g${uid++}`

/** Mảnh kính: ruột chuyển màu theo chiều sáng, viền sáng mảnh, một vệt phản chiếu. */
export function glass(pts: readonly Pt[], from: string, to: string, o: { rim?: string; rimWidth?: number; alpha?: number } = {}): string {
  const id = nextId()
  const { rim = mix(from, '#ffffff', 0.35), rimWidth = 1, alpha = 1 } = o
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0.6" y2="1">
    <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
    <path d="${path(pts)}" fill="url(#${id})" fill-opacity="${alpha}" stroke="${rim}" stroke-width="${rimWidth}" stroke-opacity=".75" stroke-linejoin="round"/>`
}

/** Dải màu tối → rực → sáng. Nấc giữa giữ độ rực, để mặt sáng không bị xám đục. */
export type Ramp = readonly [dark: string, vivid: string, light: string]
export const tone = ([dark, vivid, light]: Ramp, lum: number) => (lum < 0.55 ? mix(dark, vivid, lum / 0.55) : mix(vivid, light, (lum - 0.55) / 0.45))

/** Nhiều mặt cắt cạnh nhau. Phần tử thứ hai của mỗi mặt là độ sáng, 0 tối tới 1 sáng. */
export function facets(faces: readonly (readonly [readonly Pt[], number])[], ramp: Ramp, rim?: string): string {
  return faces
    .map(([pts, lum]) => glass(pts, tone(ramp, lum), tone(ramp, lum * 0.42), { rim: rim ?? tone(ramp, Math.min(1, lum + 0.35)), rimWidth: 0.9 }))
    .join('')
}

/** Nét neon: quầng nhoè, thân màu, lõi gần trắng. `d` là path SVG. */
export function neon(d: string, color: string, width = 2, o: { fill?: string; blur?: number; core?: number } = {}): string {
  const id = nextId()
  const { fill = 'none', blur = width * 2.4, core = 0.75 } = o
  return `<defs><filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${blur}"/></filter></defs>
    <g fill="${fill}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${d}" stroke="${color}" stroke-width="${width * 2.6}" opacity=".55" filter="url(#${id})"/>
    <path d="${d}" stroke="${color}" stroke-width="${width}"/>
    <path d="${d}" stroke="${mix(color, '#ffffff', 0.8)}" stroke-width="${width * 0.38}" opacity="${core}"/></g>`
}

/** Đốm sáng tròn tan dần ra ngoài. */
export function orb(x: number, y: number, r: number, color: string, o: { core?: string; alpha?: number } = {}): string {
  const id = nextId()
  const { core = mix(color, '#ffffff', 0.85), alpha = 1 } = o
  return `<defs><radialGradient id="${id}"><stop offset="0" stop-color="${core}" stop-opacity="${alpha}"/>
    <stop offset=".22" stop-color="${mix(color, core, 0.5)}" stop-opacity="${alpha * 0.95}"/>
    <stop offset=".5" stop-color="${color}" stop-opacity="${alpha * 0.4}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`
}

export function blurred(body: string, std: number, opacity = 1): string {
  const id = nextId()
  return `<defs><filter id="${id}" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="${std}"/></filter></defs>
    <g filter="url(#${id})" opacity="${opacity}">${body}</g>`
}

/** Ký tự code mờ khắc trong thân. */
export function glyphs(rows: readonly (readonly [number, number, string])[], color: string, size = 9, opacity = 0.4): string {
  const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  return `<g font-family="JetBrains Mono, monospace" font-size="${size}" font-weight="700" fill="${color}" opacity="${opacity}">${rows
    .map(([x, y, t]) => `<text x="${x}" y="${y}">${esc(t)}</text>`)
    .join('')}</g>`
}

export const toSvg = ([x, y, w, h]: Box, body: string, scale: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${Math.ceil(w * scale)}" height="${Math.ceil(h * scale)}">${body}</svg>`

/** Lật ngang một mảnh qua trục dọc x = axis. */
export function flip(part: Part, axis: number): Part {
  const [x, y, w, h] = part.box
  return {
    box: [2 * axis - x - w, y, w, h],
    pivot: [2 * axis - part.pivot[0], part.pivot[1]],
    body: `<g transform="translate(${2 * axis} 0) scale(-1 1)">${part.body}</g>`,
  }
}
