/**
 * Dáng riêng của từng boss dáng người: đứng thở, gồng, ra đòn, trúng đòn. Chỉ là số liệu; `Human` trong rigs.ts đọc và chạy.
 * Boss mới: thêm một mục vào MOVES. Chưa thêm thì dùng PLAIN, vẫn đánh được.
 *
 * Mỗi khớp là ba số. `at`: dời cả người (phải, lên, ra trước; mét). `lean`, `head`, `L`, `R`: góc quay quanh ba trục (radian).
 * Tay buông xuống, nên với tay thì trục 0 âm là đưa tay ra trước; trục 2 âm là giơ tay L ra ngoài, dương là giơ tay R.
 */
export const JOINTS = ['at', 'lean', 'head', 'L', 'R'] as const
type Joint = (typeof JOINTS)[number]
type V3 = readonly [number, number, number]
export type Dang = Partial<Record<Joint, V3>>
/** `sin` đong đưa, `nhay` nảy lên, `tich` giật từng nấc như kim đồng hồ, `gat` gục từ từ rồi giật mình. */
type Shape = 'sin' | 'nhay' | 'tich' | 'gat'
export type Wave = readonly [joint: Joint, axis: 0 | 1 | 2, size: number, rate: number, phase?: number, shape?: Shape]
/** Hiệu ứng lúc ra đòn. */
export type Boom = 'rung' | 'xu' | 'muc' | 'song' | 'chem' | 'keo' | 'chu' | 'tia' | 'dau'

export interface Moves {
  /** Dáng lúc nghỉ. */
  rest?: Dang
  idle: readonly Wave[]
  /** Dáng lúc gồng hết cỡ, và phần rung theo khi gồng. */
  wind: Dang
  shake?: readonly Wave[]
  /** Dáng lúc đòn tới đích; `arc` là chỗ vồng lên giữa đường. */
  hit: Dang
  arc?: Dang
  hurt: Dang
  /** Lò xo: độ cứng và độ tắt. Cứng ít là nặng nề hoặc lơ lửng, tắt ít là lắc lư lâu. */
  spring?: readonly [stiff: number, damp: number]
  /** Đầu vũ khí, tính từ vai (hoặc từ cổ), để đốm sáng tụ vào lúc gồng và kéo vệt lúc vung. */
  tip: readonly [at: 'L' | 'R' | 'head', x: number, y: number, z: number]
  color: number
  boom: Boom
  /** Chữ bay ra (`chu`) hoặc in xuống (`dau`). */
  text?: string
}

const PLAIN: Moves = {
  idle: [['L', 2, 0.03, 1.2], ['R', 2, 0.03, 1.2, 0.9], ['lean', 1, 0.05, 0.7]],
  wind: { at: [0, 0, -0.22], lean: [-0.09, 0.12, 0], L: [-0.5, 0, -0.2], R: [-0.5, 0, 0.2] },
  hit: { at: [-0.75, 0, 0.75], lean: [0.22, -0.25, 0.16], L: [0.6, 0, 0.3], R: [0.3, 0, -0.3] },
  hurt: { at: [0.28, 0, -0.3], lean: [-0.12, 0, -0.1], head: [-0.35, 0, -0.14] },
  tip: ['L', -0.5, -1.2, 0.6], color: 0xff4d6d, boom: 'song',
}

