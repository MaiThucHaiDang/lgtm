import { orb, type Part } from '../svg'

// Thân, đầu, chân, càng của Rết dựng bằng tools/art/centipede.py. Ở đây chỉ còn các đốm sáng đổi màu lúc chạy.
const CYAN = '#38D9FF'
const core: Part = { box: [-40, -40, 80, 80], pivot: [0, 0], body: orb(0, 0, 38, CYAN, { alpha: 0.9 }) }
const pupil: Part = { box: [-14, -14, 28, 28], pivot: [0, 0], body: orb(0, 0, 12, '#FFFFFF') }
export const lights = { core, pupil }
