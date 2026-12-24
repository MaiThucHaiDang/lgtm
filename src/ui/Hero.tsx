import type { Look } from '../content/shop'
import cloak from '../arena/art/player/cloak.webp'
import hood from '../arena/art/player/hood.webp'
import parts from '../arena/art/player/parts.json'
import scarf from '../arena/art/player/scarf.webp'
import stamp from '../arena/art/player/stamp.webp'

/** Khung nhìn quanh nhân vật, cùng đơn vị với đấu trường. */
const VIEW = { x: -70, y: -150, w: 170, h: 160 }
const LAYERS = [
  { key: 'scarf', src: scarf, at: [0, -86], turn: 0 },
  { key: 'cloak', src: cloak, at: [0, -6], turn: 0 },
  { key: 'stamp', src: stamp, at: [12, -62], turn: -16 },
  { key: 'hood', src: hood, at: [0, -92], turn: 0 },
] as const

/** Người review mặc thử đồ: cùng ảnh và cùng bộ lọc màu với đấu trường nên mua về là đúng y vậy. */
export function Hero({ look }: { look: Look }) {
  const tint = `#${look.bolt.toString(16).padStart(6, '0')}`
  return (
    <div className="hero" role="img" aria-label="Người review đang mặc thử" style={{ '--bolt': tint } as React.CSSProperties}>
      <i className="hero-orb" aria-hidden />
      {LAYERS.map(({ key, src, at, turn }) => {
        const { box, pivot } = parts[key]
        const [bx, by, bw, bh] = box as [number, number, number, number]
        const [px, py] = pivot as [number, number]
        const pct = (n: number, of: number) => `${(n / of) * 100}%`
        return (
          <img key={key} className={`hero-${key}`} src={src} alt="" style={{
            left: pct(at[0] + bx - px - VIEW.x, VIEW.w), top: pct(at[1] + by - py - VIEW.y, VIEW.h), width: pct(bw, VIEW.w),
            transformOrigin: `${pct(px - bx, bw)} ${pct(py - by, bh)}`, rotate: `${turn}deg`,
            filter: look[key === 'hood' ? 'cloak' : key],
          }} />
        )
      })}
    </div>
  )
}