const MOVES: Record<string, Moves> = {
  // Quan toà: giơ búa qua đầu, nện cả người xuống.
  judge: {
    idle: [['head', 1, 0.12, 0.7], ['L', 2, -0.1, 1.5, 0, 'nhay'], ['R', 2, 0.03, 1]],
    wind: { at: [0.12, 0.06, -0.25], lean: [-0.12, 0.16, -0.07], head: [0.18, -0.1, 0], L: [0, 0, -1.05], R: [-0.25, 0, 0.12] },
    shake: [['L', 2, 0.05, 9]],
    hit: { at: [-0.7, -0.08, 0.7], lean: [0.32, -0.25, 0.16], head: [0.2, 0, 0], L: [-0.5, 0, 0.5], R: [0.2, 0, 0.3] },
    hurt: { at: [0.25, 0, -0.25], lean: [-0.12, 0.1, -0.08], head: [-0.2, 0.35, -0.3] },
    spring: [24, 0.55], tip: ['L', -0.52, -0.18, 0.62], color: 0xffc857, boom: 'rung',
  },
  // Kẻ trộm: rình qua rình lại, thụp xuống, lướt ngang rồi đâm.
  thief: {
    rest: { at: [0, -0.06, 0], lean: [0.05, 0.1, 0] },
    idle: [['at', 0, 0.16, 1.1], ['lean', 2, -0.05, 1.1], ['head', 1, 0.38, 0.8, 1], ['R', 0, 0.12, 2.2]],
    wind: { at: [0.5, -0.26, -0.3], lean: [0.16, 0.42, -0.14], head: [-0.12, -0.5, 0], L: [-0.3, 0, 0.3], R: [-0.7, 0, 0.75] },
    shake: [['at', 0, 0.05, 7]],
    hit: { at: [-1.15, -0.1, 0.8], lean: [0.2, -0.65, 0.12], head: [0, 0.3, 0], L: [0.4, 0, -0.5], R: [-1.35, -0.3, -0.1] },
    arc: { lean: [0, -0.4, 0.15] },
    hurt: { at: [0.55, -0.1, -0.2], lean: [0.05, 0.5, -0.18], head: [0.2, -0.2, 0] },
    spring: [32, 0.7], tip: ['R', 0.5, 0.15, 0.58], color: 0xff4d8d, boom: 'chem',
  },
  // Người giữ khoá: xoay chìa khổng lồ, chùm chìa lách cách.
  keymaster: {
    idle: [['L', 1, 0.16, 1.1], ['R', 2, 0.07, 4.6], ['head', 2, 0.1, 0.9], ['lean', 1, 0.05, 0.6]],
    wind: { at: [0.15, 0, -0.2], lean: [-0.06, 0.2, -0.04], head: [0.08, 0, 0.12], L: [0.1, 0, -0.32], R: [-0.4, 0, 0.8] },
    shake: [['L', 1, 0.42, 5.2], ['R', 2, 0.12, 15]],
    hit: { at: [-0.45, 0, 0.55], lean: [0.16, -0.35, 0.08], head: [0, 0, -0.35], L: [0.2, 0, 0.62], R: [0.2, 0, 0.3] },
    hurt: { at: [0.25, 0, -0.25], lean: [-0.1, 0.25, -0.08], head: [-0.1, 0, 0.4], R: [0, 0, 0.35] },
    spring: [22, 0.4], tip: ['L', -0.5, 1.05, 0.6], color: 0xff9a3c, boom: 'song',
  },
  // Con buôn: tung hứng đồng xu, cân nghiêng qua lại, rồi ném cả vốc.
  merchant: {
    idle: [['L', 0, -0.22, 2.1, 0, 'nhay'], ['R', 2, 0.1, 1.2], ['head', 2, 0.07, 1.05], ['lean', 2, 0.03, 1.05]],
    wind: { at: [0.1, 0.03, -0.25], lean: [-0.16, 0.15, -0.05], head: [-0.2, 0, 0.1], L: [-0.95, 0, -0.55], R: [-0.1, 0, 0.3] },
    shake: [['L', 0, -0.25, 5, 0, 'nhay'], ['head', 0, 0.06, 9]],
    hit: { at: [-0.35, 0, 0.45], lean: [0.2, -0.42, 0.12], head: [0.1, 0.1, 0], L: [-1.3, -0.4, 0.1], R: [0.2, 0, 0.35] },
    hurt: { at: [0.22, -0.05, -0.25], lean: [0.14, 0.1, -0.1], head: [0.15, 0, -0.15], L: [-0.4, 0, 0.55], R: [-0.4, 0, -0.5] },
    spring: [26, 0.5], tip: ['L', -0.6, -0.95, 0.75], color: 0xffd257, boom: 'xu',
  },
  // Thư ký: cắm cúi viết, giơ bút lên rồi phẩy mực.
  scribe: {
    rest: { lean: [0.05, 0.08, 0], head: [0.16, 0.3, 0], R: [-0.35, 0, -0.12] },
    idle: [['L', 2, 0.05, 6.3], ['L', 0, 0.05, 4.1], ['head', 1, 0.08, 1.6], ['head', 0, 0.04, 3.1]],
    wind: { at: [0.12, 0.04, -0.2], lean: [-0.13, 0.25, -0.05], head: [-0.25, -0.35, 0], L: [-0.2, 0, -0.85], R: [0.2, 0, 0.1] },
    shake: [['L', 2, 0.06, 11]],
    hit: { at: [-0.35, 0, 0.5], lean: [0.1, -0.6, 0.12], head: [-0.1, 0.1, 0], L: [-0.45, 0, 0.65], R: [0.3, 0, 0.3] },
    hurt: { at: [0.25, 0, -0.25], lean: [-0.06, -0.15, -0.08], head: [0.2, -0.1, -0.1], R: [-0.55, 0, -0.55] },
    spring: [28, 0.5], tip: ['L', -0.8, 0.25, 0.6], color: 0x4a8cff, boom: 'muc',
  },
  // Đèn giao thông: cứng đơ, quay đầu từng nấc, giơ biển FAIL.
  lamp: {
    idle: [['head', 1, 0.28, 0.9, 0, 'tich'], ['L', 2, -0.05, 1.8, 0, 'tich'], ['R', 2, 0.05, 1.8, 1, 'tich']],
    wind: { at: [0, 0.1, -0.12], head: [0.1, 0, 0], L: [-0.2, 0, -1.2], R: [0, 0, 0.35] },
    shake: [['head', 2, 0.05, 22]],
    hit: { at: [-0.4, 0, 0.6], lean: [0.16, -0.18, 0.08], head: [0.25, 0, 0.2], L: [-0.95, 0, 0.1], R: [0, 0, 0.5] },
    hurt: { at: [0.2, 0, -0.2], lean: [-0.08, 0, -0.06], head: [-0.15, 0.5, -0.4] },
    spring: [30, 0.2], tip: ['L', -0.52, -0.42, 0.66], color: 0xff3048, boom: 'song',
  },
  // Hiệp sĩ: đứng ngủ gật, gồng thì giật mình tỉnh hẳn, bổ kích xuống.
  knight: {
    rest: { L: [0, 0, 0.04] },
    idle: [['head', 0, 0.62, 0.2, 0, 'gat'], ['lean', 0, 0.1, 0.2, 0, 'gat'], ['lean', 2, 0.03, 0.9], ['R', 2, -0.04, 0.9]],
    wind: { at: [0.12, 0.05, -0.25], lean: [-0.12, 0.2, -0.06], head: [-0.05, -0.15, 0], L: [0.05, 0, -0.45], R: [-0.45, 0, -0.32] },
    shake: [['L', 2, 0.03, 13]],
    hit: { at: [-0.6, 0, 0.6], lean: [0.2, -0.3, 0.1], head: [0.1, 0.1, 0], L: [0.2, 0, 0.72], R: [0.1, 0, 0.35] },
    hurt: { at: [0.18, 0.18, -0.25], lean: [-0.14, 0, -0.08], head: [-0.4, 0, -0.1], R: [-0.4, 0, -0.35] },
    spring: [22, 0.5], tip: ['L', -0.5, 1.45, 0.52], color: 0xcfe4ff, boom: 'chem',
  },
  // Bóng ma: lượn hình số tám, lùi xa rồi lướt tới quét lưỡi hái.
  ghost: {
    rest: { at: [0, 0.16, 0] },
    idle: [['at', 0, 0.26, 0.8], ['at', 1, 0.12, 1.6], ['lean', 2, -0.08, 0.8, 0.5], ['R', 2, 0.07, 0.8, 1], ['L', 2, 0.08, 0.8, 2]],
    wind: { at: [0.35, 0.25, -0.6], lean: [-0.1, 0.4, -0.14], head: [0.15, -0.3, 0], L: [-0.4, 0, -0.5], R: [0, 0, -0.4] },
    shake: [['at', 1, 0.04, 6]],
    hit: { at: [-0.95, -0.05, 0.8], lean: [0.14, -0.55, 0.24], head: [0, 0.25, 0], L: [0, 0, -0.6], R: [0.15, -0.2, 0.72] },
    arc: { at: [0, 0.3, 0] },
    hurt: { at: [0.6, 0.2, -0.7], lean: [-0.1, 0.7, -0.15], head: [-0.2, -0.3, 0] },
    spring: [15, 0.7], tip: ['R', -0.5, 0.3, 0.6], color: 0xff8a2c, boom: 'chem',
  },
  // Người băng: nặng, thở chậm, giơ hai tay qua đầu rồi đập sàn.
  ice: {
    idle: [['at', 1, 0.035, 1], ['L', 2, -0.07, 1], ['R', 2, 0.07, 1], ['head', 1, 0.1, 0.5]],
    wind: { at: [0.1, 0.04, -0.35], lean: [-0.16, 0, 0], head: [0.2, 0, 0], L: [0, 0, -1.7], R: [0, 0, 1.7] },
    shake: [['lean', 2, 0.015, 17]],
    hit: { at: [-0.5, -0.1, 0.65], lean: [0.36, -0.12, 0.04], head: [-0.15, 0, 0], L: [-0.75, 0, 0.2], R: [-0.75, 0, -0.2] },
    hurt: { at: [0.12, 0, -0.14], lean: [-0.07, 0.08, -0.05], head: [-0.15, 0.2, -0.08] },
    spring: [16, 0.85], tip: ['L', -0.55, -1.55, 0.5], color: 0x9fe8ff, boom: 'rung',
  },
  // Golem đá: lắc người, nhún nhảy lên rồi dậm.
  squatter: {
    idle: [['lean', 2, 0.055, 1.4], ['at', 0, 0.07, 1.4], ['L', 2, -0.07, 1.4, 1], ['R', 2, 0.07, 1.4], ['head', 2, -0.08, 1.4, 0.6]],
    wind: { at: [0.1, 0.3, -0.2], lean: [-0.05, 0, 0.05], head: [0.25, 0, 0], L: [0, 0, -0.85], R: [0, 0, 0.85] },
    shake: [['lean', 2, 0.05, 6], ['at', 1, 0.05, 12]],
    hit: { at: [-0.5, 0, 0.6], lean: [0.1, -0.1, 0], head: [0.2, 0, 0], L: [0.2, 0, -0.4], R: [0.2, 0, 0.4] },
    arc: { at: [0, 0.6, 0] },
    hurt: { at: [0.15, 0, -0.15], lean: [-0.08, 0, -0.15], head: [0, 0, 0.2] },
    spring: [20, 0.6], tip: ['L', -0.6, -1.45, 0.5], color: 0xffb27a, boom: 'rung',
  },
  // Thợ may: nhấp kéo, dang hai tay như lưỡi kéo rồi cắt chéo.
  tailor: {
    rest: { head: [0.05, 0.1, 0.06] },
    idle: [['L', 2, -0.16, 1.7, 0, 'nhay'], ['R', 2, 0.05, 1.1], ['head', 2, 0.12, 0.8], ['lean', 1, 0.09, 0.8]],
    wind: { at: [0.1, 0.02, -0.25], lean: [-0.1, 0, 0], head: [0.05, -0.2, 0.15], L: [-0.1, 0, -0.95], R: [-0.1, 0, 0.95] },
    shake: [['L', 2, 0.1, 10], ['R', 2, -0.1, 10]],
    hit: { at: [-0.65, 0, 0.7], lean: [0.2, -0.25, 0.08], head: [0.1, 0, 0.1], L: [-0.6, 0, 0.55], R: [-0.6, 0, -0.55] },
    hurt: { at: [0.28, -0.04, -0.25], lean: [0.12, 0.25, -0.12], head: [-0.25, 0, -0.25] },
    spring: [30, 0.45], tip: ['L', -0.6, 0.3, 0.6], color: 0xff7bd5, boom: 'keo',
  },
  // Tiếng vọng: lắc như quả chuông, gõ chiêng phát sóng.
  echo: {
    rest: { at: [0, 0.08, 0] },
    idle: [['lean', 2, 0.075, 1.6], ['head', 2, -0.13, 1.6, 0.5], ['at', 1, 0.05, 1.3], ['L', 2, 0.06, 1.6, 1], ['R', 2, 0.06, 1.6, 1]],
    wind: { at: [0.1, 0.08, -0.2], lean: [-0.06, -0.12, -0.06], L: [-0.2, 0, -1], R: [-0.45, 0, -0.25] },
    shake: [['lean', 2, 0.03, 8]],
    hit: { at: [-0.25, 0.05, 0.45], lean: [0.08, 0.2, 0.05], head: [0, -0.2, 0.2], L: [-0.6, 0, 0.75], R: [-0.6, 0, -0.65] },
    hurt: { at: [0.25, 0, -0.2], lean: [0, 0, -0.24], head: [0, 0, 0.35] },
    spring: [20, 0.16], tip: ['R', 0.5, -1.55, 0.7], color: 0x5cffd0, boom: 'song',
  },
  // Thợ giả con dấu: lấm lét sau tờ giấy, giơ dấu lên đóng cái rầm.
  forger: {
    rest: { lean: [0.06, 0.12, 0], R: [-0.2, 0, -0.25] },
    idle: [['head', 1, 0.36, 0.7, 0, 'tich'], ['head', 0, 0.06, 2], ['R', 2, 0.04, 1.3], ['L', 2, 0.03, 1.3]],
    wind: { at: [0.12, 0.06, -0.2], lean: [-0.14, 0.1, -0.06], head: [0.05, -0.2, 0], L: [-0.25, 0, -1], R: [-0.1, 0, -0.1] },
    shake: [['L', 2, 0.05, 12]],
    hit: { at: [-0.65, -0.08, 0.65], lean: [0.28, -0.2, 0.12], head: [0.1, 0, 0], L: [-0.4, 0, 0.3], R: [0.1, 0, 0.35] },
    arc: { at: [0, 0.2, 0] },
    hurt: { at: [0.25, -0.05, -0.25], lean: [0.04, -0.1, -0.08], head: [0.2, 0.2, 0], R: [-0.4, 0, -0.55] },
    spring: [26, 0.5], tip: ['L', -0.5, -2.2, 0.75], color: 0xff3048, boom: 'dau', text: 'admin',
  },
  // Kế toán máy: gảy bàn tính từng nấc, soi kính, bắn ra dãy số.
  counter: {
    idle: [['L', 2, 0.05, 4, 0, 'tich'], ['head', 2, 0.13, 1, 0, 'tich'], ['head', 1, 0.2, 1, 1.5, 'tich'], ['R', 2, 0.04, 1]],
    wind: { at: [0.05, 0.03, -0.15], lean: [0.05, 0.1, 0], head: [0.12, 0.12, -0.12], L: [-0.35, 0, -0.35], R: [-0.95, 0, -0.35] },
    shake: [['L', 2, 0.09, 16]],
    hit: { at: [-0.35, 0, 0.55], lean: [0.16, -0.35, 0.06], head: [0, 0.1, 0.1], L: [-0.85, 0, 0.1], R: [0, 0, 0.45] },
    hurt: { at: [0.22, 0, -0.22], lean: [-0.1, 0, -0.07], head: [0, 0.6, -0.25], L: [0, 0, -0.3] },
    spring: [32, 0.3], tip: ['L', -0.65, -0.9, 0.66], color: 0x5cd0ff, boom: 'chu', text: '007',
  },
  // Quạ đưa thư: đầu giật như chim, xoè cánh, phóng thư.
  courier: {
    idle: [['head', 1, 0.34, 1.5, 0, 'tich'], ['head', 2, 0.14, 1.5, 0.8, 'tich'], ['at', 1, 0.05, 2.1, 0, 'nhay'], ['L', 2, -0.05, 1.3]],
    wind: { at: [0.15, 0.14, -0.25], lean: [-0.08, 0.35, -0.05], head: [0.12, -0.35, 0], L: [0.1, 0, -0.9], R: [0, 0, 0.22] },
    shake: [['at', 1, 0.05, 7, 0, 'nhay']],
    hit: { at: [-0.4, 0.04, 0.5], lean: [0.16, -0.5, 0.1], head: [0.1, 0.3, 0], L: [-1.1, -0.2, 0.25], R: [0.1, 0, 0.35] },
    hurt: { at: [0.35, 0.14, -0.3], lean: [-0.12, 0.2, -0.1], head: [-0.3, 0.4, 0] },
    spring: [30, 0.45], tip: ['L', -0.6, -1.15, 0.78], color: 0x3cf2b0, boom: 'chu', text: '✉✉✉',
  },
  // Đồng hồ: lắc từng nhịp giây, gồng thì reo chuông.
  clock: {
    idle: [['lean', 2, 0.06, Math.PI, 0, 'tich'], ['head', 2, -0.14, Math.PI, 0.4, 'tich'], ['L', 2, 0.05, Math.PI, 0, 'tich'], ['R', 2, 0.05, Math.PI, 0, 'tich']],
    wind: { at: [0, 0.06, -0.15], lean: [-0.06, 0, 0], L: [-0.3, 0, -0.3], R: [-0.1, 0, 1.15] },
    shake: [['head', 2, 0.12, 34], ['at', 0, 0.025, 34, 1], ['R', 2, 0.16, 17]],
    hit: { at: [-0.4, 0, 0.55], lean: [0.18, -0.1, 0.14], head: [0.1, 0, 0.3], L: [-0.4, 0, -0.5], R: [-0.7, 0, -0.35] },
    arc: { at: [0, 0.22, 0] },
    hurt: { at: [0.2, 0, -0.2], lean: [-0.08, 0, -0.08], head: [0, 0, -0.6] },
    spring: [30, 0.2], tip: ['R', 0.5, 0.05, 0.6], color: 0xffd257, boom: 'song',
  },
  // Rương giả: nhấp nhổm, há miệng, nhảy chồm tới cắn.
  mimic: {
    idle: [['at', 1, 0.09, 2.4, 0, 'nhay'], ['lean', 2, 0.04, 2.4], ['L', 2, 0.16, 1.9], ['R', 2, -0.16, 1.9, 0.7]],
    wind: { at: [0.2, 0, -0.45], lean: [-0.2, 0.1, 0], L: [0, 0, 0.5], R: [0, 0, -0.5] },
    shake: [['lean', 2, 0.03, 12], ['L', 2, 0.1, 9], ['R', 2, -0.1, 9]],
    hit: { at: [-0.95, 0, 0.9], lean: [0.24, -0.25, 0.04], L: [0.7, 0, -0.3], R: [0.7, 0, 0.3] },
    arc: { at: [0, 0.75, 0] },
    hurt: { at: [0.3, 0.1, -0.3], lean: [-0.16, 0, -0.1], head: [-0.4, 0, 0] },
    spring: [22, 0.45], tip: ['head', 0, 0, 0.9], color: 0xffc21e, boom: 'keo',
  },
  // Vua tự phong: đứng thẳng, hất cằm, chỉ gậy ra lệnh.
  king: {
    rest: { head: [-0.1, 0, 0] },
    idle: [['at', 1, 0.025, 1], ['lean', 1, 0.08, 0.5], ['L', 2, 0.05, 1], ['head', 1, 0.14, 0.5, 0.6]],
    wind: { at: [0.05, 0.12, -0.2], lean: [-0.08, 0.12, -0.03], head: [-0.05, -0.1, 0], L: [0.05, 0, -0.35], R: [-0.3, 0, 0.6] },
    hit: { at: [-0.3, 0, 0.45], lean: [0.1, -0.3, 0.05], head: [0, 0.1, 0], L: [0.2, 0, 0.6], R: [0.1, 0, 0.3] },
    hurt: { at: [0.2, 0, -0.22], lean: [-0.1, 0.1, -0.08], head: [-0.05, 0.4, -0.28], R: [-0.3, 0, -0.3] },
    spring: [18, 0.7], tip: ['L', -0.5, 0.78, 0.56], color: 0x2fff8a, boom: 'tia',
  },
  // Dơi: chao liệng, vút lên cao rồi bổ nhào.
  bat: {
    rest: { at: [0, 0.2, 0] },
    idle: [['at', 1, 0.15, 2.6], ['at', 0, 0.22, 1], ['lean', 2, -0.1, 1, 0.4], ['head', 1, 0.2, 1.3]],
    wind: { at: [0.25, 0.35, -0.7], lean: [-0.18, 0.1, 0], head: [0.3, 0, 0], L: [0, 0, -0.7], R: [0, 0, 0.7] },
    hit: { at: [-0.95, -0.12, 0.9], lean: [0.36, -0.3, 0.26], head: [-0.2, 0, 0], L: [-0.9, 0, 0.1], R: [-0.9, 0, -0.1] },
    arc: { at: [0, 0.15, 0.2] },
    hurt: { at: [0.5, -0.15, -0.5], lean: [-0.1, 0.2, -0.38], head: [-0.2, 0, 0.2] },
    spring: [20, 0.45], tip: ['L', -0.5, -1.4, 0.5], color: 0xff4fa8, boom: 'keo',
  },
  // Bạch tuộc: vòi uốn lượn, cuộn lại rồi quật.
  octopus: {
    rest: { at: [0, 0.04, 0] },
    idle: [['L', 2, 0.13, 1.4], ['R', 2, 0.13, 1.4, 1.6], ['at', 1, 0.05, 1.4], ['head', 2, 0.08, 1.4, 0.8], ['lean', 1, 0.08, 0.7]],
    wind: { at: [0.12, 0.08, -0.25], lean: [-0.1, 0.15, -0.05], L: [-0.1, 0, -0.32], R: [-0.1, 0, 0.32] },
    shake: [['L', 2, 0.07, 7], ['R', 2, 0.07, 7, 1.5]],
    hit: { at: [-0.5, 0, 0.6], lean: [0.16, -0.35, 0.1], L: [0.4, 0, 0.5], R: [0.3, -0.2, 0.45] },
    hurt: { at: [0.2, -0.05, -0.25], lean: [-0.12, 0.1, -0.1], head: [-0.1, 0, -0.12], L: [0, 0, 0.25], R: [0, 0, -0.25] },
    spring: [17, 0.35], tip: ['head', 0, 0.2, 0.9], color: 0x9a5cff, boom: 'muc',
  },
}
export const movesOf = (name: string): Moves => MOVES[name] ?? PLAIN

