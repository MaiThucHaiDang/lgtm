import { mix, neon, orb, toSvg } from '../arena/svg'
import type { Level, World } from '../content/schema'

const url = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** Hình nhỏ cho mỗi khái niệm, vẽ trong ô 64 × 64. */
const ICONS: Record<string, string> = {
  shield: 'M32 8L52 16V32C52 44 43 52 32 56C21 52 12 44 12 32V16ZM32 8V56M12 32H52',
  'twin-lamps': 'M12 24A9 9 0 1 1 30 24C30 30 26 31 26 36H16C16 31 12 30 12 24ZM17 42H25M34 24A9 9 0 1 1 52 24C52 30 48 31 48 36H38C38 31 34 30 34 24ZM39 42H47M14 54H50',
  'two-questions': 'M14 22C14 12 28 12 28 21C28 28 21 27 21 34M21 41V42M36 22C36 12 50 12 50 21C50 28 43 27 43 34M43 41V42M10 52H54',
  'three-gates': 'M8 54V26A7 7 0 0 1 22 26V54ZM25 54V18A7 7 0 0 1 39 18V54ZM42 54V26A7 7 0 0 1 56 26V54Z',
  crest: 'M32 8L38 22L54 22L41 32L46 48L32 38L18 48L23 32L10 22L26 22Z',
  'key-owner': 'M20 20A10 10 0 1 1 20 40A10 10 0 1 1 20 20ZM30 30H56M46 30V40M54 30V38',
  seal: 'M32 8A18 18 0 1 1 31.9 8ZM24 26L30 32L41 20M22 42L18 58L32 50L46 58L42 42',
  pipeline: 'M6 24H18V40H6ZM26 24H38V40H26ZM46 24H58V40H46ZM18 32H26M38 32H46',
  mouth: 'M10 18H54V46H10ZM10 26L18 32L26 26L34 32L42 26L50 32L54 28M10 40L18 34L26 40L34 34L42 40L50 34L54 38',
  tail: 'M8 32H30M30 20H42V44H30ZM42 26L56 16M42 38L56 48M46 32H56',
  gatekeeper: 'M32 10A7 7 0 1 1 31.9 10ZM20 54V36C20 28 44 28 44 36V54M50 12V54M50 12L56 20H44Z',
  leech: 'M32 12A20 20 0 1 1 31.9 12ZM32 20L36 28H28ZM32 44L28 36H36ZM20 32L28 28V36ZM44 32L36 36V28Z',
  capsule: 'M22 8H42A8 8 0 0 1 50 16V48A8 8 0 0 1 42 56H22A8 8 0 0 1 14 48V16A8 8 0 0 1 22 8ZM38 24C36 20 26 20 26 26C26 33 38 30 38 38C38 44 28 44 26 40M32 17V47',
  quote: 'M22 10H32L28 30H22ZM40 10H50L46 30H40ZM12 54L20 42L28 54L36 42L44 54L52 42',
  list: 'M10 16L14 20L22 11M28 16H54M10 32L14 36L22 27M28 32H54M10 48L20 48M28 48H54',
}
export function ConceptIcon({ art, color, size = 56 }: { art: string; color: string; size?: number }) {
  const d = ICONS[art] ?? ICONS['shield']!
  const svg = toSvg([0, 0, 64, 64], orb(32, 32, 32, color, { alpha: 0.28 }) + neon(d, color, 2.2, { blur: 3 }), 3)
  return <img src={url(svg)} width={size} height={size} alt="" />
}

const boxes = import.meta.glob<string>('./art/chest-*.webp', { eager: true, query: '?url', import: 'default' })
export type ChestKind = 'wood' | 'silver' | 'gold'
/** Rương thưởng dựng 3D. `bursting`: đang đóng rồi tự bật nắp. */
export function ChestPic({ kind, open = false, bursting = false }: { kind: ChestKind; open?: boolean; bursting?: boolean }) {
  return (
    <span className={`chest-pic ${bursting ? 'chest-burst' : ''}`} aria-hidden>
      {(bursting || !open) && <img src={boxes[`./art/chest-${kind}-dong.webp`]} alt="" draggable={false} />}
      {(bursting || open) && <img className="chest-lit" src={boxes[`./art/chest-${kind}-mo.webp`]} alt="" draggable={false} />}
    </span>
  )
}

