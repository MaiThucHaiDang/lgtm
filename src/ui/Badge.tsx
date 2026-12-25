import { TIERS, type Tier } from '../engine/rank'

const SHAPES = [
  'M32 10L50 17V34C50 45 42 52 32 56C22 52 14 45 14 34V17Z',
  'M32 8L52 20V44L32 56L12 44V20Z',
  'M32 8L46 13L54 26V38L46 51L32 56L18 51L10 38V26L18 13Z',
] as const
/** Huy hiệu hạng: hạng càng cao thì thêm cánh, thêm sao, thêm vương miện. */
export function Badge({ tier, size = 96, dim = false }: { tier: Tier; size?: number; dim?: boolean }) {
  const n = TIERS.indexOf(tier)
  const c = tier.color
  const id = `bd${n}`
  const dark = `color-mix(in srgb, ${c} 45%, #0a1024)`
  return (
    <svg className={`badge ${dim ? 'badge-dim' : ''}`} viewBox="-24 -8 112 80" width={size} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor={c} /><stop offset="1" stopColor={dark} /></linearGradient></defs>
      {Array.from({ length: Math.min(3, Math.floor(n / 2)) }, (_, i) => [1, -1].map((s) => (
        <path key={`${i}${s}`} transform={s < 0 ? 'translate(64 0) scale(-1 1)' : undefined} d={`M12 ${24 + i * 9}C${-4 - i * 1} ${22 + i * 8} ${-16 + i * 4} ${14 + i * 9} ${-20 + i * 5} ${4 + i * 10}C${-20 + i * 5} ${24 + i * 9} ${-8 + i * 2} ${36 + i * 7} 14 ${36 + i * 6}Z`} fill={`url(#${id})`} stroke={dark} strokeWidth="1.5" opacity={1 - i * 0.12} />
      )))}
      <path d={SHAPES[Math.min(2, Math.floor(n / 3))]} fill={`url(#${id})`} stroke="#fff" strokeOpacity=".7" strokeWidth="1.6" />
      <path d={SHAPES[Math.min(2, Math.floor(n / 3))]} transform="translate(32 32) scale(.78) translate(-32 -32)" fill={dark} />
      <path d="M22 33L29 40L43 25" fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      {n >= 5 && <path d="M20 4L22 -5L28 1L32 -7L36 1L42 -5L44 4Z" fill={c} stroke="#fff" strokeOpacity=".8" strokeWidth="1.2" strokeLinejoin="round" />}
      {n >= 7 && [[-14, 4], [78, 4], [32, 66]].map(([x, y]) => <path key={x} className="badge-spark" d={`M${x} ${y! - 6}L${x! + 1.6} ${y! - 1.6}L${x! + 6} ${y}L${x! + 1.6} ${y! + 1.6}L${x} ${y! + 6}L${x! - 1.6} ${y! + 1.6}L${x! - 6} ${y}L${x! - 1.6} ${y! - 1.6}Z`} fill="#fff" />)}
    </svg>
  )
}
