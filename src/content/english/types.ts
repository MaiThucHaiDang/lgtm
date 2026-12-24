import type { Level, World } from '../schema'

/** Một thứ được đọc lên. Người chơi gõ `key`, từng ký tự một; các dấu còn lại trong `show` tự hiện ra. */
export interface Line {
  id: string
  /** Chữ đưa cho máy đọc. */
  say: string
  /** Cách viết đầy đủ, ví dụ «£45.50» hay «07700 900 123». Người chơi chỉ gõ chữ cái và chữ số. */
  show: string
  /** Mẹo nghe riêng cho câu này. */
  note?: string
  /** Cả câu, chỗ phải gõ thay bằng «…». Có thì người chơi vừa nhìn câu vừa nghe. */
  ask?: string
  /** Nghĩa tiếng Việt của cả câu, hiện sau khi gõ xong. */
  vi?: string
}

/** Đọc từng ký tự: ghép ngẫu nhiên lúc chơi từ các tiếng thu sẵn, nên không bao giờ hết đề. */
export interface Spell {
  kind: 'spell'
  /** Ký tự được bốc. Viết lặp thì hay gặp hơn. */
  pool: string
  /** Mỗi lượt đọc mấy ký tự: ít nhất, nhiều nhất. */
  size: [number, number]
}

export interface Pair {
  /** Các tiếng nghe thử, đúng tên tiếng thu sẵn: 'a', '8', 'double'… hoặc id của một Line. */
  hear: string[]
  title: string
  tip: string
}

export interface ListenLevel {
  id: string
  title: string
  rig: Level['boss']['rig']
  intro: string
  /** Một câu nói màn này luyện gì. */
  goal: string
  /** Bài học trước khi đánh: chạm vào là nghe được. */
  pairs: Pair[]
  /** Ba pha, càng về sau càng nhanh và ồn. */
  rounds: { title: string; from: Spell | { kind: 'lines'; ids: string[] }; gap: number; noise: 'none' | 'phone' | 'cafe'; chars: number }[]
  victory: string
}

export const ENGLISH: World = {
  id: 'en',
  title: 'Đài Nghe Đêm',
  subtitle: 'Game đọc, bạn gõ: từ chữ cái, con số tới tiếng Anh của dân code',
  topic: 'Nghe tiếng Anh',
  scene: 'castle',
  accent: ['#6FE3FF', '#FFC857'],
}

/** Ký tự phải gõ của một câu: chỉ chữ cái và chữ số, không phân biệt hoa thường. */
export const keysOf = (show: string) => show.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
