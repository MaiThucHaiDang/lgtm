import type { Look } from '../content/shop'
import { heroParts } from '../arena/art'

/** Khung nhìn quanh nhân vật, cùng đơn vị với đấu trường. */
const NEAR = { x: -78, y: -160, w: 186, h: 176 }
/** Bộ có cánh thì lùi máy ra cho đủ cánh. */
const FAR = { x: -112, y: -186, w: 226, h: 213.8 }
/** Thứ tự vẽ từ sau ra trước, chỗ đặt khớp và độ nghiêng, giống hệt đấu trường. */
const LAYERS = [
  { key: 'back', at: [0, -70], turn: 0 },
  { key: 'scarf', at: [0, -86], turn: 0 },
  { key: 'cloak', at: [0, -6], turn: 0 },
  { key: 'stamp', at: [12, -62], turn: -16 },
  { key: 'hood', at: [0, -92], turn: 0 },
] as const

/** Người review mặc thử đồ: cùng ảnh và cùng bộ lọc màu với đấu trường nên mua về là đúng y vậy. */
export function Hero({ look }: { look: Look }) {
  const tint = `#${look.bolt.toString(16).padStart(6, '0')}`
  const parts = heroParts(look.suit)
  const VIEW = parts.back ? FAR : NEAR
  return (
    <div className="hero" role="img" aria-label="Người review đang mặc thử" style={{ '--bolt': tint, '--aura': look.aura ? `#${look.aura.colors[0]!.toString(16).padStart(6, '0')}` : 'transparent' } as React.CSSProperties}>
      {look.aura && <i className="hero-aura" aria-hidden />}
      <i className="hero-orb" aria-hidden />
      {LAYERS.map(({ key, at, turn }) => {
        const part = parts[key]
        if (!part) return null
        const [bx, by, bw, bh] = part.box
        const [px, py] = part.pivot
        const pct = (n: number, of: number) => `${(n / of) * 100}%`
        return (
          <img key={key} className={`hero-${key}`} src={part.src} alt="" decoding="async" style={{
            left: pct(at[0] + bx - px - VIEW.x, VIEW.w), top: pct(at[1] + by - py - VIEW.y, VIEW.h), width: pct(bw, VIEW.w),
            transformOrigin: `${pct(px - bx, bw)} ${pct(py - by, bh)}`, rotate: `${turn}deg`,
            // Trọn bộ có màu riêng của nó; bộ lọc màu chỉ dành cho áo choàng mặc định.
            filter: part.own || key === 'back' ? undefined : look[key === 'hood' ? 'cloak' : key],
          }} />
        )
      })}
    </div>
  )
}
