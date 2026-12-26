import type { CSSProperties, ReactNode } from 'react'
import type { Picture, PropName } from '../content/schema'

// Tranh truyện: nhân vật và đồ vật hoạt hình ghép theo dữ liệu, trong khung 320 × 180.
// Vật đứng vẽ từ chân (0, 0) lên trên; vật bay vẽ quanh tâm (0, 0).

const INK = '#1B2347'
const SKIN = '#FFD2A8'
const TONES = { good: '#16C784', bad: '#FF4D6D', gold: '#FFB52E', blue: '#4C8DFF' } as const
type Tone = keyof typeof TONES
interface Look { text?: string; color?: Tone }

const Eyes = ({ x = 6, y, r = 2.4 }: { x?: number; y: number; r?: number }) => (
  <g className="sc-blink" fill={INK}><circle cx={-x} cy={y} r={r} /><circle cx={x} cy={y} r={r} /></g>
)

/** Người: đầu to, thân ngắn. `hair` vẽ sau mặt, `top` vẽ trước mặt. */
function Person({ shirt, pants, hair, top, badge }: { shirt: string; pants: string; hair: ReactNode; top: ReactNode; badge?: ReactNode }) {
  return (
    <g>
      <ellipse cy="1" rx="19" ry="4" fill="#0003" />
      <path d="M-10 -16V-1H-2V-14H2V-1H10V-16Z" fill={pants} />
      <path d="M-13 -34Q-24 -28 -21 -16" stroke={SKIN} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path className="sc-wave" d="M13 -34Q26 -34 25 -47" stroke={SKIN} strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M-14 -14V-31Q-14 -40 0 -40Q14 -40 14 -31V-14Z" fill={shirt} />
      {badge}
      {hair}
      <circle cy="-55" r="19" fill={SKIN} />
      <circle cx="-11" cy="-49" r="3.4" fill="#FF9E8A" opacity=".7" /><circle cx="11" cy="-49" r="3.4" fill="#FF9E8A" opacity=".7" />
      <Eyes y={-55} />
      <path d="M-5 -48Q0 -42 5 -48" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      {top}
    </g>
  )
}

/** Ngắt chữ thành các dòng ngắn. SVG không tự xuống dòng. */
export function wrap(text: string, max: number): string[] {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines.at(-1)
    if (last !== undefined && last.length + word.length + 1 <= max) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}
const Lines = ({ text, max, size, y = 0, fill = INK, mono }: { text: string; max: number; size: number; y?: number; fill?: string; mono?: boolean }) => {
  const lines = wrap(text, max)
  const step = size * 1.22
  return (
    <g fontSize={size} fontWeight="800" fill={fill} textAnchor="middle" fontFamily={mono ? 'JetBrains Mono, monospace' : 'Be Vietnam Pro, sans-serif'}>
      {lines.map((l, i) => <text key={i} y={y + size * 0.36 + (i - (lines.length - 1) / 2) * step}>{l}</text>)}
    </g>
  )
}
const boxOf = (text: string, max: number, size: number) => {
  const lines = wrap(text, max)
  return { w: Math.max(...lines.map((l) => l.length)) * size * 0.6 + 20, h: lines.length * size * 1.22 + 13 }
}

const Envelope = ({ fill = '#FFF6DF', flap = '#FFD98A' }) => (
  <g>
    <rect x="-20" y="-13" width="40" height="27" rx="4" fill={fill} stroke={INK} strokeWidth="2" />
    <path d="M-19 -11L0 4L19 -11" fill={flap} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    <circle cy="3" r="4" fill="#FF5C7A" />
  </g>
)

