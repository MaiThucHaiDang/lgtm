import type { World } from '../../content/schema'
import { rendered } from '../art'
import { neon, type Part } from '../svg'

// Người chơi, lính lác và đạo cụ dùng chung.
export const MINT = '#3CF2B0'

/** Người review: áo choàng 3/4, đứng ở (0, 0), cao khoảng 130, tay cầm con dấu LGTM to như búa chiến. Dựng bằng tools/art/cast.py. */
export const playerArt = rendered('player', ['cloak', 'hood', 'scarf', 'stamp'])

/** Khiên sáu cạnh dựng lên khi đỡ đòn. */
export const shieldArt: Part = {
  box: [-60, -66, 120, 132],
  pivot: [0, 0],
  body: `<path d="M0 -52L45 -26V26L0 52L-45 26V-26Z" fill="${MINT}" fill-opacity=".16"/>` +
    neon('M0 -52L45 -26V26L0 52L-45 26V-26Z', MINT, 3.4) + neon('M0 -34L29 -17V17L0 34L-29 17V-17Z', '#B8FFEA', 1.2),
}

/** Vành gai quanh quả cầu đòn đánh. Nhuộm màu lúc chạy. */
export const boltShellArt: Part = {
  box: [-40, -40, 80, 80],
  pivot: [0, 0],
  body: `<g fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"><path d="M0 -30L9 -12L28 -10L14 4L18 24L0 14L-18 24L-14 4L-28 -10L-9 -12Z"/></g>`,
}

/** Dấu mực LGTM đập xuống lúc thắng. */
export const sealArt: Part = {
  box: [-120, -70, 240, 140],
  pivot: [0, 0],
  body: `<g transform="rotate(-7)">${neon('M-96 -42H96A8 8 0 0 1 104 -34V34A8 8 0 0 1 96 42H-96A8 8 0 0 1 -104 34V-34A8 8 0 0 1 -96 -42Z', MINT, 5, { blur: 9 })}
    <rect x="-92" y="-31" width="184" height="62" rx="4" fill="${MINT}" fill-opacity=".14" stroke="${MINT}" stroke-width="1.6"/>
    <text y="19" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="800" font-size="54" letter-spacing="3" fill="#D9FFF1">LGTM</text></g>`,
}

/** Lính lác: chung khung xương thân, cánh trái phải, mắt; mỗi thế giới một bộ hình. Tâm ở (0, 0). */
const PIECES = ['wingL', 'wingR', 'body', 'eye'] as const
export const minionArt = (place: World['scene']) => {
  const parts = rendered('minions', PIECES.map((k) => `${place}-${k}`))
  return PIECES.map((k) => [k, parts[`${place}-${k}`]!] as const)
}