const TAU = Math.PI * 2
const SHAPES: Record<Shape, (a: number) => number> = {
  sin: Math.sin,
  nhay: (a) => Math.abs(Math.sin(a)),
  tich: (a) => Math.max(-1, Math.min(1, Math.sin(a) * 9)),
  // Bảy phần thời gian là gục dần, rồi bật dậy và tỉnh được một lúc.
  gat: (a) => { const p = (a / TAU) % 1; return p < 0.7 ? (p / 0.7) ** 2.2 : p < 0.74 ? 1 - ((p - 0.7) / 0.04) * 1.35 : -0.35 * Math.max(0, 1 - (p - 0.74) / 0.1) },
}

/** Gộp mọi dáng lại rồi cho đuổi theo bằng lò xo, nên đổi dáng có đà, có dư lực. */
export class Limbs {
  /** at, lean, head, L, R: mỗi khớp ba số. */
  readonly now = new Float32Array(JOINTS.length * 3)
  private readonly goal = new Float32Array(JOINTS.length * 3)
  private readonly speed = new Float32Array(JOINTS.length * 3)
  constructor(private readonly m: Moves, private readonly calm: boolean) {}
  private add(d: Dang | undefined, k: number) {
    if (!d || k === 0) return
    for (let j = 0; j < JOINTS.length; j++) { const v = d[JOINTS[j]!]; if (v) for (let i = 0; i < 3; i++) this.goal[j * 3 + i]! += v[i]! * k }
  }
  private sway(list: readonly Wave[] | undefined, t: number, k: number) {
    if (list && k > 0) for (const [joint, axis, size, rate, phase = 0, shape = 'sin'] of list) this.goal[JOINTS.indexOf(joint) * 3 + axis]! += SHAPES[shape](t * rate + phase) * size * k
  }
  update(t: number, dt: number, wind: number, hit: number, hurt: number) {
    const { m, calm, goal, now, speed } = this
    goal.fill(0)
    this.add(m.rest, 1 - hit * 0.6)
    this.sway(m.idle, t, (1 - wind * 0.6) * (1 - Math.min(1, Math.abs(hit))) * (calm ? 0.5 : 1))
    this.add(m.wind, wind * (1 - Math.max(0, hit)))
    if (!calm) this.sway(m.shake, t, wind * wind)
    this.add(m.hit, hit)
    this.add(m.arc, Math.sin(Math.max(0, Math.min(1, hit)) * Math.PI) * (calm ? 0.4 : 1))
    this.add(m.hurt, hurt * (calm ? 0.7 : 1))
    const [stiff, damp] = m.spring ?? [24, 0.6]
    // Ra đòn thì bung nhanh, kể cả con nặng nề nhất.
    const w = stiff * (1 + Math.max(0, hit) * 0.9), c = 2 * w * (calm ? 1 : damp)
    const steps = Math.max(1, Math.ceil(dt * 90)), h = dt / steps
    for (let s = 0; s < steps; s++) for (let i = 0; i < now.length; i++) { speed[i]! += ((goal[i]! - now[i]!) * w * w - speed[i]! * c) * h; now[i]! += speed[i]! * h }
  }
}
