import type { ReactNode } from 'react'
import type { PropName } from '../content/schema'
import { Rng } from '../engine/rng'
import { Prop } from './Scene'

const rng = new Rng(2026)
const stars = Array.from({ length: 70 }, () => ({ x: rng.int(1600), y: rng.int(430), r: 1 + rng.next() * 2, late: rng.next() > 0.5 }))
const block = (count: number, base: number, low: number, high: number) =>
  Array.from({ length: count }, (_, i) => {
    const w = 1600 / count
    const h = low + rng.next() * (high - low)
    const windows = Array.from({ length: Math.floor(h / 34) * 3 }, (_, k) => ({ x: i * w + 14 + (k % 3) * ((w - 40) / 2.4), y: base - h + 18 + Math.floor(k / 3) * 32, on: rng.next() > 0.45, blink: rng.next() > 0.8 }))
    return { x: i * w, w: w - 6, y: base - h, h, windows }
  })
const FAR = block(20, 660, 90, 250)
const NEAR = block(14, 690, 50, 170)

const Put = ({ is, x, y, s = 1, move = '', text, delay = 0 }: { is: PropName; x: number; y: number; s?: number; move?: string; text?: string; delay?: number }) => (
  <g transform={`translate(${x} ${y})`}><g className={move} style={{ animationDelay: `${-delay}s` }}><g transform={`scale(${s})`}><Prop is={is} text={text} /></g></g></g>
)
/** Bay ngang cả màn hình rồi quay lại từ đầu. */
const Fly = ({ y, seconds, delay, back, children }: { y: number; seconds: number; delay: number; back?: boolean; children: ReactNode }) => (
  <g transform={`translate(0 ${y})`}><g className={back ? 'town-fly town-back' : 'town-fly'} style={{ animationDuration: `${seconds}s`, animationDelay: `${-delay}s` }}><g className="sc-bob">{children}</g></g></g>
)

/** Thị trấn KickOff buổi tối: nền sống cho màn mở đầu, tháp và Codex. `quiet` thì dịu lại để nhường chữ. */
export function Town({ quiet = false }: { quiet?: boolean }) {
  return (
    <div className={`town ${quiet ? 'town-quiet' : ''}`} aria-hidden>
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="tn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0B1030" /><stop offset=".45" stopColor="#2A2A78" /><stop offset=".72" stopColor="#8A4BB0" /><stop offset=".8" stopColor="#FF8F8A" /></linearGradient>
          <linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1F9A5C" /><stop offset="1" stopColor="#0B4A38" /></linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#tn)" />
        {stars.map((s, i) => <circle key={i} className={`sc-twinkle ${s.late ? 'sc-late' : ''}`} cx={s.x} cy={s.y} r={s.r} fill="#FFF1C9" />)}
        <circle cx="1240" cy="170" r="70" fill="#FFE9B8" /><circle cx="1216" cy="152" r="13" fill="#EBCF93" /><circle cx="1262" cy="190" r="19" fill="#EBCF93" /><circle cx="1262" cy="140" r="8" fill="#EBCF93" />
        {[[180, 150, 2.2], [760, 90, 1.5], [980, 250, 1.8], [1480, 300, 2.1], [420, 300, 1.4]].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path className={`sc-cloud ${i % 2 ? 'sc-late' : ''}`} d="M-26 8A10 10 0 0 1 -20 -9A15 15 0 0 1 8 -12A11 11 0 0 1 26 8Z" fill="#C9B8FF" opacity=".35" /></g>
        ))}
        {[[FAR, '#3B2C7C'], [NEAR, '#231B57']].map(([list, fill], k) => (list as typeof FAR).map((b, i) => (
          <g key={`${k}${i}`}><rect x={b.x} y={b.y} width={b.w} height={b.h + 40} rx="4" fill={fill as string} />
            {b.windows.map((w, j) => w.on && <rect key={j} className={w.blink ? 'sc-lamp' : undefined} x={w.x} y={w.y} width="11" height="14" rx="2" fill={(i + j) % 3 ? '#FFD27A' : '#7DE8FF'} opacity=".85" />)}
          </g>
        )))}
        <Fly y={210} seconds={34} delay={6}><g transform="scale(1.3)"><Prop is="letter" /></g></Fly>
        <Fly y={330} seconds={46} delay={21} back><g transform="scale(1.3)"><Prop is="reply" text="200" /></g></Fly>
        <Fly y={440} seconds={29} delay={12}><g transform="scale(1.4)"><Prop is="bug" /></g></Fly>
        <Fly y={120} seconds={52} delay={30} back><g transform="scale(1.1)"><Prop is="tutin" /></g></Fly>
        <Fly y={520} seconds={38} delay={33}><g transform="scale(1.1)"><Prop is="bug" /></g></Fly>
        <path d="M0 690Q800 650 1600 690V900H0Z" fill="url(#tg)" />
        <path d="M0 740Q800 704 1600 740M0 820Q800 790 1600 820" stroke="#8CF7C0" strokeWidth="3" fill="none" opacity=".35" />
        <ellipse cx="800" cy="800" rx="190" ry="40" stroke="#D9FFE9" strokeWidth="4" fill="none" opacity=".5" />
        {[[60, 700], [560, 684], [1060, 684], [1540, 700]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M0 10V-170" stroke="#1A1645" strokeWidth="9" /><path className="sc-lamp" d="M-28 -190H28V-168H-28Z" fill="#FFF6C9" /></g>)}
        <Put is="minh" x={684} y={848} s={1.35} move="sc-walk" /><Put is="ha" x={922} y={848} s={1.35} move="sc-walk" delay={0.6} />
        <g transform="translate(730 826)"><g className="town-ball"><g transform="scale(1.35)"><Prop is="ball" /></g></g></g>
        <Put is="server" x={1160} y={862} s={1.55} move="sc-bob" /><Put is="tung" x={1310} y={860} s={1.4} move="sc-hop" delay={0.4} /><Put is="dino" x={1480} y={866} s={1.8} move="sc-bob" delay={0.8} />
        <Put is="robot" x={440} y={862} s={1.6} move="sc-bob" delay={0.5} /><Put is="guard" x={290} y={860} s={1.4} move="sc-walk" /><Put is="leech" x={120} y={866} s={1.5} move="sc-hop" delay={0.2} />
        <Put is="bug" x={560} y={842} s={1.1} move="sc-walk" delay={1} />
      </svg>
    </div>
  )
}