const posters = import.meta.glob<string>('../arena/art/posters/*.webp', { eager: true, query: '?url', import: 'default' })
/** Tranh boss đứng trong cảnh của nó, dùng cho bản đồ. Ghép bằng tools/art/poster.ts. */
export const poster = (rig: Level['boss']['rig'], scene: World['scene']) => posters[`../arena/art/posters/${rig}-${scene}.webp`]

export type Mood = 'smug' | 'shock' | 'think' | 'happy'

/** Tự Tin: trợ lý AI đi cùng. Tròn, sáng, và luôn chắc nịch. */
export function TuTin({ mood = 'smug', size = 72 }: { mood?: Mood; size?: number }) {
  const eyes = {
    smug: 'M25 40Q31 34 37 40M51 40Q57 34 63 40',
    happy: 'M25 41Q31 33 37 41M51 41Q57 33 63 41',
    shock: 'M31 33A6 6 0 1 1 30.9 33ZM57 33A6 6 0 1 1 56.9 33Z',
    think: 'M26 38H36M52 35Q57 31 62 35',
  }[mood]
  const mouth = { smug: 'M34 52Q46 60 56 50', happy: 'M33 50Q44 64 55 50Z', shock: 'M44 51A4 5 0 1 1 43.9 51Z', think: 'M38 55H52' }[mood]
  return (
    <svg className="tutin" width={size} height={size} viewBox="0 0 88 88" aria-hidden>
      <defs>
        <radialGradient id="tt" cx=".35" cy=".25" r="1"><stop offset="0" stopColor="#CFE0FF" /><stop offset=".45" stopColor="#6FA8FF" /><stop offset="1" stopColor="#1F3E8F" /></radialGradient>
      </defs>
      <path d="M44 14V4" stroke="#6FA8FF" strokeWidth="3" /><circle cx="44" cy="5" r="4.5" fill="#FFC857" />
      <rect x="6" y="36" width="8" height="18" rx="4" fill="#3F6BD0" /><rect x="74" y="36" width="8" height="18" rx="4" fill="#3F6BD0" />
      <circle cx="44" cy="46" r="32" fill="url(#tt)" stroke={mix('#6FA8FF', '#ffffff', 0.5)} strokeWidth="1.6" />
      <rect x="18" y="26" width="52" height="38" rx="17" fill="#0A1230" />
      <path d={eyes} stroke="#9FF1FF" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d={mouth} stroke="#9FF1FF" strokeWidth="3.4" strokeLinecap="round" fill={mood === 'happy' ? '#9FF1FF' : 'none'} />
    </svg>
  )
}

export const Heart = ({ full }: { full: boolean }) => (
  <svg className={`heart ${full ? '' : 'heart-lost'}`} viewBox="0 0 24 22" aria-hidden>
    <path d="M12 21L2.4 11.4C-.6 8 1 1.6 6.4 1.4C9.4 1.3 11.2 3.2 12 5C12.8 3.2 14.6 1.3 17.6 1.4C23 1.6 24.6 8 21.6 11.4Z" />
  </svg>
)
export const Star = ({ on }: { on: boolean }) => (
  <svg className={`star ${on ? 'star-on' : ''}`} viewBox="0 0 48 46" aria-hidden>
    <path d="M24 2L30.6 16.2L46 18L34.6 28.6L37.6 44L24 36.4L10.4 44L13.4 28.6L2 18L17.4 16.2Z" />
  </svg>
)
export const Coin = () => (
  <svg className="coin" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10" /><path d="M8 9L5.5 12L8 15M16 9L18.5 12L16 15M13.4 7.5L10.6 16.5" /></svg>
)
