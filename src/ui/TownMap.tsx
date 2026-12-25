import type { ReactNode } from 'react'
import { catalog, worlds } from '../content'
import type { World } from '../content/schema'
import { Icon } from './bits'
import { useSideways } from './sideways'
import { useStore } from './store'

const W = 96
const H = 176
const GROUND = 160
const FLOOR = 11
/** Mỗi thế giới một kiểu mái, để nhìn dáng là nhớ ra chỗ nào. */
const ROOFS = ['mast', 'chimney', 'neon', 'tree', 'dome', 'crown', 'gable', 'arch', 'chimney', 'dome', 'gable', 'neon', 'castle', 'temple', 'spire', 'mast', 'cross'] as const
type Roof = (typeof ROOFS)[number]

function roof(kind: Roof, y: number, a: string, b: string, lit: boolean): ReactNode {
  const glow = lit ? b : '#46538a'
  switch (kind) {
    case 'mast': return <><path d={`M18 ${y}V${y - 6}H78V${y}Z`} fill={a} /><path d={`M48 ${y - 6}V${y - 24}M40 ${y - 17}H56`} stroke="#8fa0d8" strokeWidth="2.4" /><circle className={lit ? 'town-beacon' : ''} cx="48" cy={y - 26} r="3.4" fill={glow} /></>
    case 'chimney': return <><path d={`M24 ${y}V${y - 22}H36V${y}ZM60 ${y}V${y - 15}H71V${y}Z`} fill={a} />{lit && <><circle className="town-smoke" cx="30" cy={y - 27} r="5" /><circle className="town-smoke town-late" cx="66" cy={y - 20} r="4" /></>}</>
    case 'neon': return <><path d={`M16 ${y}L24 ${y - 12}H72L80 ${y}Z`} fill={a} /><rect x="27" y={y - 24} width="42" height="10" rx="3" fill="#141b38" stroke={glow} strokeWidth="2" /><path d={`M33 ${y - 19}H63`} stroke={glow} strokeWidth="2.4" strokeDasharray="5 3" /></>
    case 'tree': return <><circle cx="30" cy={y - 7} r="14" fill="#2f8f5b" /><circle cx="50" cy={y - 14} r="17" fill="#3cb371" /><circle cx="69" cy={y - 6} r="13" fill="#2f8f5b" />{lit && [[30, -9], [48, -20], [66, -8], [57, -10]].map(([x, d]) => <circle key={x} className="town-beacon" cx={x} cy={y + d!} r="2.3" fill={b} />)}</>
    case 'dome': return <><path d={`M20 ${y}A28 24 0 0 1 76 ${y}Z`} fill={a} /><path d={`M48 ${y - 24}V${y - 33}`} stroke="#8fa0d8" strokeWidth="2.4" /><path d={`M48 ${y - 34}L61 ${y - 30}L48 ${y - 26}Z`} fill={glow} /></>
    case 'crown': return <path d={`M16 ${y}V${y - 18}L29 ${y - 8}L38 ${y - 24}L48 ${y - 9}L58 ${y - 24}L67 ${y - 8}L80 ${y - 18}V${y}Z`} fill={a} stroke={glow} strokeWidth="2" strokeLinejoin="round" />
    case 'gable': return <><path d={`M12 ${y}L48 ${y - 26}L84 ${y}Z`} fill={a} /><circle cx="48" cy={y - 10} r="5" fill={glow} /></>
    case 'arch': return <><path d={`M16 ${y}V${y - 10}Q48 ${y - 34} 80 ${y - 10}V${y}Z`} fill={a} /><path d={`M34 ${y - 2}Q48 ${y - 22} 62 ${y - 2}`} fill="none" stroke={glow} strokeWidth="3" /></>
    case 'castle': return <path d={`M12 ${y}V${y - 20}H22V${y - 13}H31V${y - 20}H41V${y - 13}H55V${y - 20}H65V${y - 13}H74V${y - 20}H84V${y}Z`} fill={a} stroke={glow} strokeWidth="1.6" />
    case 'temple': return <><path d={`M10 ${y}L48 ${y - 20}L86 ${y}Z`} fill={a} /><circle className={lit ? 'town-beacon' : ''} cx="48" cy={y - 8} r="4.4" fill={glow} /></>
    case 'spire': return <><path d={`M26 ${y}L48 ${y - 40}L70 ${y}Z`} fill={a} /><path d={`M44 ${y - 44}L50 ${y - 36}H45L51 ${y - 27}`} fill="none" stroke={glow} strokeWidth="2.6" strokeLinejoin="round" /></>
    case 'cross': return <><path d={`M18 ${y}V${y - 9}H78V${y}Z`} fill={a} /><circle cx="48" cy={y - 19} r="11" fill="#141b38" stroke={glow} strokeWidth="2" /><path d={`M48 ${y - 25}V${y - 13}M42 ${y - 19}H54`} stroke={glow} strokeWidth="3.4" /></>
  }
}