const DRAW: Record<PropName, (o: Look) => ReactNode> = {
  minh: () => (
    <Person shirt="#FF5C5C" pants="#2F4B9B" badge={<Lines text="10" max={4} size={11} y={-25} fill="#fff" />} hair={null}
      top={<path d="M-19 -56Q-20 -77 0 -77Q20 -77 19 -56Q14 -66 6 -66Q-2 -62 -10 -66Q-17 -64 -19 -56Z" fill="#3A2417" />} />
  ),
  ha: () => (
    <Person shirt="#FFC531" pants="#7A4BD6"
      hair={<g fill="#4A2A1A"><circle cx="-21" cy="-58" r="8" /><circle cx="21" cy="-58" r="8" /><circle cy="-58" r="21" /></g>}
      top={<g><path d="M-18 -57Q-17 -75 0 -75Q17 -75 18 -57Q8 -69 -4 -67Q-13 -66 -18 -57Z" fill="#4A2A1A" /><circle cx="-21" cy="-51" r="3" fill="#FF7BD5" /><circle cx="21" cy="-51" r="3" fill="#FF7BD5" /></g>} />
  ),
  tung: () => (
    <Person shirt="#16B07A" pants="#25305E" hair={null}
      badge={<g><rect x="-10" y="-32" width="20" height="10" rx="2" fill="#fff" /><path d="M-7 -28.500H7M-7 -25.500H3" stroke="#16B07A" strokeWidth="1.6" /></g>}
      top={<g><path d="M-19 -60Q-18 -78 0 -78Q18 -78 19 -60Z" fill="#0E7F58" /><path d="M-3 -61H29Q26 -67 17 -67H0Z" fill="#0A5F42" /><circle cy="-78" r="2.6" fill="#8BFFE0" /></g>} />
  ),
  guard: () => (
    <Person shirt="#3F63D8" pants="#1D2A5E" hair={null}
      badge={<g fill="#FFD15C"><path d="M0 -35L2 -30H7L3 -27L5 -22L0 -25L-5 -22L-3 -27L-7 -30H-2Z" /></g>}
      top={<g><path d="M-21 -63Q-22 -80 0 -80Q22 -80 21 -63Z" fill="#27418F" /><path d="M-23 -62H23L19 -57H-19Z" fill="#141F47" /><circle cy="-70" r="4" fill="#FFD15C" /><path d="M0 -49Q-6 -54 -13 -47Q-6 -44 0 -47Q6 -44 13 -47Q6 -54 0 -49Z" fill="#6B6F85" /></g>} />
  ),
  tutin: () => (
    <g>
      <path d="M0 -26V-34" stroke="#6FA8FF" strokeWidth="2.5" /><circle className="sc-lamp" cy="-36" r="3.6" fill="#FFC857" />
      <circle r="25" fill="#6FA8FF" stroke="#CFE0FF" strokeWidth="1.5" /><path d="M-20 -14Q-10 -26 6 -23" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".6" fill="none" />
      <rect x="-19" y="-13" width="38" height="28" rx="13" fill="#0A1230" />
      <g className="sc-blink" stroke="#9FF1FF" strokeWidth="3.4" strokeLinecap="round" fill="none"><path d="M-12 -1Q-8 -7 -4 -1M4 -1Q8 -7 12 -1" /></g>
      <path d="M-6 6Q0 12 6 6" stroke="#9FF1FF" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </g>
  ),
  server: () => (
    <g>
      <ellipse cy="1" rx="36" ry="5" fill="#0003" />
      <path d="M-20 -4V2M20 -4V2" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <rect x="-32" y="-88" width="64" height="86" rx="12" fill="#5B7BFF" stroke={INK} strokeWidth="2.5" />
      <rect x="-26" y="-82" width="52" height="38" rx="8" fill="#0E1638" />
      <g className="sc-blink" fill="#8CF7FF"><circle cx="-10" cy="-65" r="4" /><circle cx="10" cy="-65" r="4" /></g><path d="M-7 -55Q0 -49 7 -55" stroke="#8CF7FF" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      {[-34, -20].map((y) => <g key={y}><rect x="-26" y={y} width="52" height="10" rx="4" fill="#3450C4" /><circle className="sc-lamp" cx="-18" cy={y + 5} r="2.5" fill="#3CF2B0" /><circle className="sc-lamp sc-late" cx="-9" cy={y + 5} r="2.5" fill="#FFC857" /><path d={`M2 ${y + 5}H20`} stroke="#8FA4FF" strokeWidth="2" strokeLinecap="round" /></g>)}
    </g>
  ),
  robot: () => (
    <g>
      <ellipse cy="1" rx="30" ry="5" fill="#0003" />
      <circle cx="-13" cy="-5" r="7" fill={INK} /><circle cx="13" cy="-5" r="7" fill={INK} />
      <path d="M-22 -34Q-36 -28 -34 -14M22 -34Q38 -36 36 -52" stroke="#8D99B8" strokeWidth="6" strokeLinecap="round" fill="none" />
      <rect x="-23" y="-42" width="46" height="34" rx="9" fill="#F0A33A" stroke={INK} strokeWidth="2.5" /><rect x="-11" y="-34" width="22" height="16" rx="4" fill="#FFE3AE" /><path d="M-6 -29H6M-6 -24H3" stroke="#B36A12" strokeWidth="2" strokeLinecap="round" />
      <path d="M0 -80V-90" stroke={INK} strokeWidth="2.5" /><circle className="sc-lamp" cy="-92" r="4" fill="#FF5C7A" />
      <rect x="-26" y="-80" width="52" height="36" rx="14" fill="#FFC257" stroke={INK} strokeWidth="2.5" />
      <circle cx="-11" cy="-62" r="8" fill="#fff" /><circle cx="11" cy="-62" r="8" fill="#fff" /><g className="sc-look" fill={INK}><circle cx="-11" cy="-62" r="3.6" /><circle cx="11" cy="-62" r="3.6" /></g>
    </g>
  ),
  leech: () => (
    <g>
      <path className="sc-wiggle" d="M-34 0Q-40 -22 -22 -24Q-6 -26 -8 -40Q-10 -60 14 -60Q38 -58 36 -34Q34 0 0 0Z" fill="#E0448F" stroke={INK} strokeWidth="2.5" />
      <path d="M-24 -10H24M-14 -20H30" stroke="#A82465" strokeWidth="2.5" opacity=".6" strokeLinecap="round" />
      <circle cx="6" cy="-46" r="6.5" fill="#fff" /><circle cx="24" cy="-46" r="6.5" fill="#fff" /><g className="sc-look" fill={INK}><circle cx="7" cy="-45" r="3" /><circle cx="25" cy="-45" r="3" /></g>
      <path d="M2 -56L12 -52M30 -56L20 -52" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M4 -33Q15 -24 27 -33Z" fill="#5B0F35" /><path d="M8 -33L11 -28L14 -33ZM17 -33L20 -28L23 -33Z" fill="#fff" />
    </g>
  ),
  bug: () => (
    <g>
      <g className="sc-flap" fill="#BFE6FF" opacity=".85"><ellipse cx="-13" cy="-9" rx="12" ry="7" transform="rotate(30 -13 -9)" /><ellipse cx="13" cy="-9" rx="12" ry="7" transform="rotate(-30 13 -9)" /></g>
      <ellipse rx="12" ry="14" fill="#FF6B6B" stroke={INK} strokeWidth="2" /><path d="M0 -4V13" stroke={INK} strokeWidth="2" /><circle cx="-6" cy="5" r="2.5" fill={INK} /><circle cx="6" cy="5" r="2.5" fill={INK} />
      <circle cy="-13" r="8" fill={INK} /><circle cx="-3" cy="-14" r="2.6" fill="#fff" /><circle cx="3" cy="-14" r="2.6" fill="#fff" /><path d="M-4 -20L-8 -27M4 -20L8 -27" stroke={INK} strokeWidth="2" strokeLinecap="round" />
    </g>
  ),
  dino: () => (
    <g>
      <ellipse cy="1" rx="28" ry="4" fill="#0003" />
      <path d="M-40 -8Q-24 -14 -20 -30Q-12 -44 4 -46V-60Q4 -74 20 -74H32Q42 -74 42 -64V-56Q42 -50 34 -50H24V-26Q24 -8 14 -8V0H6V-8H-6V0H-14V-8Q-28 -4 -40 -8Z" fill="#6BD36B" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <circle className="sc-blink" cx="22" cy="-64" r="3" fill={INK} /><path d="M28 -55H40" stroke={INK} strokeWidth="2" /><path d="M24 -34H31V-28" stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M4 -46L-4 -50L-3 -41L-12 -42L-10 -34L-18 -33" fill="#FFC857" />
    </g>
  ),
  phone: () => (
    <g>
      <rect x="-19" y="-66" width="38" height="66" rx="7" fill={INK} /><rect x="-15" y="-60" width="30" height="50" rx="3" fill="#D8F3FF" />
      <rect x="-12" y="-56" width="24" height="14" rx="2" fill="#5BCB6B" /><path d="M0 -56V-42" stroke="#fff" strokeWidth="1.4" /><circle cy="-49" r="3" fill="none" stroke="#fff" strokeWidth="1.4" />
      <path d="M-11 -36H11M-11 -30H4" stroke="#8AA4C8" strokeWidth="2.6" strokeLinecap="round" /><rect className="sc-lamp" x="-11" y="-23" width="22" height="9" rx="4" fill="#FF7A45" /><circle cy="-5" r="2.4" fill="#8AA4C8" />
    </g>
  ),
  letter: () => <Envelope />,
  envelope: () => (
    <g>
      <path d="M-14 -34H14V-2H-14Z" fill="#fff" stroke={INK} strokeWidth="2" /><path d="M-8 -27H8M-8 -21H8M-8 -15H3" stroke="#8AA4C8" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M-22 -14V16H22V-14L0 2Z" fill="#FFD98A" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    </g>
  ),
  reply: ({ text = '200', color }) => {
    const c = TONES[color ?? (text.startsWith('2') ? 'good' : text.startsWith('4') ? 'gold' : 'bad')]
    return (
      <g>
        <rect x="-26" y="-30" width="52" height="60" rx="6" fill="#fff" stroke={INK} strokeWidth="2" />
        <g transform="rotate(-6)"><rect x="-22" y="-23" width="44" height="22" rx="5" fill={c} /><Lines text={text} max={5} size={15} y={-12} fill="#fff" mono /></g>
        <path d="M-17 9H17M-17 16H17M-17 23H5" stroke="#B6C2DC" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    )
  },
  band: ({ text = '', color = 'good' }) => {
    const w = Math.max(42, text.length * 7.4 + 12)
    return <g>
      <ellipse rx="25" ry="17" fill="none" stroke={TONES[color]} strokeWidth="9" /><ellipse rx="25" ry="17" fill="none" stroke="#fff6" strokeWidth="2" transform="translate(-1 -2)" />
      <rect x={-w / 2} y="7" width={w} height="17" rx="4" fill="#fff" stroke={INK} strokeWidth="1.8" /><Lines text={text} max={20} size={10.5} y={15.5} />
    </g>
  },
  book: ({ text = 'SỔ' }) => (
    <g>
      <ellipse cy="1" rx="32" ry="4" fill="#0003" />
      <path d="M-30 -52Q-15 -60 0 -52Q15 -60 30 -52V-4Q15 -12 0 -4Q-15 -12 -30 -4Z" fill="#FFF6DF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" /><path d="M0 -52V-4" stroke={INK} strokeWidth="2" />
      <path d="M-24 -30H-6M-24 -23H-6M-24 -16H-10M6 -44H24M6 -37H24M6 -30H24M6 -23H24M6 -16H18" stroke="#C7A46A" strokeWidth="2" strokeLinecap="round" /><rect x="-26" y="-48" width="22" height="13" rx="2" fill="#E0448F" /><g transform="translate(-15 0)"><Lines text={text} max={9} size={text.length > 5 ? 5 : 8.5} y={-41.5} fill="#fff" /></g>
    </g>
  ),
  paper: ({ text = '', color }) => {
    const { w, h } = boxOf(text, 24, 10.5)
    return (
      <g>
        <path d={`M${-w / 2} ${-h / 2 - 4}H${w / 2 - 8}L${w / 2} ${-h / 2 + 4}V${h / 2 + 4}H${-w / 2}Z`} fill="#fff" stroke={color ? TONES[color] : INK} strokeWidth="2.2" strokeLinejoin="round" />
        <Lines text={text} max={24} size={10.5} mono />
      </g>
    )
  },
  capsule: ({ text = '' }) => {
    const { w } = boxOf(text, 18, 11)
    const half = Math.max(30, w / 2 + 2)
    return (
      <g>
        <rect x={-half} y="-19" width={half * 2} height="38" rx="19" fill="#9BF6FF" opacity=".55" /><rect x={-half} y="-19" width={half * 2} height="38" rx="19" fill="none" stroke="#0E8FA3" strokeWidth="3" />
        <path d={`M${-half + 12} -11H${half - 26}`} stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".9" /><Lines text={text} max={18} size={11} y={3} mono />
      </g>
    )
  },
  gate: ({ text = '', color }) => (
    <g>
      <path d="M-34 0V-58A34 34 0 0 1 34 -58V0H22V-56A22 22 0 0 0 -22 -56V0Z" fill="#B98BFF" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-22 0V-56A22 22 0 0 1 22 -56V0Z" fill={color ? TONES[color] : '#4B2A8F'} opacity=".85" />
      {color !== 'good' && <path d="M-11 0V-72M0 0V-77M11 0V-72M-22 -26H22M-22 -48H22" stroke="#2A1458" strokeWidth="2.5" opacity=".7" />}
      {text && <g transform="translate(0 -96)"><rect x={-(text.length * 4 + 9)} y="-10" width={text.length * 8 + 18} height="20" rx="6" fill="#fff" stroke={INK} strokeWidth="2" /><Lines text={text} max={20} size={12} /></g>}
    </g>
  ),
  station: ({ text = '', color = 'blue' }) => (
    <g>
      <path d="M-25 -4V-40Q-25 -50 -15 -50H15Q25 -50 25 -40V-4Z" fill={TONES[color]} stroke={INK} strokeWidth="2.5" /><path d="M-14 -4V-22Q-14 -28 -8 -28H8Q14 -28 14 -22V-4Z" fill="#141B3D" />
      <circle className="sc-lamp" cy="-56" r="4.5" fill="#FFC857" stroke={INK} strokeWidth="2" /><g className="sc-blink" fill="#fff"><circle cx="-7" cy="-38" r="3" /><circle cx="7" cy="-38" r="3" /></g>
      {text && <g transform="translate(0 12)"><rect x={-Math.max(...wrap(text, 9).map((l) => l.length)) * 3.3 - 7} y="-9" width={Math.max(...wrap(text, 9).map((l) => l.length)) * 6.6 + 14} height={wrap(text, 9).length * 12 + 6} rx="5" fill="#fff" /><Lines text={text} max={9} size={10} y={(wrap(text, 9).length - 1) * 6} /></g>}
    </g>
  ),
  belt: () => (
    <g>
      <rect x="-160" y="-6" width="320" height="13" rx="6" fill="#2B2F4A" /><path className="sc-belt" d="M-190 0H190" stroke="#FFC857" strokeWidth="4" strokeDasharray="14 14" />
      {[-140, -84, -28, 28, 84, 140].map((x) => <circle key={x} cx={x} cy="10" r="5" fill="#59608A" stroke={INK} strokeWidth="1.5" />)}
    </g>
  ),
  net: () => (
    <g>
      <path d="M-44 -30Q0 22 44 -30" fill="none" stroke="#fff" strokeWidth="2" opacity=".9" /><path d="M-34 -30Q0 6 34 -30M-22 -30Q0 -8 22 -30M-30 -15L6 -30M-14 -4L26 -30M30 -15L-6 -30M14 -4L-26 -30" stroke="#fff" strokeWidth="1.6" fill="none" opacity=".85" />
      <path d="M-46 -30H46" stroke="#FF7A45" strokeWidth="5" strokeLinecap="round" /><path d="M-44 -30V0M44 -30V0" stroke={INK} strokeWidth="4" strokeLinecap="round" />
    </g>
  ),
  bomb: () => (
    <g>
      <path d="M8 -12Q14 -22 22 -18" stroke="#8A6B4A" strokeWidth="3" fill="none" /><path className="sc-lamp" d="M22 -26L24 -20L30 -19L25 -15L26 -9L21 -13L16 -10L18 -16L14 -21L20 -20Z" fill="#FFC857" />
      <circle r="15" fill="#3A3F63" stroke={INK} strokeWidth="2.5" /><path d="M-8 -7Q-5 -11 0 -11" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" /><circle cx="-5" cy="0" r="2.2" fill="#fff" /><circle cx="5" cy="0" r="2.2" fill="#fff" /><path d="M-4 8Q0 4 4 8" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
  ball: () => (
    <g><circle r="12" fill="#fff" stroke={INK} strokeWidth="2" /><path d="M0 -5L5 -1L3 5H-3L-5 -1ZM0 -12V-5M11 -3L5 -1M7 10L3 5M-7 10L-3 5M-11 -3L-5 -1" fill={INK} stroke={INK} strokeWidth="1.5" /></g>
  ),
  tray: ({ text }) => (
    <g>
      {text && text !== '?' ? <g transform="translate(0 -17)"><rect x="-20" y="-16" width="40" height="30" rx="3" fill="#fff" stroke={INK} strokeWidth="2" /><Lines text={text} max={8} size={9.5} y={-1} /></g> : text === '?' && <Lines text="?" max={2} size={22} y={-16} fill="#FF4D6D" />}
      <path d="M-28 -4H28L22 5H-22Z" fill="#C9D3EC" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
    </g>
  ),
  wall: ({ text }) => (
    <g>
      <rect x="-9" y="-52" width="18" height="52" rx="3" fill="#FF9F6E" stroke={INK} strokeWidth="2.2" /><path d="M-9 -39H9M-9 -26H9M-9 -13H9M0 -52V-39M-4 -39V-26M4 -26V-13" stroke="#B4572A" strokeWidth="1.8" />
      {text && <><rect x={-Math.max(10, text.length * 5.6 + 3)} y="-72" width={Math.max(20, text.length * 11.2 + 6)} height="20" rx="10" fill="#fff" stroke={INK} strokeWidth="2" /><Lines text={text} max={9} size={18} y={-59} mono /></>}
    </g>
  ),
  bubble: ({ text = '', color }) => {
    const { w, h } = boxOf(text, 18, 12)
    return (
      <g>
        <path d={`M-6 ${h / 2 - 2}L-10 ${h / 2 + 11}L8 ${h / 2 - 2}Z`} fill={color ? TONES[color] : '#fff'} stroke={INK} strokeWidth="2" />
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="11" fill={color ? TONES[color] : '#fff'} stroke={INK} strokeWidth="2" /><path d={`M-5.5 ${h / 2 - 2.5}H7`} stroke={color ? TONES[color] : '#fff'} strokeWidth="3.5" />
        <Lines text={text} max={18} size={12} fill={color ? '#fff' : INK} />
      </g>
    )
  },
  sign: ({ text = '', color = 'blue' }) => {
    const { w, h } = boxOf(text, 20, 12.5)
    return <g><rect x={-w / 2} y={-h / 2} width={w} height={h} rx="8" fill={TONES[color]} stroke={INK} strokeWidth="2" /><Lines text={text} max={20} size={12.5} fill="#fff" /></g>
  },
  big: ({ text = '', color = 'gold' }) => (
    <g fontFamily="JetBrains Mono, monospace" fontWeight="800" fontSize="46" textAnchor="middle" strokeLinejoin="round"><text y="16" stroke={INK} strokeWidth="9" fill={INK}>{text}</text><text y="16" fill={TONES[color]} stroke="#fff" strokeWidth="1.5">{text}</text></g>
  ),
  check: () => <g><circle r="15" fill="#16C784" stroke="#fff" strokeWidth="3" /><path d="M-7 0L-2 6L8 -6" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>,
  cross: () => <g><circle r="15" fill="#FF4D6D" stroke="#fff" strokeWidth="3" /><path d="M-6 -6L6 6M6 -6L-6 6" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" /></g>,
  arrow: () => <path className="sc-nudge" d="M-20 -5H4V-14L22 0L4 14V5H-20Z" fill="#FFC857" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />,
}

const Cloud = ({ x, y, s, late }: { x: number; y: number; s: number; late?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path className={`sc-cloud ${late ? 'sc-late' : ''}`} d="M-26 8A10 10 0 0 1 -20 -9A15 15 0 0 1 8 -12A11 11 0 0 1 26 8Z" fill="#fff" opacity=".9" /></g>
)
const cog = (r: number, n: number) => {
  const d = Array.from({ length: n * 4 }, (_, i) => {
    const a = (i / (n * 4)) * Math.PI * 2
    const k = i % 4 < 2 ? r : r * 0.78
    return `${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`
  })
  return `M${d.join('L')}Z`
}
export const Cog = ({ x, y, r, fill, back }: { x: number; y: number; r: number; fill: string; back?: boolean }) => (
  <g transform={`translate(${x} ${y})`}><g className={`sc-cog ${back ? 'sc-cog-back' : ''}`}><path d={cog(r, 9)} fill={fill} /><circle r={r * 0.36} fill="#0004" /></g></g>
)

/** Khung chữ sát mép thì dời vào trong, để chữ không bị cắt. Tự Tin là quả bóng vẽ từ tâm nên không để chìm dưới đáy tranh. */
const LABELS: Partial<Record<PropName, [max: number, size: number]>> = { bubble: [18, 12], sign: [20, 12.5], paper: [24, 10.5] }
const halfOf = ({ is, text = '' }: Picture['props'][number]) => {
  const label = LABELS[is]
  return label ? boxOf(text, ...label).w / 2 : is === 'big' ? text.length * 13.8 + 4 : 0
}
const inside = (p: Picture['props'][number]) => {
  const half = halfOf(p) * (p.size ?? 1)
  if (!half || p.to) return p.x
  return half > 155 ? 160 : Math.min(315 - half, Math.max(half + 5, p.x))
}
const above = (p: Picture['props'][number]) => (p.is === 'tutin' && !p.to ? Math.min(p.y, 174 - 26 * (p.size ?? 1)) : p.y)

/** Bốn phông nền. Sáng và tươi, để tranh nổi lên giữa giao diện tối. */
const PLACE: Record<Picture['place'], ReactNode> = {
  pitch: (
    <>
      <rect width="320" height="180" fill="#8AD4FF" /><rect y="60" width="320" height="70" fill="#C9EEFF" opacity=".7" />
      <g transform="translate(284 30)"><path className="sc-cog" d={cog(25, 10)} fill="#FFE28A" /><circle r="16" fill="#FFC531" /></g>
      <Cloud x={60} y={30} s={0.9} /><Cloud x={190} y={22} s={0.65} late />
      <path d="M0 128Q50 84 110 118Q170 78 236 116Q280 94 320 112V180H0Z" fill="#7BCB83" /><rect y="126" width="320" height="54" fill="#43B35A" />
      {[0, 64, 128, 192, 256].map((x) => <path key={x} d={`M${x} 126H${x + 32}L${x + 24 + (x - 128) * 0.25} 180H${x - 14 + (x - 128) * 0.25}Z`} fill="#4FC267" />)}
      <path d="M0 134H320" stroke="#fff" strokeWidth="2" opacity=".7" /><path d="M134 126V104H186V126" stroke="#fff" strokeWidth="3" fill="none" /><path d="M142 126V104M150 126V104M158 126V104M166 126V104M174 126V104M134 112H186M134 119H186" stroke="#fff" strokeWidth=".8" opacity=".7" />
    </>
  ),
  gate: (
    <>
      <defs><linearGradient id="scg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6C4BD9" /><stop offset=".7" stopColor="#FF9BCB" /></linearGradient></defs>
      <rect width="320" height="180" fill="url(#scg)" /><circle cx="262" cy="42" r="21" fill="#FFF1C9" />
      <Cloud x={66} y={32} s={0.7} late />
      <path d="M0 134V88H14V78H28V88H44V78H58V88H262V78H276V88H292V78H306V88H320V134Z" fill="#5A35AE" /><path d="M0 100H320M0 116H320M40 88V100M100 88V100M170 88V100M230 88V100M20 100V116M70 100V116M135 100V116M200 100V116M260 100V116" stroke="#4A2894" strokeWidth="2" />
      {[24, 80, 136, 192, 248, 304].map((x, i) => <path key={x} className={`sc-flag ${i % 2 ? 'sc-late' : ''}`} d={`M${x - 11} 0H${x + 11}L${x} 18Z`} fill={['#FF5C7A', '#FFC531', '#3CF2B0'][i % 3]} />)}
      <rect y="132" width="320" height="48" fill="#8E63E8" /><path d="M0 148H320M0 166H320M40 132L20 180M120 132L112 180M200 132L208 180M280 132L300 180" stroke="#7A4FD6" strokeWidth="2" />
    </>
  ),
  factory: (
    <>
      <rect width="320" height="180" fill="#FFB765" /><path d="M0 0H320V26H0Z" fill="#E8893A" />
      {[40, 124, 208, 292].map((x) => <g key={x}><rect x={x - 24} y="38" width="48" height="34" rx="6" fill="#FFE7BD" /><path d={`M${x} 38V72M${x - 24} 55H${x + 24}`} stroke="#E8893A" strokeWidth="3" /></g>)}
      <Cog x={82} y={34} r={23} fill="#C9632B" /><Cog x={250} y={26} r={18} fill="#C9632B" back /><Cog x={166} y={22} r={15} fill="#D9743A" back />
      <circle className="sc-puff" cx="300" cy="30" r="9" fill="#fff" /><circle className="sc-puff sc-late" cx="24" cy="30" r="9" fill="#fff" />
      <rect y="130" width="320" height="50" fill="#8C4A2C" /><path d="M0 130H320" stroke="#FFD98A" strokeWidth="4" strokeDasharray="16 10" />
    </>
  ),
  vault: (
    <>
      <defs><linearGradient id="scv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2F3E9E" /><stop offset="1" stopColor="#8A4BC9" /></linearGradient></defs>
      <rect width="320" height="180" fill="url(#scv)" />
      {[34, 74].map((y, row) => (
        <g key={y}><path d={`M0 ${y + 26}H320`} stroke="#5B2E8E" strokeWidth="6" />
          {Array.from({ length: 24 }, (_, i) => <rect key={i} x={i * 13.5 + (row ? 4 : 0)} y={y + 2 + ((i * 7 + row * 5) % 9)} width="10" height={21 - ((i * 7 + row * 5) % 9)} rx="1.5" fill={['#FF7BA9', '#FFC857', '#4FE3D0', '#7DA2FF', '#FF9F6E'][(i * 3 + row) % 5]} opacity=".8" />)}
        </g>
      ))}
      {[[20, 118], [300, 114], [160, 14], [96, 112], [236, 120]].map(([x, y], i) => <path key={i} className={`sc-twinkle ${i % 2 ? 'sc-late' : ''}`} d={`M${x} ${y! - 7}L${x! + 2} ${y! - 2}L${x! + 7} ${y}L${x! + 2} ${y! + 2}L${x} ${y! + 7}L${x! - 2} ${y! + 2}L${x! - 7} ${y}L${x! - 2} ${y! - 2}Z`} fill="#FFF1C9" />)}
      <rect y="132" width="320" height="48" fill="#4A2A86" /><path d="M0 132H320" stroke="#FF9BE8" strokeWidth="3" /><path d="M0 152H320M60 132L46 180M160 132V180M260 132L274 180" stroke="#5E39A3" strokeWidth="2" />
    </>
  ),
}

/** Thứ tự vẽ: băng chuyền, mũi tên, mọi vật, rồi biển và lời nói sau cùng để không ai đứng che chữ. */
const layer = (is: PropName) => (is === 'belt' ? 0 : is === 'arrow' ? 1 : is === 'sign' || is === 'bubble' ? 3 : 2)

export function Scene({ pic, label }: { pic: Picture; label?: string }) {
  return (
    <svg className="scene" viewBox="0 0 320 180" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {PLACE[pic.place]}
      {pic.props.toSorted((a, b) => layer(a.is) - layer(b.is)).map((p, i) => {
        const go = p.to ? ({ '--dx': `${p.to[0] - p.x}px`, '--dy': `${p.to[1] - p.y}px` } as CSSProperties) : undefined
        return (
          <g key={i} transform={`translate(${inside(p)} ${above(p)})`}>
            <g className={p.to ? 'sc-go' : undefined} style={go}>
              <g className={p.move ? `sc-${p.move}` : undefined} style={{ animationDelay: `${-i * 0.37}s` }}>
                <g transform={p.size ? `scale(${p.size})` : undefined}>{DRAW[p.is](p)}</g>
              </g>
            </g>
          </g>
        )
      })}
    </svg>
  )
}

/** Một món riêng lẻ, để thả vào nền các màn hình khác. */
export const Prop = ({ is, text, color }: { is: PropName } & Look) => <>{DRAW[is]({ text, color })}</>
