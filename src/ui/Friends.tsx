import { useState } from 'react'
import type { World } from '../content/schema'
import { Cog, Prop, wrap } from './Scene'

export type FriendMood = 'calm' | 'argue' | 'hurry' | 'happy' | 'oops' | 'story' | 'ready'

const LINES: Record<FriendMood, string[]> = {
  calm: ['Cứ từ từ, không ai giục đâu!', 'Bí thì bấm Gợi ý nha!', 'Chữ gạch chân chạm vào được đó!', 'Đoán sai cũng không sao đâu!'],
  argue: ['Nó cãi kìa, bẻ lại đi!', 'Đọc kỹ từng lời nha!', 'Em tin ở bạn!'],
  hurry: ['Nó sắp đánh kìa!', 'Bí thì bấm Gợi ý, giờ dừng luôn!', 'Đọc kỹ đề nha!', 'Em tin ở bạn!', 'Chữ gạch chân chạm vào được đó!'],
  happy: ['Đỉnh quá!', 'Con bug khóc luôn rồi!', 'Trúng phóc!', 'Bạn giỏi hơn em rồi!', 'Yeahhh!'],
  ready: ['Sẵn sàng chưa?', 'Cố lên bạn ơi!', 'Em cổ vũ bạn nè!'],
  story: ['Ồ, ra là vậy!', 'Dễ mà, ha?', 'Đọc từ từ thôi nha!', 'Hay ghê!', 'Rồi sao nữa, rồi sao nữa?'],
  oops: ['Không sao, đọc xong là nhớ!', 'Ui, em cũng tưởng vậy!', 'Sai một lần, nhớ mãi luôn!', 'Lần sau là đúng nè!'],
}

/** Đám bạn nhỏ sống ở khoảng trống của bảng câu hỏi. Chỗ hẹp quá thì tự ẩn. */
export function Friends({ mood, scene }: { mood: FriendMood; scene: World['scene'] }) {
  const [line] = useState(() => LINES[mood][Math.floor(Math.random() * LINES[mood].length)]!)
  const lines = wrap(line, 17)
  const jump = mood === 'happy' ? 'sc-hop' : mood === 'oops' ? 'sc-shake' : 'sc-bob'
  return (
    <div className="friends" aria-hidden>
      <svg viewBox="0 64 360 136" preserveAspectRatio="xMidYMax meet">
        <g className="friends-far">
          {scene === 'reactor' && <><Cog x={34} y={80} r={36} fill="var(--a1)" /><Cog x={330} y={70} r={46} fill="var(--a1)" back /><Cog x={184} y={26} r={24} fill="var(--a2)" back /></>}
          {scene === 'castle' && <path d="M-60 200V120H-40V104H-24V120H0V84L18 60L36 84V120H70V104H84V120H270V104H284V120H316V76L336 50L356 76V120H420V200Z" fill="var(--a1)" />}
          {scene === 'cavern' && <path d="M-60 200V150L-20 90L4 150L22 60L50 160H70L84 120L100 165H260L280 110L300 160L322 50L350 150L380 96L420 170V200Z" fill="var(--a1)" />}
        </g>
        {[[22, 40], [330, 26], [70, 96], [300, 112], [180, 14]].map(([x, y], i) => <circle key={i} className={`sc-twinkle ${i % 2 ? 'sc-late' : ''}`} cx={x} cy={y} r="2.5" fill="var(--a2)" />)}
        <g className="friends-fly"><g className="sc-bob"><g transform="scale(.62)"><Prop is="letter" /></g></g></g>
        <g className="friends-fly friends-fly2"><g className="sc-bob"><g transform="scale(.7)"><Prop is="bug" /></g></g></g>
        <path d="M-300 184Q180 172 660 184V210H-300Z" fill="color-mix(in srgb, var(--a1) 34%, #0a1120)" />
        <g transform="translate(96 150)"><g className={jump}><g transform="scale(1.15)"><Prop is="tutin" /></g></g></g>
        <g transform="translate(226 118)">
          <rect x="-78" y={-13 - lines.length * 9} width="156" height={24 + lines.length * 18} rx="14" fill="#E8ECF8" /><path d="M-76 6L-96 18L-70 18Z" fill="#E8ECF8" />
          <g fontSize="15" fontWeight="800" textAnchor="middle" fill="#10162A">{lines.map((l, i) => <text key={i} y={4 + (i - (lines.length - 1) / 2) * 18}>{l}</text>)}</g>
        </g>
        <g className="friends-walk"><g className="sc-walk"><g transform="scale(.8)"><Prop is="ball" /></g></g></g>
        <g transform="translate(322 186)"><g className={mood === 'happy' ? 'sc-shake' : 'sc-hop'}><g transform="scale(.46)"><Prop is={scene === 'cavern' ? 'leech' : scene === 'castle' ? 'guard' : 'robot'} /></g></g></g>
      </svg>
    </div>
  )
}