interface House { world: World; levels: { id: string; done: boolean }[]; crowned: boolean; due: number }

function Building({ house, roofKind }: { house: House; roofKind: Roof }) {
  const { world, levels, crowned, due } = house
  const top = GROUND - levels.length * FLOOR - 8
  const lit = levels.filter((l) => l.done).length
  const [a, b] = world.accent
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <g fill={`color-mix(in srgb, ${a} ${lit ? 46 : 20}%, #1a2348)`}>{roof(roofKind, top, `color-mix(in srgb, ${a} ${lit ? 62 : 26}%, #1a2348)`, b, crowned)}<rect x="16" y={top} width="64" height={GROUND - top} rx="2" /></g>
      {levels.map((l, i) => {
        // Màn đầu ở tầng dưới cùng: học tới đâu đèn leo lên tới đó.
        const y = GROUND - (i + 1) * FLOOR - 1
        const blink = l.done && i < due
        return [23, 38, 53, 68].map((x, k) => <rect key={`${l.id}${k}`} className={blink && k % 2 === 0 ? 'town-blink' : ''} style={blink ? { animationDelay: `${(i * 3 + k) * 0.23}s` } : undefined} x={x - 3} y={y} width="8" height="6.4" rx="1.4" fill={l.done ? (k + i) % 4 === 3 ? '#8a7440' : '#ffd98a' : '#0c1230'} />)
      })}
      <path d={`M41 ${GROUND}V${GROUND - 9}A7 7 0 0 1 55 ${GROUND - 9}V${GROUND}Z`} fill={lit ? '#ffd98a' : '#0c1230'} transform="translate(0 0)" opacity={levels[0]!.done ? 0 : 1} />
      {crowned && [20, 34, 48, 62, 76].map((x, i) => <circle key={x} className="town-beacon" style={{ animationDelay: `${i * 0.3}s` }} cx={x} cy={top + 3 + Math.abs(48 - x) * -0.05 + 2} r="2" fill={['#FF7BD5', '#4FE3D0', '#FFC857', '#6FA8FF', '#3CF2B0'][i]} />)}
      {due > 0 && <g className="town-bug"><ellipse cx="0" cy="0" rx="5.4" ry="4" fill="#ff5470" /><circle cx="5" cy="-0.6" r="2.4" fill="#2a1030" /><path d="M-3 3L-5 6M0 4V7M3 3L5 6" stroke="#2a1030" strokeWidth="1.4" /></g>}
    </svg>
  )
}

/** Thị trấn sáng đèn: học một màn thì sáng một tầng, hạ trùm thì lên đèn màu, sắp quên thì cửa sổ nhấp nháy và có bọ gõ cửa. */
export function TownMap({ now, onReview, onVisit }: { now: number; onReview: (levels: string[]) => void; onVisit: (world: string) => void }) {
  const { save } = useStore()
  const { ref, ends, step } = useSideways<HTMLDivElement>()
  const houses = worlds.map((world): House => {
    const mine = catalog.filter((l) => l.world === world.id).toSorted((a, b) => a.id.localeCompare(b.id))
    const levels = mine.map((l) => ({ id: l.id, done: !!(save.levels[l.id]?.learned || save.levels[l.id]?.wins) }))
    const last = mine.at(-1)
    return { world, levels, crowned: !!last && (save.levels[last.id]?.wins ?? 0) > 0, due: levels.filter((l) => save.levels[l.id]?.teaches?.some((c) => (save.cards[c]?.due ?? Infinity) <= now)).length }
  }).filter((h) => h.levels.length > 0)
  const lights = houses.reduce((n, h) => n + h.levels.filter((l) => l.done).length, 0)
  return (
    <section className="town-box" aria-label={`Thị trấn, đã sáng ${lights} tầng`}>
      <div className="town-map" ref={ref}><ol>
        {houses.map((h, i) => (
          <li key={h.world.id}>
            <button type="button" onClick={() => {
              if (h.due > 0) return onReview(h.levels.filter((l) => l.done).map((l) => l.id))
              onVisit(h.world.id)
            }}>
              <Building house={h} roofKind={ROOFS[i % ROOFS.length]!} />
              <span>{h.world.title}<small>{h.due > 0 ? 'Có bọ! Chạm để ôn' : `${h.levels.filter((l) => l.done).length}/${h.levels.length}`}</small></span>
            </button>
          </li>
        ))}
      </ol></div>
      {!ends.left && <button type="button" className="town-go town-left" aria-label="Xem phía trái thị trấn" onClick={() => step(-1)}><Icon d="M15 5L8 12L15 19" /></button>}
      {!ends.right && <button type="button" className="town-go town-right" aria-label="Xem phía phải thị trấn" onClick={() => step(1)}><Icon d="M9 5L16 12L9 19" /></button>}
    </section>
  )
}
